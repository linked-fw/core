//! What a computed value or a condition is made of, before it is written as JSON.

use std::sync::Arc;

use crate::date::DateTime;
use crate::meta::{PropertyMeta, ShapeMeta};

/// The properties of a path, from the subject on. Empty: the subject itself.
pub type Segments = Vec<&'static PropertyMeta>;

#[derive(Clone, Debug)]
#[doc(hidden)]
pub enum Ast {
    Text(String),
    Number(f64),
    Bool(bool),
    Date(DateTime),
    Node(String),
    /// A context, or the property with this label read off it.
    Context(String, Option<String>),
    Path(Segments),
    /// An operator, a function or an aggregate with its arguments.
    Call(&'static str, Arc<[Ast]>),
    /// A condition on the members of a relation.
    Quantified(Arc<Quantified>),
    /// A mistake made while the query was built; it is reported when the query is written.
    Invalid(String),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Logic {
    And,
    Or,
}

#[derive(Clone, Debug)]
pub struct Quantified {
    pub path: Segments,
    /// The shape the members are read as.
    pub member: &'static ShapeMeta,
    pub predicate: Ast,
    pub negated: bool,
    /// Conditions on the node the relation belongs to, folded from the left.
    pub chain: Vec<(Logic, Ast)>,
}

#[doc(hidden)]
impl Ast {
    pub fn call(name: &'static str, args: impl IntoIterator<Item = Ast>) -> Ast {
        Ast::Call(name, args.into_iter().collect())
    }

    /// The opposite. A quantifier turns into another quantifier, anything else is wrapped.
    pub fn negated(self) -> Ast {
        match self {
            Ast::Quantified(quantified) => {
                let quantified = Arc::unwrap_or_clone(quantified);
                let chain = quantified.chain.into_iter().map(|(logic, link)| {
                    let logic = if logic == Logic::And { Logic::Or } else { Logic::And };
                    let link = match link {
                        Ast::Call("not", args) if args.len() == 1 => args[0].clone(),
                        link => link.negated(),
                    };
                    (logic, link)
                });
                Ast::Quantified(Arc::new(Quantified {
                    chain: chain.collect(),
                    negated: !quantified.negated,
                    path: quantified.path,
                    member: quantified.member,
                    predicate: quantified.predicate,
                }))
            }
            ast => Ast::call("not", [ast]),
        }
    }

    /// `self` and/or `other`; anything but a quantifier nests. The wire has quantifiers only in
    /// front, so one on the right changes places with what it follows.
    pub fn join(self, logic: Logic, other: Ast) -> Ast {
        match (self, other) {
            (Ast::Quantified(quantified), other) => {
                let mut quantified = Arc::unwrap_or_clone(quantified);
                quantified.chain.push((logic, other));
                Ast::Quantified(Arc::new(quantified))
            }
            (other, quantified @ Ast::Quantified(_)) => quantified.join(logic, other),
            (left, right) => Ast::call(if logic == Logic::And { "and" } else { "or" }, [left, right]),
        }
    }

    /// Whether one of these functions is called anywhere in it, conditions on members included.
    pub fn calls(&self, names: &[&str]) -> bool {
        match self {
            Ast::Call(name, args) => names.contains(name) || args.iter().any(|arg| arg.calls(names)),
            Ast::Quantified(quantified) => {
                quantified.predicate.calls(names)
                    || quantified.chain.iter().any(|(_, link)| link.calls(names))
            }
            _ => false,
        }
    }

    /// Whether it holds the number of values of a property.
    pub fn counts_a_path(&self) -> bool {
        match self {
            Ast::Call("count", args) => matches!(&args[..], [Ast::Path(path)] if !path.is_empty()),
            Ast::Call(_, args) => args.iter().any(Ast::counts_a_path),
            _ => false,
        }
    }

    /// Whether it is an aggregate or is computed from one.
    pub fn is_aggregate(&self) -> bool {
        self.calls(&["count", "min", "max"])
    }

    /// Whether it reads a path that no aggregate folds into one value.
    pub fn reads_outside_aggregates(&self) -> bool {
        match self {
            Ast::Call("count" | "min" | "max", _) => false,
            Ast::Call(_, args) => args.iter().any(Ast::reads_outside_aggregates),
            Ast::Path(_) => true,
            _ => false,
        }
    }
}

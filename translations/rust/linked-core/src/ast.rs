//! What a computed value or a condition is made of, before it is written as JSON.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

use crate::date::DateTime;
use crate::depth::{one_deeper, too_deep, MAX_CALLS, MAX_DEPTH};
use crate::meta::{PropertyMeta, ShapeMeta};

/// The properties of a path, from the subject on. Empty: the subject itself.
pub type Segments = Vec<&'static PropertyMeta>;

/// Which node a path starts at. The wire does not carry it: there, a path starts at the innermost
/// node. Every closure gets a node with a scope of its own.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Scope(u64);

impl Scope {
    /// The innermost node, whichever that is.
    pub const INNERMOST: Scope = Scope(0);

    pub fn next() -> Scope {
        static LAST: AtomicU64 = AtomicU64::new(0);
        Scope(LAST.fetch_add(1, Ordering::Relaxed) + 1)
    }
}

#[derive(Clone, Debug)]
#[doc(hidden)]
pub enum Ast {
    Text(String),
    Number(f64),
    Bool(bool),
    Date(DateTime),
    Node(String),
    /// A context, or the property with this label read off it, and the node it stands for.
    Context {
        name: String,
        property: Option<String>,
        value: Option<String>,
    },
    Path(Segments, Scope),
    /// An operator, a function or an aggregate with its arguments.
    Call(&'static str, Args),
    /// A condition on the members of a relation.
    Quantified(Arc<Quantified>),
    /// A mistake made while the query was built; it is reported when the query is written.
    Invalid(String),
}

/// The arguments of a call.
#[derive(Clone, Debug)]
pub struct Args {
    items: Arc<[Ast]>,
    size: Size,
}

impl std::ops::Deref for Args {
    type Target = [Ast];
    fn deref(&self) -> &[Ast] {
        &self.items
    }
}

/// How deep something nests and of how many calls it is made.
#[derive(Clone, Copy, Debug, Default)]
pub struct Size {
    depth: usize,
    calls: usize,
}

impl Size {
    /// Of one thing around others.
    fn around(parts: impl IntoIterator<Item = Size>) -> Size {
        let inner = parts.into_iter().fold(Size::default(), |all, part| Size {
            depth: all.depth.max(part.depth),
            calls: all.calls.saturating_add(part.calls),
        });
        Size { depth: inner.depth + 1, calls: inner.calls.saturating_add(1) }
    }

    fn problem(self) -> Option<String> {
        if self.depth > MAX_DEPTH {
            return Some(condition_too_deep());
        }
        (self.calls > MAX_CALLS).then(|| {
            format!("A condition or a computed value is made of more than {MAX_CALLS} operations: split it.")
        })
    }
}

fn condition_too_deep() -> String {
    too_deep(
        "A condition or a computed value",
        "ask for one of many values with is_in(), or split the query.",
    )
}

/// What the closure says about the members of a relation or the values of a property.
pub fn inner_condition(condition: impl FnOnce() -> Ast) -> Ast {
    one_deeper(condition).unwrap_or_else(|| Ast::Invalid(condition_too_deep()))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Logic {
    And,
    Or,
}

#[derive(Clone, Debug)]
pub struct Quantified {
    pub path: Segments,
    /// The node the path starts at.
    pub scope: Scope,
    /// The shape the members are read as.
    pub member: &'static ShapeMeta,
    /// The member that the predicate is about.
    pub member_scope: Scope,
    pub predicate: Ast,
    pub negated: bool,
    /// Conditions on the node the relation belongs to, folded from the left.
    pub chain: Vec<(Logic, Ast)>,
    size: Size,
}

impl Quantified {
    pub fn new(
        (path, scope): (Segments, Scope),
        (member, member_scope): (&'static ShapeMeta, Scope),
        predicate: Ast,
        negated: bool,
    ) -> Self {
        let size = Size::around([predicate.size()]);
        Quantified { path, scope, member, member_scope, predicate, negated, chain: Vec::new(), size }
    }

    /// The condition with one more link at its end.
    fn link(&mut self, logic: Logic, link: Ast) {
        self.size = Size::around([self.size, link.size()]);
        self.chain.push((logic, link));
    }

    fn into_ast(self) -> Ast {
        match self.size.problem() {
            Some(problem) => Ast::Invalid(problem),
            None => Ast::Quantified(Arc::new(self)),
        }
    }
}

impl From<Quantified> for Ast {
    fn from(quantified: Quantified) -> Ast {
        quantified.into_ast()
    }
}

#[doc(hidden)]
impl Ast {
    pub fn call(name: &'static str, args: impl IntoIterator<Item = Ast>) -> Ast {
        let items: Arc<[Ast]> = args.into_iter().collect();
        let size = Size::around(items.iter().map(Ast::size));
        match size.problem() {
            Some(problem) => Ast::Invalid(problem),
            None => Ast::Call(name, Args { items, size }),
        }
    }

    fn size(&self) -> Size {
        match self {
            Ast::Call(_, args) => args.size,
            Ast::Quantified(quantified) => quantified.size,
            _ => Size::default(),
        }
    }

    /// How many levels it has.
    pub fn depth(&self) -> usize {
        self.size().depth
    }

    /// The opposite. A quantifier turns into another quantifier, anything else is wrapped.
    pub fn negated(self) -> Ast {
        match self {
            Ast::Quantified(quantified) => {
                let Quantified { path, scope, member, member_scope, predicate, negated, chain, .. } =
                    Arc::unwrap_or_clone(quantified);
                let mut opposite =
                    Quantified::new((path, scope), (member, member_scope), predicate, !negated);
                for (logic, link) in chain {
                    let logic = if logic == Logic::And { Logic::Or } else { Logic::And };
                    let link = match link {
                        Ast::Call("not", args) if args.len() == 1 => args[0].clone(),
                        link => link.negated(),
                    };
                    opposite.link(logic, link);
                }
                opposite.into_ast()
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
                quantified.link(logic, other);
                quantified.into_ast()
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
            Ast::Call("count", args) => matches!(&args[..], [Ast::Path(path, _)] if !path.is_empty()),
            Ast::Call(_, args) => args.iter().any(Ast::counts_a_path),
            _ => false,
        }
    }

    /// A path inside a condition on members that starts at another node than the member, and the
    /// relation the members are of. The store reads such a path off the member.
    pub fn outer_path(&self) -> Option<(&Segments, &Segments)> {
        self.outer_path_among(None)
    }

    fn outer_path_among<'a>(
        &'a self,
        members: Option<(&'a Segments, Scope)>,
    ) -> Option<(&'a Segments, &'a Segments)> {
        let outer = |path: &'a Segments, scope: Scope| {
            let (relation, member) = members?;
            (scope != member && scope != Scope::INNERMOST).then_some((path, relation))
        };
        match self {
            Ast::Path(path, scope) => outer(path, *scope),
            Ast::Call(_, args) => args.iter().find_map(|arg| arg.outer_path_among(members)),
            Ast::Quantified(quantified) => {
                let Quantified { path, scope, member_scope, predicate, chain, .. } = &**quantified;
                outer(path, *scope)
                    .or_else(|| predicate.outer_path_among(Some((path, *member_scope))))
                    .or_else(|| chain.iter().find_map(|(_, link)| link.outer_path_among(members)))
            }
            _ => None,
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
            Ast::Path(..) => true,
            _ => false,
        }
    }
}

//! Queries on shapes that are known only when the program runs.
//!
//! A tool that lists, imports or edits data of any shape has IRIs and labels instead of Rust
//! types. It uses the same queries: they start with `from_shape`, and properties are read by name.
//! The shape is one that is [registered](crate::registry), by its IRI, or one of a
//! [`ShapeCatalog`](crate::ShapeCatalog). An unknown label is an error of `to_json()`.
//!
//! ```
//! use linked_core::{prelude::*, registry, Select, Update};
//! # #[derive(Shape)]
//! # #[shape(package = "@example/people")]
//! # struct Person {
//! #     #[property(path = "https://example.org/name")] name: Option<String>,
//! #     #[property(path = "https://example.org/friends")] friends: Vec<Person>,
//! # }
//! registry::register::<Person>();
//! let person = "https://linked.cm/shape/people/Person";
//!
//! let read = Select::from_shape(person)
//!     .select_fields(["name", "friends.name"])
//!     .where_(|p| p.value("name").equals("Moa"));
//! let write = Update::from_shape(person)
//!     .set(|p| p.property("name").set("Moa"))
//!     .for_("https://example.org/moa");
//! # read.to_json().unwrap(); write.to_json().unwrap();
//! ```

use crate::builtin::{self, Anything};
use crate::expr::kind::Any;
use crate::fieldset::walk;
use crate::handle::{member_shape, Cardinality, Many, Node, Optional, Prop, Trail};
use crate::iri::{NodeId, NodeIds};
use crate::meta::PropertyMeta;
use crate::mutation::{Action, Change, Data, Nodes, OneOrMore};
use crate::registry::RuntimeShape;
use crate::seal::Seal;

/// A shape that is only known when the program runs. See the [module](self).
#[derive(Clone, Copy, Debug)]
pub enum Dynamic {}

impl Node<Dynamic, Many> {
    /// Every node of a shape, for a closure of another query, as `Article::match_all()` for a struct.
    /// With [`where_`](Node::where_) after it, those that meet a condition.
    pub fn match_shape(shape: impl RuntimeShape) -> Self {
        Node::new(match shape.runtime_shape(Seal, None) {
            Ok(shape) => Trail::every(shape),
            Err(problem) => Trail::subject(builtin::root()).fail(problem),
        })
    }
}

impl<C: Cardinality> Node<Dynamic, C> {
    fn walk(&self, path: &str, fits: impl Fn(&PropertyMeta) -> Option<&'static str>) -> Trail {
        match walk(self.trail.shape, path) {
            Ok(segments) => {
                let reason = segments.last().and_then(|property| fits(property));
                let mut trail = self.trail.clone();
                for property in segments {
                    // A class that no shape is for is told of where it matters.
                    let shape = member_shape(property).ok().flatten().unwrap_or(builtin::root());
                    trail = trail.step(property, shape);
                }
                match reason {
                    Some(reason) => trail.fail(format!("'{path}' {reason}")),
                    None => trail,
                }
            }
            Err(problem) => self.trail.clone().fail(problem),
        }
    }

    /// The literals of a property, dots between the steps. A property with several values is
    /// compared with `equals` only, which holds when one of them is equal.
    pub fn value(&self, path: &str) -> Prop<Any, Optional> {
        Prop::new(self.walk(path, |property| {
            property.is_list().then_some("is a list: it can only be selected and set.").or_else(|| {
                property.value_shape().is_some().then_some("points to nodes: read it with node() or nodes().")
            })
        }))
    }

    /// The several literals of a property, to count or to take the highest of.
    pub fn values(&self, path: &str) -> Prop<Any, Many> {
        Prop::new(self.value(path).trail)
    }

    /// The node that a relation with at most one value points to.
    pub fn node(&self, path: &str) -> Node<Dynamic, Optional> {
        Node::new(self.walk(path, |property| match property {
            property if property.is_list() => Some("is a list: it can only be selected and set."),
            property if property.datatype().is_some() => Some("holds literals: read it with value()."),
            property if !property.is_single() => Some("can have several nodes: read it with nodes()."),
            _ => None,
        }))
    }

    /// The nodes that a relation points to.
    pub fn nodes(&self, path: &str) -> Node<Dynamic, Many> {
        Node::new(self.walk(path, |property| match property {
            property if property.is_list() => Some("is a list: it can only be selected and set."),
            property if property.datatype().is_some() => Some("holds literals: read it with values()."),
            property if property.is_single() => Some("has at most one node: read it with node()."),
            _ => None,
        }))
    }

    /// Reads the node as another shape, of the same catalog when the node is of one.
    pub fn as_shape(&self, shape: impl RuntimeShape) -> Node<Dynamic, C> {
        let mut trail = self.trail.clone();
        match shape.runtime_shape(Seal, trail.catalog) {
            Ok(shape) => {
                trail.shape = shape;
                trail.catalog = shape.catalog().or(trail.catalog);
            }
            Err(problem) => trail = trail.fail(problem),
        }
        Node::new(trail)
    }

    /// A property to change, whatever it holds.
    pub fn property(&self, label: &str) -> DynamicProperty {
        DynamicProperty { trail: self.walk(label, |_| None) }
    }
}

/// A property that a mutation changes by name. Its values are checked against the shape when the
/// mutation is written.
#[derive(Clone, Debug)]
pub struct DynamicProperty {
    trail: Trail,
}

impl DynamicProperty {
    fn change(&self, action: Action) -> Change {
        Change { trail: self.trail.clone(), action }
    }

    /// Stores a value or a list of values, literals and nodes alike.
    pub fn set(&self, values: impl OneOrMore<Nodes<Anything>>) -> Change {
        self.change(Action::Set(values.into_whole()))
    }

    /// Adds nodes to those there are.
    pub fn add(&self, nodes: impl OneOrMore<Nodes<Anything>>) -> Change {
        let add = match nodes.into_whole() {
            Data::List(nodes) => nodes,
            node => vec![node],
        };
        self.change(Action::Edit { add: Some(add), remove: None })
    }

    /// Takes nodes away.
    pub fn remove(&self, nodes: impl NodeIds) -> Change {
        let remove: Vec<NodeId> = nodes.into_ids(Seal);
        self.change(Action::Edit { add: None, remove: Some(remove) })
    }

    /// Clears the property. A required property refuses it.
    pub fn unset(&self) -> Change {
        self.change(Action::Unset { forced: false })
    }

    /// Clears the property, also when it is required.
    pub fn force_unset(&self) -> Change {
        self.change(Action::Unset { forced: true })
    }
}

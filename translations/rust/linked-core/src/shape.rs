use crate::handle::{Cardinality, Context, Node, One};
use crate::iri::NodeId;
use crate::meta::ShapeMeta;
use crate::select::{AskQuery, CountQuery, Select, Selection};
use crate::FieldSet;

/// A struct that describes nodes. `#[derive(Shape)]` implements it.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a shape",
    label = "expected a struct with `#[derive(Shape)]`",
    note = "a field of this type needs a shape, `Resource` for any node, or one of the literal types"
)]
pub trait Shape: Sized + 'static {
    /// The properties of the shape as methods, on a node that is read as `S`. `S` is the shape
    /// itself or one that extends it.
    type Fields<S: Shape, C: Cardinality>: Handle<S, C>;

    /// The shape as data.
    fn shape() -> &'static ShapeMeta;
}

/// The queries every shape can start: `Person::select(…)`, `Person::count()` and so on.
///
/// `#[derive(Shape)]` implements it; it is in the [`prelude`](crate::prelude).
pub trait Queries: Shape {
    /// A query for these fields:
    /// `Person::select(|p| (p.name(), p.friends().select(|f| f.name())))`.
    fn select<T: Selection>(fields: impl FnOnce(Self::Fields<Self, One>) -> T) -> Select<Self> {
        Select::on(Self::shape()).select(fields)
    }

    /// A query for every property of the shape.
    fn select_all() -> Select<Self> {
        Select::on(Self::shape()).select_all()
    }

    /// A query that selects nothing yet. Without fields it finds nodes and nothing about them.
    fn query() -> Select<Self> {
        Select::on(Self::shape())
    }

    /// A set of fields to use in several queries.
    fn fields<T: Selection>(fields: impl FnOnce(Self::Fields<Self, One>) -> T) -> FieldSet {
        FieldSet::of::<Self, T>(fields)
    }

    /// Asks how many nodes have the shape.
    fn count() -> CountQuery {
        Self::query().count()
    }

    /// Asks whether this node has the shape.
    fn exists(node: impl Into<NodeId>) -> AskQuery {
        Self::query().for_node(node).exists()
    }

    /// The node of this shape that is known by a name where the query runs, such as `"user"`.
    fn context(name: impl Into<String>) -> Context<Self> {
        Context::new(name)
    }

    /// A query for one node: `Person::get("https://…")` selects every property of it.
    fn get(node: impl Into<NodeId>) -> Select<Self> {
        Self::select_all().for_node(node)
    }
}

/// A handle on a node: [`Node`] or what the derive makes around it.
pub trait AsNode {
    /// The shape the node is read as.
    type Shape;
    /// [`One`](crate::One) or [`Many`](crate::Many).
    type Cardinality;
    /// The node behind the properties.
    #[doc(hidden)]
    fn as_node(&self) -> &Node<Self::Shape, Self::Cardinality>;
}

/// The properties of one shape, on a node that is read as `S`. The derive implements it.
pub trait Handle<S, C>: AsNode<Shape = S, Cardinality = C> + Clone {
    #[doc(hidden)]
    fn wrap(node: Node<S, C>) -> Self;
}

impl<S, C> AsNode for Node<S, C> {
    type Shape = S;
    type Cardinality = C;
    fn as_node(&self) -> &Node<S, C> {
        self
    }
}

impl<S, C> Handle<S, C> for Node<S, C> {
    fn wrap(node: Node<S, C>) -> Self {
        node
    }
}

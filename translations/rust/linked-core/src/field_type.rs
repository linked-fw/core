use crate::answer::{at_most_one, exactly_one, FromAnswer, Misfit, Outcome};
use crate::builtin::{self, Anything, Resource};
use crate::date::{Date, DateTime};
use crate::expr::kind::{Bool, Moment, Number, Text};
use crate::handle::{Cardinality, ListProp, Many, Node, Prop, Trail};
use crate::iri::Iri;
use crate::meta::{FieldSpec, ShapeMeta, ValueSpec};
use crate::mutation::{Literals, Nodes};
use crate::ontologies::xsd;

/// A type that one value of a property can have.
///
/// | Type | Values |
/// | --- | --- |
/// | `String` | literals; no datatype unless the declaration names one |
/// | `i32`, `i64`, `u32`, `u64` | `xsd:integer` |
/// | `f32`, `f64` | `xsd:double` |
/// | `bool` | `xsd:boolean` |
/// | [`DateTime`], [`Date`] | `xsd:dateTime`, `xsd:date` |
/// | [`Resource`], [`Iri`] | nodes of any shape |
/// | [`Anything`] | nodes and literals |
/// | a shape | nodes of that shape |
#[diagnostic::on_unimplemented(
    message = "a property cannot hold values of the type `{Self}`",
    label = "expected `String`, a number, `bool`, `DateTime`, `Date`, `Resource` or a struct with `#[derive(Shape)]`"
)]
pub trait ValueType {
    /// How a query reads the property.
    type Handle<C: Cardinality>;
    /// What a mutation can store in it.
    type Slot;
    /// What a query answers for one value: the type itself for a literal, an [`Iri`] for a node.
    type Value: FromAnswer + Outcome;
    #[doc(hidden)]
    fn value() -> ValueSpec;
    #[doc(hidden)]
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C>;
    /// The shape its nodes are read as; the root shape for literals, which have no properties.
    #[doc(hidden)]
    fn reads_as() -> &'static ShapeMeta {
        builtin::root()
    }
}

/// The type of a field in a shape: a [`ValueType`] for exactly one value, `Option` for at most
/// one, `Vec` for any number, and [`List`] for one ordered list.
#[diagnostic::on_unimplemented(
    message = "a shape cannot have a property of the type `{Self}`",
    label = "expected a value type, or `Option`, `Vec` or `List` of one",
    note = "value types are `String`, the numbers, `bool`, `DateTime`, `Date`, `Resource` and structs with `#[derive(Shape)]`"
)]
pub trait FieldType {
    /// How a query reads the property of a node that is there `C` times.
    type Handle<C: Cardinality>;
    /// What a query answers for the property: `T`, `Option<T>` or `Vec<T>`.
    type Answer: Send + 'static;
    #[doc(hidden)]
    const LIST: bool = false;
    #[doc(hidden)]
    fn read(values: Vec<Self::Value>) -> Result<Self::Answer, Misfit>;
    #[doc(hidden)]
    type Value: FromAnswer;
    #[doc(hidden)]
    fn spec() -> FieldSpec;
    #[doc(hidden)]
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C>;
    #[doc(hidden)]
    fn reads_as() -> &'static ShapeMeta;
}

/// The type of a property whose value is one `rdf:List`: ordered, read and written as a whole.
/// `Vec` is for a property with several values, which have no order.
#[derive(Clone, Copy, Debug)]
pub enum List<T> {
    #[doc(hidden)]
    Never(std::convert::Infallible, std::marker::PhantomData<T>),
}

fn spec(value: ValueSpec, min_count: Option<u32>, max_count: Option<u32>) -> FieldSpec {
    FieldSpec { value, min_count, max_count, list: false }
}

impl<T: ValueType> FieldType for T {
    type Handle<C: Cardinality> = T::Handle<C>;
    type Answer = T::Value;
    type Value = T::Value;
    fn read(values: Vec<T::Value>) -> Result<T::Value, Misfit> {
        exactly_one(values)
    }
    fn spec() -> FieldSpec {
        spec(T::value(), Some(1), Some(1))
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        T::handle(trail)
    }
    fn reads_as() -> &'static ShapeMeta {
        T::reads_as()
    }
}

impl<T: ValueType> FieldType for Option<T> {
    type Handle<C: Cardinality> = T::Handle<C::OrNone>;
    type Answer = Option<T::Value>;
    type Value = T::Value;
    fn read(values: Vec<T::Value>) -> Result<Option<T::Value>, Misfit> {
        at_most_one(values)
    }
    fn spec() -> FieldSpec {
        spec(T::value(), None, Some(1))
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        T::handle(trail)
    }
    fn reads_as() -> &'static ShapeMeta {
        T::reads_as()
    }
}

impl<T: ValueType> FieldType for Vec<T> {
    type Handle<C: Cardinality> = T::Handle<Many>;
    type Answer = Vec<T::Value>;
    type Value = T::Value;
    fn read(values: Vec<T::Value>) -> Result<Vec<T::Value>, Misfit> {
        Ok(values)
    }
    fn spec() -> FieldSpec {
        spec(T::value(), None, None)
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        T::handle(trail)
    }
    fn reads_as() -> &'static ShapeMeta {
        T::reads_as()
    }
}

impl<T: ListMember> FieldType for List<T> {
    type Handle<C: Cardinality> = ListProp<T>;
    type Answer = Vec<T::Value>;
    type Value = T::Value;
    fn read(values: Vec<T::Value>) -> Result<Vec<T::Value>, Misfit> {
        Ok(values)
    }
    const LIST: bool = true;
    fn spec() -> FieldSpec {
        FieldSpec { list: true, ..spec(T::value(), None, Some(1)) }
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        ListProp::new(trail)
    }
    fn reads_as() -> &'static ShapeMeta {
        builtin::list()
    }
}

/// A type that the members of a [`List`] can have: any [`ValueType`] but a shape. A list holds
/// literals or references, and says nothing about the shape of what it refers to.
#[diagnostic::on_unimplemented(
    message = "a `List` cannot have members of the type `{Self}`",
    label = "expected a literal type, `Resource` or `Anything`",
    note = "a list of nodes is a `List<Resource>`; its members are read as a shape with a query of their own"
)]
pub trait ListMember: ValueType {}
impl ListMember for Anything {}
impl ListMember for Resource {}
impl ListMember for Iri {}

macro_rules! literals {
    ($($type:ty => $kind:ty, $spec:expr;)*) => {$(
        impl ListMember for $type {}
        impl ValueType for $type {
            type Handle<C: Cardinality> = Prop<$kind, C, $type>;
            type Slot = Literals<$kind>;
            type Value = $type;
            fn value() -> ValueSpec {
                $spec
            }
            fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
                Prop::new(trail)
            }
        }
    )*};
}
literals! {
    String => Text, ValueSpec::text();
    i32 => Number, ValueSpec::literal(Some(xsd::integer));
    i64 => Number, ValueSpec::literal(Some(xsd::integer));
    u32 => Number, ValueSpec::literal(Some(xsd::integer));
    u64 => Number, ValueSpec::literal(Some(xsd::integer));
    f32 => Number, ValueSpec::literal(Some(xsd::double));
    f64 => Number, ValueSpec::literal(Some(xsd::double));
    bool => Bool, ValueSpec::literal(Some(xsd::boolean));
    DateTime => Moment, ValueSpec::literal(Some(xsd::dateTime));
    Date => Moment, ValueSpec::literal(Some(xsd::date));
}

macro_rules! nodes {
    ($($type:ty => $shape:ty, $answer:ty, $value:expr;)*) => {$(
        impl ValueType for $type {
            type Handle<C: Cardinality> = Node<$shape, C>;
            type Slot = Nodes<$shape>;
            type Value = $answer;
            fn value() -> ValueSpec {
                $value
            }
            fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
                Node::new(trail)
            }
        }
    )*};
}
nodes! {
    Resource => Resource, Iri, ValueSpec::node();
    Iri => Resource, Iri, ValueSpec::node();
    Anything => Anything, crate::Value, ValueSpec::anything();
}

/// A box changes nothing: `Option<Box<Person>>` is `Option<Person>`, for a struct that is used as
/// a value too and has to have a size.
impl<T: ValueType> ValueType for Box<T> {
    type Handle<C: Cardinality> = T::Handle<C>;
    type Slot = T::Slot;
    type Value = T::Value;
    fn value() -> ValueSpec {
        T::value()
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        T::handle(trail)
    }
    fn reads_as() -> &'static ShapeMeta {
        T::reads_as()
    }
}

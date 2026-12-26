//! Literals of datatypes that Rust has no type for, and types of your own for them.

use std::fmt;

use serde_json::{Map, Value};

use crate::answer::{describe, FromAnswer, Misfit, Outcome};
use crate::ast::Ast;
use crate::expr::kind::{Any, Bool, Kind, Moment, Number, Text};
use crate::expr::{Assignable, Operand, Typed};
use crate::extension::Extension;
use crate::field_type::{ListMember, ValueType};
use crate::handle::{Cardinality, Prop, Trail};
use crate::iri::Iri;
use crate::meta::ValueSpec;
use crate::mutation::Literals;
use crate::ontologies::xsd;
use crate::seal::Seal;

/// A literal with its datatype, for datatypes that Rust has no type for.
///
/// It stands wherever a literal can: in a comparison, as an argument, and in the data of a write. As the
/// type of a field it reads literals of any datatype.
///
/// ```
/// use linked_core::{prelude::*, TypedLiteral};
/// # #[derive(Shape)]
/// # struct Room {
/// #     #[property(path = "https://example.org/name")] name: Option<String>,
/// #     #[property(path = "https://example.org/code", datatype = "https://example.org/Code")] code: Option<TypedLiteral>,
/// # }
/// let code = TypedLiteral::new("A-1", "https://example.org/Code");
/// let query = Room::select(|r| r.name()).where_(|r| r.code().equals(code));
/// # query.to_json().unwrap();
/// ```
///
/// The text and the datatype are written as they are given: a prefix is not expanded. For a datatype
/// that you use more often, make a type of your own with `#[derive(Literal)]`.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct TypedLiteral {
    text: String,
    datatype: Iri,
}

impl TypedLiteral {
    /// The literal with this text and this datatype.
    pub fn new(text: impl Into<String>, datatype: impl Into<Iri>) -> Self {
        TypedLiteral { text: text.into(), datatype: datatype.into() }
    }

    /// The text, as the store has it.
    pub fn text(&self) -> &str {
        &self.text
    }

    /// The IRI of the datatype.
    pub fn datatype(&self) -> &Iri {
        &self.datatype
    }

    fn to_ast(&self) -> Ast {
        Ast::Typed { text: self.text.clone(), datatype: self.datatype.as_str().to_owned() }
    }

    /// One in an answer, in either of the two forms that servers write.
    pub(crate) fn of_answer(value: &Value) -> Option<Self> {
        let object = value.as_object().filter(|object| object.len() == 2)?;
        let entry = |key: &str, other: &str| object.get(key).or_else(|| object.get(other))?.as_str();
        Some(TypedLiteral::new(entry("@value", "lexical")?, entry("@type", "datatype")?))
    }

    /// The one form that answers have.
    pub(crate) fn to_answer(&self) -> Value {
        let entries = [("@value", self.text()), ("@type", self.datatype.as_str())];
        let entries = entries.map(|(key, text)| (key.to_owned(), Value::String(text.to_owned())));
        Value::Object(Map::from_iter(entries))
    }
}

/// The text.
impl fmt::Display for TypedLiteral {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.text)
    }
}

/// Reads a text without a datatype as `xsd:string`.
impl FromAnswer for TypedLiteral {
    fn from_answer(value: &Value) -> Result<Self, Misfit> {
        match value {
            Value::String(text) => Ok(TypedLiteral::new(text, xsd::string)),
            value => TypedLiteral::of_answer(value)
                .ok_or_else(|| Misfit::new(format!("is {} where a literal belongs", describe(value)))),
        }
    }
}

/// A type of your own for the literals of one datatype, made with `#[derive(Literal)]`.
///
/// The type needs [`Display`](fmt::Display) for the text of the literal and
/// [`FromStr`](std::str::FromStr) to read it. It is then a type for a field of a shape, and a value to
/// compare with, to store and to give to a function.
///
/// ```
/// use linked_core::{prelude::*, Literal, TypedLiteral};
/// use std::{fmt, str::FromStr};
///
/// #[derive(Clone, Debug, PartialEq, Literal)]
/// #[literal(datatype = "https://example.org/Colour")]
/// struct Colour(u8, u8, u8);
///
/// impl fmt::Display for Colour {
///     fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
///         write!(f, "#{:02x}{:02x}{:02x}", self.0, self.1, self.2)
///     }
/// }
/// impl FromStr for Colour {
///     type Err = &'static str;
///     fn from_str(text: &str) -> Result<Self, Self::Err> {
///         let digits = text.strip_prefix('#').filter(|digits| digits.len() == 6).ok_or("six digits")?;
///         let number = u32::from_str_radix(digits, 16).map_err(|_| "no number")?;
///         let [_, red, green, blue] = number.to_be_bytes();
///         Ok(Colour(red, green, blue))
///     }
/// }
///
/// #[derive(Shape)]
/// struct Room {
///     #[property(path = "https://example.org/wall")]
///     wall: Option<Colour>,
/// }
/// let query = Room::select(|r| r.wall()).where_(|r| r.wall().equals(Colour(255, 0, 0)));
/// # assert!(query.to_json().unwrap().contains(r##"{"wall":{"@value":"#ff0000","@type":"https://example.org/Colour"}}"##));
/// ```
///
/// A query answers `Result<Colour, TypedLiteral>`: a store can hold a text that is no colour, or a literal
/// of another datatype. You get that literal as it is, and the rest of the answer with it.
///
/// | Key in `#[literal(…)]` | Meaning |
/// | --- | --- |
/// | `datatype = …` | required: the IRI in full |
/// | `extension = SPAN` | the [`Extension`] with the functions of this type |
/// | `equals = "same"` | the function of that extension that compares two values, instead of `=` |
/// | `crate = path::to` | where `linked_core` is, when it was renamed |
#[diagnostic::on_unimplemented(
    message = "`{Self}` is no type for a literal",
    label = "expected a type with `#[derive(Literal)]`"
)]
pub trait Literal: Clone + Send + 'static {
    /// What a query answers for a value: `Result<Self, TypedLiteral>`.
    type Read: FromAnswer + Outcome;

    /// The datatype.
    #[doc(hidden)]
    fn datatype() -> Option<Iri>;
    #[doc(hidden)]
    fn literal_ast(&self) -> Ast;
    /// The value of a literal, when it has the datatype and its text can be read.
    #[doc(hidden)]
    fn of_literal(literal: &TypedLiteral) -> Option<Self>;
    /// The function that compares two values instead of `=`.
    #[doc(hidden)]
    fn equality() -> Option<(&'static Extension, &'static str)> {
        None
    }
}

impl Literal for TypedLiteral {
    type Read = TypedLiteral;
    fn datatype() -> Option<Iri> {
        None
    }
    fn literal_ast(&self) -> Ast {
        self.to_ast()
    }
    fn of_literal(literal: &TypedLiteral) -> Option<Self> {
        Some(literal.clone())
    }
}

impl<T: Literal> FromAnswer for Result<T, TypedLiteral> {
    fn from_answer(value: &Value) -> Result<Self, Misfit> {
        let literal = TypedLiteral::from_answer(value)?;
        Ok(T::of_literal(&literal).ok_or(literal))
    }
}

impl<T: Literal> Outcome for Result<T, TypedLiteral> {
    type Answer = Option<Self>;
    fn read(value: Option<&Value>) -> Result<Self::Answer, Misfit> {
        value.map(Self::from_answer).transpose()
    }
}

/// The type is the [kind](crate::expr::kind) of its own values.
impl<T: Literal> Kind for T {
    type Value = T::Read;
    fn equality() -> Option<(&'static Extension, &'static str)> {
        <T as Literal>::equality()
    }
}

impl<T: Literal> Operand<T> for T {
    fn into_ast(self) -> Ast {
        self.literal_ast()
    }
}
impl<T: Literal> Operand<T> for &T {
    fn into_ast(self) -> Ast {
        self.literal_ast()
    }
}
impl<T: Literal> Assignable<T> for T {}
impl<T: Literal> Assignable<T> for &T {}

macro_rules! beside_other_literals {
    ($($kind:ty)*) => {$(
        impl Operand<$kind> for TypedLiteral {
            fn into_ast(self) -> Ast {
                self.to_ast()
            }
        }
        impl Operand<$kind> for &TypedLiteral {
            fn into_ast(self) -> Ast {
                self.to_ast()
            }
        }
        impl Assignable<$kind> for TypedLiteral {}
        impl Assignable<$kind> for &TypedLiteral {}
    )*};
}
beside_other_literals!(Text Number Bool Moment Any);

impl Typed for TypedLiteral {
    type Kind = TypedLiteral;
    fn sealed(_: Seal) {}
}

impl ListMember for TypedLiteral {}
impl ValueType for TypedLiteral {
    type Handle<C: Cardinality> = Prop<TypedLiteral, C>;
    type Slot = Literals<TypedLiteral>;
    type Value = TypedLiteral;
    fn value() -> ValueSpec {
        ValueSpec::literal(None)
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        Prop::new(trail)
    }
}

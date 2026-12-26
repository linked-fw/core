//! The extension of the contract, `extension.json`: spans of whole numbers, as `1..5`. It stands for
//! any crate that adds to the query language.

use std::{fmt, str::FromStr, sync::LazyLock};

use linked_core::expr::{arg, kind::*, Expr, OneValue, Operand};
use linked_core::{iri, Extension, Iri, Literal};

fn field(name: &str) -> Iri {
    iri(format!("https://example.org/field/{name}"))
}

pub static SPAN: LazyLock<Extension> = LazyLock::new(|| {
    Extension::define("span")
        .function("overlaps", field("overlaps"))
        .function_with("measure", field("measure"), [field("whole")])
        .function("widen", field("widen"))
        .function("same", field("same"))
        .aggregate("hull", field("hull"))
        .datatype::<Span>()
        .register()
        .expect("a sound extension")
});

/// Whole numbers from one to another.
#[derive(Clone, Debug, PartialEq, Literal)]
#[literal(datatype = field("span"), extension = SPAN, equals = "same")]
pub struct Span(pub i64, pub i64);

impl fmt::Display for Span {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}..{}", self.0, self.1)
    }
}

impl FromStr for Span {
    type Err = Box<dyn std::error::Error>;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        let (from, to) = text.split_once("..").ok_or("no span")?;
        Ok(Span(from.parse()?, to.parse()?))
    }
}

/// What one span can do.
pub trait SpanMethods: OneValue<Span> {
    fn overlaps(self, other: impl Operand<Span>) -> Expr<Bool> {
        SPAN.call("overlaps", [arg(self), arg(other)])
    }

    fn measure(self) -> Expr<Number> {
        SPAN.call("measure", [arg(self)])
    }

    fn widen(self, by: impl Operand<Number>) -> Expr<Span> {
        SPAN.call("widen", [arg(self), arg(by)])
    }
}
impl<T: OneValue<Span>> SpanMethods for T {}

/// What several spans can do together.
pub trait SpanAggregates: Operand<Span> {
    fn hull(self) -> Expr<Span> {
        SPAN.call("hull", [arg(self)])
    }
}
impl<T: Operand<Span>> SpanAggregates for T {}

//! Literals with a datatype of their own, and an extension that computes with them: the example of
//! README.md. It prints the queries as they are sent.
#![allow(dead_code, missing_docs)]

use std::{fmt, str::FromStr, sync::LazyLock};

use linked_core::expr::{arg, kind::Bool, Expr, OneValue, Operand};
use linked_core::{ontology, prelude::*, Extension, Literal, TypedLiteral};

ontology! {
    mod ex = "https://example.org/ont/" { code, during, overlaps, ProductCode, Span }
}

pub static SPAN: LazyLock<Extension> = LazyLock::new(|| {
    Extension::define("span")
        .function("overlaps", ex::overlaps)
        .datatype::<Span>()
        .register()
        .expect("a sound extension")
});

/// From one day of the year to another, `1..5`.
#[derive(Clone, Debug, PartialEq, Literal)]
#[literal(datatype = ex::Span)]
pub struct Span(i64, i64);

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

pub trait SpanMethods: OneValue<Span> {
    fn overlaps(self, other: impl Operand<Span>) -> Expr<Bool> {
        SPAN.call("overlaps", [arg(self), arg(other)])
    }
}
impl<T: OneValue<Span>> SpanMethods for T {}

#[derive(Shape)]
struct Booking {
    #[property(path = ex::code, datatype = ex::ProductCode)]
    code: Option<TypedLiteral>,
    #[property(path = ex::during)]
    during: Span,
}

pub fn main() -> Result<(), Box<dyn std::error::Error>> {
    let coded = Booking::query().where_(|b| b.code().equals(TypedLiteral::new("A-1", ex::ProductCode)));
    println!("{}", coded.to_json()?);

    let january = Booking::select(|b| b.during()).where_(|b| b.during().overlaps(Span(1, 31)));
    let clashes = Booking::query().where_(|b| {
        Booking::match_(|other| !other.equals(&b) & other.during().overlaps(b.during())).some_exist()
    });
    println!("{}\n{}", january.to_json()?, clashes.to_json()?);
    Ok(())
}

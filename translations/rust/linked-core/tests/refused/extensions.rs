//! Functions of an extension on several values, and values of another type.

#[path = "../support/span.rs"]
mod span;

use linked_core::{prelude::*, Literal};
use span::*;

#[derive(Shape)]
struct Booking {
    #[property(path = "https://example.org/field/name")]
    name: Option<String>,
    #[property(path = "https://example.org/field/during")]
    during: Option<Span>,
    #[property(path = "https://example.org/field/break")]
    breaks: Vec<Span>,
}

#[derive(Clone, Literal)]
struct NoDatatype;

#[derive(Clone, Literal)]
#[literal(datatype = "https://example.org/x")]
struct NoText;

fn main() {
    // extensions.calls/set-method
    let _ = Booking::select(|b| b.breaks().measure());
    let _ = Booking::select(|b| b.name()).where_(|b| b.during().equals("1..5"));
    let _ = Booking::select(|b| b.name()).where_(|b| b.name().measure().gt(3));
}

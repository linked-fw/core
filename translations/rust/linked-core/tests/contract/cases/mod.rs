//! The queries, by the area of the language they show.

use linked_core::{iri, Date, DateTime, Iri};

pub mod answers;
pub mod context;
pub mod expr;
pub mod fieldset;
pub mod fixtures;
pub mod graphs;
pub mod group;
pub mod hash;
pub mod mutation;
pub mod registry;
pub mod select;
pub mod shape;
pub mod sync;
pub mod turtle;
pub mod values;
pub mod where_;

/// A node of the data the contract's queries are about.
pub fn entity(id: &str) -> Iri {
    iri(format!("linked://tmp/entities/{id}"))
}

pub fn day(text: &str) -> Date {
    text.parse().expect("a day")
}

pub fn time(text: &str) -> DateTime {
    text.parse().expect("a moment")
}

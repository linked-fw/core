//! The queries, by the area of the language they show.

use linked_core::{iri, Iri};

pub mod select;

/// A node of the data the contract's queries are about.
pub fn entity(id: &str) -> Iri {
    iri(format!("linked://tmp/entities/{id}"))
}

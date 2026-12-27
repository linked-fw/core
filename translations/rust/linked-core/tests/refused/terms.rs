//! Terms that the vocabulary does not have.

use linked_core::{ontology, prelude::*};

ontology! {
    mod schema = "https://schema.org/" { Person, name }
}

#[derive(Shape)]
#[shape(target_class = schema::Persn)]
struct Person {
    #[property(path = schema::nmae)]
    name: Option<String>,
}

fn main() {}

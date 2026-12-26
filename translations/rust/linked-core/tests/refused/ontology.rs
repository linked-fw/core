//! Vocabularies that are not declared well.

use linked_core::ontology;

ontology! {
    mod twice = "https://example.org/" { a, b, a }
}

ontology! {
    mod same = "https://example.org/" { "a-b", a_b }
}

ontology! {
    mod nowhere = "" { a }
}

ontology! {
    mod Capital = "https://example.org/" { a }
}

ontology! {
    #[ontology(suggested_prefix = "1a")]
    mod prefix = "https://example.org/" { a }
}

ontology! {
    #[ontology(prefix = "a")]
    mod key = "https://example.org/" { a }
}

ontology! {
    mod nameless = "https://example.org/" { "" }
}

fn main() {}

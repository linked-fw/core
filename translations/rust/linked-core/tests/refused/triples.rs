//! Reads of triples that contradict themselves.

use linked_core::{iri, Triples};

fn main() {
    // triples/limit-fraction
    let _ = Triples::of_subject("ex:p1").limit(1.5);
    // triples.terms/two-lists
    let _ = Triples::to_any_of(["ex:a"]).with_any_predicate(["ex:b"]);
    // triples.terms/exec
    let _: Triples = Triples::to_any_of(["ex:a"]);
    // triples.terms/one-term
    let _ = Triples::to_any_of(iri("ex:a"));
}

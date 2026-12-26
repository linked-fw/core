//! Declarations that contradict themselves.

use linked_core::prelude::*;

#[derive(Shape)]
struct BadPath {
    // shape.paths/empty-step
    #[property(path = "field:a/not an iri")]
    bad: Option<String>,
}

#[derive(Shape)]
struct UnclosedPath {
    // shape.paths/unclosed
    #[property(path = "(field:a/field:b")]
    bad: Option<String>,
}

#[derive(Shape)]
struct DollarLabel {
    // shape.labels/dollar
    #[property(path = "field:x5", label = "$price")]
    price: Option<String>,
}

#[derive(Shape)]
struct AndLabel {
    // shape.labels/and
    #[property(path = "field:x6")]
    and: Option<String>,
}

#[derive(Shape)]
struct NoPath {
    #[property]
    name: Option<String>,
}

#[derive(Shape)]
struct NoProperty {
    name: Option<String>,
}

#[derive(Shape)]
struct Misspelled {
    #[property(path = "field:x8", max_cuont = 2)]
    names: Vec<String>,
}

#[derive(Shape)]
#[shape(target = "field:Note")]
struct UnknownOption {}

#[derive(Shape)]
struct Twice {
    #[property(path = "field:x9")]
    name: Option<String>,
    #[property(path = "field:x10", label = "name")]
    title: Option<String>,
}

#[derive(Shape)]
struct Hides {
    #[property(path = "field:x11")]
    count: Option<i32>,
    #[property(path = "field:x12")]
    is_defined: Option<bool>,
    #[property(path = "field:x13", hides_method)]
    this: Option<bool>,
    #[property(path = "field:x14", hides_method)]
    size: Option<bool>,
}

#[derive(Shape)]
enum NoStruct {
    One,
}

fn main() {}

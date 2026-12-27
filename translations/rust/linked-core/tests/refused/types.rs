//! Declarations whose types do not go with their options.

use linked_core::ontologies::{shacl, xsd};
use linked_core::{prelude::*, List, Resource};

#[derive(Shape)]
struct Person {}

#[derive(Shape)]
struct BadListShape {
    // shape.lists/with-shape
    #[property(path = "field:x1")]
    items: List<Person>,
}

#[derive(Shape)]
struct BadListDatatype {
    // shape.lists/with-datatype
    #[property(path = "field:x2", datatype = xsd::string)]
    items: List<String>,
}

#[derive(Shape)]
struct BadListMaxCount {
    // shape.lists/with-max-count
    #[property(path = "field:x3", max_count = 3)]
    items: List<String>,
}

#[derive(Shape)]
struct BadListNodeKind {
    // shape.lists/with-node-kind
    #[property(path = "field:x4", node_kind = shacl::IRI)]
    items: List<Resource>,
}

#[derive(Shape)]
struct OwnsNothing {
    // shape.owned-refusals/without-shape
    #[property(path = "field:x7", contains)]
    parts: Vec<Resource>,
}

struct NoShape;

#[derive(Shape)]
struct PointsNowhere {
    #[property(path = "field:x11")]
    other: Option<NoShape>,
}

fn main() {}

use linked_core::__private::Canonical::{self, *};
use linked_core::shapes::{NodeShape, PathList, PathNode, PropertyGroup, PropertyShape};
use linked_core::{
    ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, OntologySync, RdfList, Resource, Shape,
    ShapeMeta, ShapesGraph,
};

use crate::cases::time;
use crate::layer::Feature;
use crate::layer_shapes::*;
use crate::shapes::{Article, Entry, Part, PressReleaseShape, Section, Topic};

fn object<const N: usize>(entries: [(&str, Canonical); N]) -> Canonical {
    Object(entries.map(|(key, value)| (key.to_owned(), value)).into())
}

fn text(text: &str) -> Canonical {
    Text(text.to_owned())
}

pub fn shape_hash_values(t: &mut Feature) {
    let mut data = |case, data| t.canonical(case, "https://example.org/T", data);
    data("empty", object([]));
    data("strings", object([("name", text("a \"b\"\n\\ é ☕ 🎉 \u{2028} \u{1}"))]));
    data(
        "numbers",
        object([
            ("a", Number(0.0)),
            ("b", Number(-0.0)),
            ("c", Number(1.5)),
            ("d", Number(1e21)),
            ("e", Number(1e-7)),
            ("f", Number(-3.0)),
            ("g", Number(100.0)),
        ]),
    );
    data("booleans", object([("closed", Bool(true)), ("deactivated", Bool(false))]));
    data("dates", object([("defaultValue", Date(time("2024-02-29T10:00:00Z")))]));
    data("nothing", object([("a", Null), ("c", Set(vec![Null, Null]))]));
    let one = || Number(1.0);
    data(
        "keys",
        object([
            ("b", one()),
            ("a", one()),
            ("B", one()),
            ("_", one()),
            ("ab", one()),
            ("\u{ffee}", one()),
            ("🎉", one()),
        ]),
    );
    data(
        "sets",
        object([
            ("message", Set(vec![text("b"), text("a"), text("b")])),
            ("targetSubjectsOf", Set(vec![Canonical::node("x:2"), Canonical::node("x:1")])),
            ("mixed", Set(vec![Number(10.0), Number(9.0), text("9"), Bool(true)])),
        ]),
    );
    let property =
        object([("__id", text("x:p")), ("in", List(vec![text("b"), text("a"), text("b"), one()]))]);
    data(
        "ordered",
        object([
            ("ignoredProperties", List(vec![Canonical::node("x:2"), Canonical::node("x:1")])),
            ("properties", Set(vec![property])),
        ]),
    );
    let inverse = object([("shape", kind(PathNode::shape())), ("inversePath", Canonical::node("x:p"))]);
    data("shapes", object([("path", inverse)]));
    let cell = |id, first, rest| {
        let shape = kind(RdfList::shape());
        object([("__id", text(id)), ("shape", shape), ("first", Canonical::node(first)), ("rest", rest)])
    };
    let nil = Canonical::node("http://www.w3.org/1999/02/22-rdf-syntax-ns#nil");
    data("cells", object([("andShapes", cell("x:s.and.0", "x:2", cell("x:s.and.1", "x:1", nil)))]));
}

fn kind(shape: &ShapeMeta) -> Canonical {
    Canonical::Shape(shape.id().to_owned())
}

pub fn shape_hash_shapes(t: &mut Feature) {
    t.hash("Topic", Topic::shape());
    t.hash("Section", Section::shape());
    t.hash("Entry", Entry::shape());
    t.hash("Article", Article::shape());
    t.hash("PressRelease", PressReleaseShape::shape());
    t.hash("Part", Part::shape());
    t.hash("SubTopic", SubTopic::shape());
    t.hash("IndexCard", IndexCard::shape());
    t.hash("Trail", Trail::shape());
    t.hash("Specimen", Specimen::shape());
    t.hash("Crate", Crate::shape());
    for (name, shape) in data() {
        t.hash(&name, shape);
    }
    t.hash("Patterns", Patterns::shape());
    t.hash("Sealed", Sealed::shape());
    t.hash("Resealed", Resealed::shape());
    t.hash("Reopened", Reopened::shape());
    t.hash("Awake", Awake::shape());
    t.hash("Blank", Blank::shape());
    t.hash("Translated", Translated::shape());
    t.hash("NativeTypes", NativeTypes::shape());

    t.hash("core-Shape", Resource::shape());
    t.hash("core-NodeShape", NodeShape::shape());
    t.hash("core-PropertyShape", PropertyShape::shape());
    t.hash("core-List", RdfList::shape());
    t.hash("core-PathNode", PathNode::shape());
    t.hash("core-PathList", PathList::shape());
    t.hash("core-PropertyGroup", PropertyGroup::shape());
    t.hash("core-OntologySync", OntologySync::shape());
    t.hash("core-NamedGraph", NamedGraph::shape());
    t.hash("core-OntologyGraph", OntologyGraph::shape());
    t.hash("core-ShapesGraph", ShapesGraph::shape());
    t.hash("core-ComponentsGraph", ComponentsGraph::shape());
    t.hash("core-DraftGraph", DraftGraph::shape());
}

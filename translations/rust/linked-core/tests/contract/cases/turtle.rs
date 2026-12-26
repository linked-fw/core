use linked_core::{PropertyData, Registry, Shape, ShapeData, ShapeMeta, Turtle};

use crate::layer::Feature;
use crate::layer_shapes::*;
use crate::shapes::*;

const FIELD: &str = "https://example.org/field/";

fn with_field() -> Turtle {
    Turtle::new().prefix("field", FIELD)
}

pub fn turtle_shapes(t: &mut Feature) {
    let mut one = |case, shape: &'static ShapeMeta| t.turtle(case, with_field().shapes([shape]));
    one("Person", Person::shape());
    one("Employee", Employee::shape());
    one("Pet", Pet::shape());
    one("Dog", Dog::shape());
    one("Metric", Metric::shape());
    one("Topic", Topic::shape());
    one("Section", Section::shape());
    one("Entry", Entry::shape());
    one("Article", Article::shape());
    one("PressRelease", PressReleaseShape::shape());
    one("Part", Part::shape());
    one("SubTopic", SubTopic::shape());
    one("IndexCard", IndexCard::shape());
    one("Trail", Trail::shape());
    one("Specimen", Specimen::shape());
    one("Crate", Crate::shape());
    one("Patterns", Patterns::shape());
    one("Sealed", Sealed::shape());
    one("Resealed", Resealed::shape());
    one("Reopened", Reopened::shape());
    one("Awake", Awake::shape());
    one("Blank", Blank::shape());
    one("Translated", Translated::shape());
    for (name, shape) in data() {
        t.turtle(&name, with_field().shapes([shape]));
    }
}

pub fn turtle_options(t: &mut Feature) {
    let nothing: [ShapeData; 0] = [];
    let plain = Turtle::new();
    t.turtle("no-prefixes", plain.shapes([Topic::shape()]));
    t.turtle("several", plain.shapes([Topic::shape(), Section::shape(), Part::shape()]));
    t.turtle("several-reversed", plain.shapes([Part::shape(), Section::shape(), Topic::shape()]));
    t.turtle("repeated", plain.shapes([Topic::shape(), Topic::shape()]));
    t.turtle("blank-nodes", plain.shapes([Trail::shape(), SubTopic::shape()]));
    t.turtle("none", plain.shapes(nothing.clone()));
    let nested = Turtle::new()
        .prefix("e", "https://example.org/")
        .prefix("field", FIELD)
        .prefix("topic", "https://example.org/field/Top");
    t.turtle("longest", nested.shapes([Topic::shape()]));
    t.turtle("same-namespace", plain.clone().prefix("z", FIELD).prefix("f", FIELD).shapes([Topic::shape()]));
    let sh = "http://www.w3.org/ns/shacl#";
    t.turtle("fixed-again", plain.clone().prefix("sh", sh).shapes(nothing.clone()));
    let own = plain.clone().own_namespace("https://linked.cm/shape/field-notes/");
    t.turtle("own-namespace", own.shapes([Section::shape()]));

    let other = "https://example.org/";
    t.turtle("fixed-prefix", plain.clone().prefix("sh", other).shapes(nothing.clone()));
    t.turtle("prefix-name", plain.clone().prefix("1st", other).shapes(nothing.clone()));
    t.turtle("prefix-namespace", plain.clone().prefix("e", "example").shapes(nothing.clone()));
    t.turtle("own-namespace-relative", plain.clone().own_namespace("/shape/").shapes(nothing));
    t.turtle("no-id", plain.shapes([ShapeData::new("")]));
    t.turtle("negated-path", plain.shapes([Route::shape()]));
    let mut half_a_rank = PropertyData::new("a", "urn:p");
    half_a_rank.display_rank = Some(2.5);
    let mut invalid = ShapeData::new("urn:s");
    invalid.properties.push(half_a_rank);
    t.turtle("invalid-metadata", plain.shapes([invalid]));
    t.turtle("unsafe-iri", plain.shapes([ShapeData::new("https://example.org/a b")]));
}

pub fn turtle_single_owner(t: &mut Feature) {
    let plain = Turtle::new();
    t.maybe_turtle("one", with_field().single_owner_shapes([Section::shape()]));
    t.maybe_turtle("lists", with_field().single_owner_shapes([Article::shape()]));
    t.maybe_turtle(
        "several",
        plain.single_owner_shapes([Article::shape(), Topic::shape(), Section::shape()]),
    );
    t.maybe_turtle("nothing-owned", plain.single_owner_shapes([Topic::shape()]));
    t.maybe_turtle("no-target-class", plain.single_owner_shapes([Crate::shape()]));
    t.maybe_turtle("complex-path", plain.single_owner_shapes([Trail::shape()]));
}

pub fn turtle_packages(t: &mut Feature) {
    let all = registry();
    let package = |name: &str, turtle: Turtle, routes: bool| {
        let mut registry = Registry::new();
        for shape in all.shapes() {
            if routes || shape.id() != Route::shape().id() {
                registry.add(shape).expect("an IRI of its own");
            }
        }
        turtle.package(&registry, name)
    };
    t.maybe_turtle("core", package("@_linked/core", Turtle::new(), true));
    // Route has a path that cannot be written.
    t.maybe_turtle("package", package(FIELD_NOTES.name(), with_field(), false));
    t.maybe_turtle("base-uri", package(ACME.name(), Turtle::new(), true));
    t.maybe_turtle("unknown", package("nothing", Turtle::new(), true));
    t.maybe_turtle("negated-path", package(FIELD_NOTES.name(), Turtle::new(), true));
}

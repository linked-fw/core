//! The registry of a program, in a program of its own.
#![allow(dead_code)]

use linked_core::prelude::*;
use linked_core::{registry, Orphans, Registry, Resource, Select, ShapeData, Turtle};

mod harbour {
    use super::*;

    #[derive(Shape)]
    #[shape(package = "ports", target_class = "https://example.org/Port")]
    pub struct Port {
        #[property(path = "https://example.org/name")]
        name: Option<String>,
    }

    #[derive(Shape)]
    #[shape(package = "ports", target_class = "https://example.org/Ship")]
    pub struct Ship {
        #[property(path = "https://example.org/calls", class = "https://example.org/Port")]
        calls: Vec<Resource>,
        #[property(path = "https://example.org/crew")]
        crew: Vec<Sailor>,
    }

    #[derive(Shape)]
    #[shape(package = "ports")]
    pub struct Sailor {
        #[property(path = "https://example.org/name")]
        name: Option<String>,
    }
}

mod other {
    use super::*;

    #[derive(Shape)]
    #[shape(package = "ports", target_class = "https://example.org/Port")]
    pub struct Port {
        #[property(path = "https://example.org/title")]
        title: Option<String>,
    }

    /// Brings the other Port along.
    #[derive(Shape)]
    #[shape(package = "ports")]
    pub struct Quay {
        #[property(path = "https://example.org/port")]
        port: Option<Port>,
    }
}

/// Another shape for the class of the ports, with an IRI of its own.
#[derive(Shape)]
#[shape(package = "berths", target_class = "https://example.org/Port")]
struct Berth {
    #[property(path = "https://example.org/berth")]
    berth: Option<String>,
}

use harbour::{Port, Ship};

fn both_types(problem: impl std::fmt::Display) {
    let problem = problem.to_string();
    for name in ["registry::harbour::Port", "registry::other::Port", "https://linked.cm/shape/ports/Port"] {
        assert!(problem.contains(name), "{problem}");
    }
}

/// Shapes that allow more than the shape they extend.
mod wider {
    use super::*;

    #[derive(Shape)]
    #[shape(package = "wider")]
    pub struct Base {
        #[property(path = "https://example.org/title")]
        title: String,
        #[property(path = "https://example.org/tag", max_count = 3)]
        tags: Vec<String>,
    }

    #[derive(Shape)]
    #[shape(package = "wider", extends = Base)]
    pub struct Wide {
        #[property(path = "https://example.org/tag", max_count = 5)]
        tags: Vec<String>,
    }

    #[derive(Shape)]
    #[shape(package = "wider", extends = Base)]
    pub struct Loose {
        #[property(path = "https://example.org/title", min_count = 0)]
        title: Option<String>,
    }

    /// Brings the others along.
    #[derive(Shape)]
    #[shape(package = "wider")]
    pub struct Holder {
        #[property(path = "https://example.org/wide")]
        wide: Option<Wide>,
        #[property(path = "https://example.org/loose")]
        loose: Option<Loose>,
    }

    /// Says nothing wrong itself.
    #[derive(Shape)]
    #[shape(package = "wider", extends = Wide)]
    pub struct Below {}
}

#[test]
fn a_shape_that_widens_its_parent_is_never_published() {
    const WIDE: &str = "Invalid override for Wide.tags: max_count cannot be increased (3 -> 5)";
    const LOOSE: &str = "Invalid override for Loose.title: min_count cannot be lowered (1 -> 0)";
    let says = |problem: linked_core::Error, expected: &[&str]| {
        let problem = problem.to_string();
        for text in expected {
            assert_eq!(problem.matches(text).count(), 1, "{problem}");
        }
    };

    says(registry::register::<wider::Wide>().expect_err("a refusal"), &[WIDE]);
    says(registry::register::<wider::Below>().expect_err("a refusal"), &[WIDE]);
    says(registry::register::<wider::Holder>().expect_err("a refusal"), &[WIDE, LOOSE]);
    says(Registry::new().add(wider::Wide::shape()).expect_err("a refusal"), &[WIDE]);
    assert!(registry::shapes().iter().all(|shape| !shape.id().contains("/wider/")));

    let own = Registry::new().with::<(wider::Base, wider::Wide, wider::Loose)>();
    says(own.sync_shapes().plan().expect_err("a refusal"), &[WIDE, LOOSE]);
    says(Turtle::new().package(&own, "wider").expect_err("a refusal"), &[WIDE, LOOSE]);

    // Without a registry.
    says(Turtle::new().shapes([wider::Wide::shape()]).expect_err("a refusal"), &[WIDE]);
    says(Turtle::new().shapes([wider::Below::shape()]).expect_err("a refusal"), &[WIDE]);
    says(Turtle::new().single_owner_shapes([wider::Wide::shape()]).expect_err("a refusal"), &[WIDE]);
    says(ShapeData::from(wider::Loose::shape()).hash().expect_err("a refusal"), &[LOOSE]);
    assert!(Turtle::new().shapes([wider::Base::shape()]).is_ok());
}

/// One test, because the registry is one.
#[test]
fn the_registry_of_a_program() {
    // A cast names a shape and does not register it.
    let calls = || Ship::query().where_(|s| s.calls().as_::<Port>().some(|p| p.name().equals("Oslo")));
    let refused = calls().to_json().expect_err("a refusal").to_string();
    assert!(refused.contains("no registered shape describes that class"), "{refused}");

    // Nothing but the shapes of the library: a sync writes those, and may not delete all others.
    let sync = || registry::current().sync_shapes();
    for sync in [sync().orphans(Orphans::All), sync().orphans(Orphans::All).force()] {
        let refused = sync.plan().expect_err("a refusal").to_string();
        assert!(refused.contains("No shape of this program is registered"), "{refused}");
    }
    assert!(sync().plan().is_ok());
    assert!(sync().orphans(Orphans::OwnedNamespaces).plan().is_ok());
    let mut plan = sync().orphans(Orphans::OwnedNamespaces).force().plan().expect("a plan");
    plan.answer(
        serde_json::json!([{"id": "https://linked.cm/shape/core/Gone"}, {"id": "https://example.org/Gone"}]),
    )
    .unwrap();
    assert!(plan.into_tasks().iter().all(|task| !task.shape().ends_with("Gone")));

    // One of two shapes for a class: a cast to the forgotten one says so.
    registry::register::<Berth>().expect("a shape");
    let refused = calls().to_json().expect_err("a refusal").to_string();
    assert!(refused.contains("The shape Port is not registered"), "{refused}");
    let sorted =
        Ship::query().order_by(|s| s.calls().as_::<Port>().where_(|p| p.name().equals("Oslo")).name());
    let refused = sorted.to_json().expect_err("a refusal").to_string();
    assert!(refused.contains("The shape Port is not registered"), "{refused}");

    registry::register::<(Ship, Port)>().expect("two shapes");
    registry::register::<Port>().expect("the same shape");
    assert!(registry::shapes().iter().any(|shape| shape.name() == "Sailor"));
    assert!(calls()
        .to_json()
        .expect("a query")
        .contains(r#""where":{"calls.as(Port).some":{"name":"Oslo"}}"#));
    assert!(registry::current().sync_shapes().plan().is_ok());

    // Another shape with the same IRI, by itself and brought along: refused, and nothing is added.
    let known = registry::shapes().len();
    both_types(registry::register::<other::Port>().expect_err("a refusal"));
    both_types(registry::register::<other::Quay>().expect_err("a refusal"));
    both_types(registry::register::<(harbour::Sailor, other::Port)>().expect_err("a refusal"));
    assert_eq!(registry::shapes().len(), known);
    assert!(calls().to_json().is_ok());

    deletes_by_name();
}

#[test]
fn two_shapes_with_one_iri() {
    let both = Registry::new().with::<(Port, other::Port)>();
    both_types(both.sync_shapes().plan().expect_err("a refusal"));
    both_types(both.sync_shape(Port::shape().id()).plan().expect_err("a refusal"));
    both_types(Turtle::new().package(&both, "ports").expect_err("a refusal"));
    both_types(Registry::new().with::<Port>().add(other::Port::shape()).expect_err("a refusal"));

    let shapes = [Port::shape(), other::Port::shape()];
    both_types(Turtle::new().shapes(shapes).expect_err("a refusal"));
    both_types(Turtle::new().single_owner_shapes(shapes).expect_err("a refusal"));

    // The same shape twice is one shape.
    let once = Turtle::new().shapes([Port::shape()]).expect("a text");
    assert_eq!(Turtle::new().shapes([Port::shape(), Port::shape()]).expect("a text"), once);
    let mut changed = ShapeData::from(Port::shape());
    changed.closed = Some(true);
    let refused = Turtle::new().shapes([Port::shape().into(), changed]).expect_err("a refusal");
    assert!(refused.to_string().contains("Two shapes have the IRI"), "{refused}");
}

#[test]
fn a_package_without_shapes_has_no_text() {
    let text = Turtle::new().package(&Registry::new().with::<Port>(), "harbours").expect("no error");
    assert_eq!(text, None);
}

fn deletes_by_name() {
    use linked_core::Delete;
    let port = Port::shape().id();
    fn json(query: impl Query) -> String {
        query.to_json().expect("a query")
    }
    let typed = Port::delete_where(|p| p.name().equals("Oslo")).where_(|p| !p.name().contains("x"));
    let named = Delete::where_from_shape(port, |p| p.value("name").equals("Oslo"));
    assert_eq!(json(named.where_(|p| !p.value("name").contains("x"))), typed.to_json().expect("a query"));
    assert_eq!(json(Delete::all_from_shape(port)), Port::delete_all().to_json().expect("a query"));
    assert_eq!(json(Delete::from_shape(port, "urn:a")), Port::delete("urn:a").to_json().expect("a query"));

    let unknown = Delete::where_from_shape("urn:nothing", |p| p.value("name").equals("Oslo"));
    assert!(unknown.to_json().expect_err("a refusal").to_string().contains("No shape is registered"));
    assert!(Delete::all_from_shape("urn:nothing").to_json().is_err());
    assert!(Select::from_shape(port).to_json().is_ok());
}

mod stored {
    //! Shapes that no store takes.
    use linked_core::{prelude::*, Prefix, Registry, ShapeData, Turtle};

    #[derive(Shape)]
    #[shape(package = "@example/stored", target_class = "https://example.org/Stored")]
    struct Stored {
        #[property(path = "stored:a/stored:b")]
        name: Option<String>,
        #[property(path = "stored:part", contains)]
        parts: Vec<Stored>,
    }

    #[derive(Shape)]
    #[shape(package = "@example/stored", target_class = "https://example.org/not one")]
    struct Spaced {}

    #[test]
    fn a_prefix_is_looked_up_when_a_shape_is_stored() {
        let data = || ShapeData::from(Stored::shape());
        let error = data().hash().expect_err("no such prefix").to_string();
        assert!(
            error.contains(Stored::shape().id()) && error.contains("Unknown prefix \"stored\""),
            "{error}"
        );
        assert!(Turtle::new().shapes([Stored::shape()]).is_err());
        assert!(Turtle::new().single_owner_shapes([Stored::shape()]).is_err());
        assert!(Stored::shape().property("name").unwrap().to_json().contains(r#"["stored:a","stored:b"]"#));

        Prefix::add("stored", "https://example.org/stored/");
        let one = data().hash().expect("a hash");
        let text = Turtle::new().single_owner_shapes([Stored::shape()]).expect("text").expect("a constraint");
        assert!(text.contains("<https://example.org/stored/part>"), "{text}");
        Prefix::add("stored", "https://example.org/other/");
        assert_ne!(data().hash().expect("a hash"), one);
        Prefix::delete("stored");
    }

    /// Nothing is sent for a shape that cannot be written, so what is stored stays.
    #[test]
    fn a_shape_that_cannot_be_written_is_not_deleted_first() {
        let sync = Registry::new().with::<(Spaced,)>().sync_shapes().force();
        let tasks = sync.plan().expect("a plan").into_tasks();
        let task = tasks.iter().find(|task| task.shape() == Spaced::shape().id()).expect("a task");
        let error = task.requests().expect_err("a refusal").to_string();
        assert!(error.contains(Spaced::shape().id()), "{error}");
        let others = tasks.iter().filter(|other| other.shape() != task.shape());
        others.for_each(|other| assert_eq!(other.requests().expect("two queries").len(), 2));
    }
}

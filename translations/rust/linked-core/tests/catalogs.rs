//! Shapes that are read at run time: what the contract has no cases for.

use linked_core::{prelude::*, registry, Create, Error, Select, ShapeCatalog, ShapeData, Storage, Update};
use serde_json::{json, Value};

#[path = "support/mod.rs"]
mod support;

const TASK: &str = "https://acme.example/shape/Task";
const PERSON: &str = "https://acme.example/shape/Person";

#[derive(Shape)]
#[shape(package = "@acme/people", name = "Person", target_class = "https://acme.example/Person")]
struct Registered {
    #[property(path = "https://acme.example/name")]
    name: String,
}

fn tasks(name: &str, title: Value) -> Result<ShapeCatalog, Error> {
    let shapes = json!([
        {
            "id": TASK,
            "label": "Task",
            "propertyShapes": [
                title,
                {"label": "owner", "path": {"id": "https://acme.example/owner"},
                 "class": {"id": "https://acme.example/Person"}},
                {"label": "gone", "path": {"id": "https://acme.example/gone"},
                 "valueShape": {"id": "https://acme.example/shape/Gone"}}
            ]
        },
        {
            "id": PERSON,
            "targetClass": {"id": "https://acme.example/Person"},
            "propertyShapes": [{"label": "name", "path": {"id": "https://acme.example/name"}}]
        }
    ]);
    ShapeCatalog::from_json(name, &shapes.to_string())
}

fn title() -> Value {
    json!({"label": "title", "path": {"id": "https://acme.example/title"}, "maxCount": 1,
           "minCount": 1, "maxLength": 5, "pattern": "^p", "patternFlags": "i"})
}

fn refusal(shape: Value) -> String {
    ShapeCatalog::from_json("bad", &json!([shape]).to_string()).expect_err("refused").to_string()
}

#[test]
fn values_are_checked_against_the_catalog() {
    let task = tasks("checked", title()).expect("a catalog").shape(TASK).expect("a shape");
    let update = |title: &str| {
        Update::from_shape(task).set(|t| t.property("title").set(title)).for_("urn:task").to_json()
    };
    assert!(update("Paint").is_ok());
    assert!(update("Paint it").is_err());
    assert!(update("walk").is_err());
    let without = Create::from_shape(task).set(|t| t.property("owner").set(iri("urn:moa")));
    let empty = without.to_json().expect_err("a required property").to_string();
    assert!(empty.contains("title"), "{empty}");
}

#[test]
fn a_catalog_looks_only_at_itself() {
    registry::register::<Registered>().expect("one shape");
    let catalog = tasks("alone", title()).expect("a catalog");
    let task = catalog.shape(TASK).expect("a shape");
    assert_eq!((catalog.name(), catalog.shapes().len(), catalog.has(PERSON)), ("alone", 15, true));

    // The shape for the class of `owner` is that of the catalog, so the cast to it is left out.
    let query = Select::from_shape(task)
        .select_fields(["title"])
        .where_(|t| t.nodes("owner").some(|owner| owner.as_shape(PERSON).value("name").equals("Moa")));
    let json: Value = serde_json::from_str(&query.to_json().expect("a query")).expect("JSON");
    assert_eq!(json["where"].as_object().expect("a condition").keys().next().expect("a key"), "owner.some");

    // Its properties are there without a cast as well.
    let query = Select::from_shape(task).select(|t| t.nodes("owner").value("name"));
    assert!(query.to_json().expect("a query").contains("owner.as(Person).name"));

    let other = Select::from_shape(task)
        .select(|t| t.nodes("owner").as_shape(Registered::shape().id()).value("name"));
    let refused = other.to_json().expect_err("a shape of the registry").to_string();
    assert!(refused.contains("The shape catalog \"alone\" has no shape"), "{refused}");
    let missing = Select::from_shape(task).select_fields(["gone.name"]).to_json().expect_err("no shape");
    assert!(missing.to_string().contains("'gone' has no shape for its values"), "{missing}");
    assert!(Select::from_shape(task).select_fields(["gone"]).to_json().is_ok());
}

#[test]
fn the_same_shapes_are_one_catalog() {
    let one = tasks("same", title()).expect("a catalog");
    let shape = |catalog: ShapeCatalog| std::ptr::from_ref(catalog.shape(TASK).expect("a shape"));
    assert_eq!(shape(one), shape(tasks("same", title()).expect("a catalog")));
    assert_ne!(shape(one), shape(tasks("other", title()).expect("a catalog")));
    let mut longer = title();
    longer["maxLength"] = json!(6);
    assert_ne!(shape(one), shape(tasks("same", longer).expect("a catalog")));
    assert_eq!(format!("{one:?}"), "ShapeCatalog(\"same\")");
}

/// A query is a value like any other: it can go to another thread, and keeps its catalog.
#[test]
fn a_query_goes_to_another_thread() {
    let query =
        Select::from_shape(tasks("thread", title()).expect("a catalog").shape(TASK).expect("a shape"))
            .select_fields(["title"]);
    let storage = Storage::default();
    storage.set_default_dataset(support::Fake::new(|_, _| Ok(json!([{"id": "urn:t", "title": "Paint"}]))));
    let answer = std::thread::spawn(move || support::block_on(query.exec_on(&storage)).expect("rows"));
    assert_eq!(answer.join().expect("no panic")[0]["title"], "Paint");
}

#[test]
fn shapes_that_cannot_be_used_are_refused() {
    let with = |property: Value| json!({"id": TASK, "propertyShapes": [property]});
    for (shape, problem) in [
        (json!(3), "expected an object"),
        (json!({"label": "Task"}), "it has no \"id\""),
        (
            json!({"id": TASK, "closed": "yes"}),
            "\"closed\" of https://acme.example/shape/Task: expected true",
        ),
        (json!({"id": TASK, "extends": {"id": TASK}}), "extends itself"),
        (json!({"id": TASK, "extends": {"id": "urn:none"}}), "extends urn:none, which the catalog lacks"),
        (with(json!({"path": "schema:name"})), "a property has no \"label\""),
        (with(json!({"label": "a"})), "the property \"a\" has no \"path\""),
        (with(json!({"label": "a", "path": {"id": "https://x.example/a> ; <b"}})), "not safe to write"),
        (with(json!({"label": "a", "path": {"up": "schema:name"}})), "\"up\" is no path operator"),
        (with(json!({"label": "a", "path": "schema:name", "maxCount": -1})), "expected a whole number"),
        (with(json!({"label": "a", "path": "schema:name", "pattern": "("})), "is not a regular expression"),
        (
            with(json!({"label": "a", "path": "schema:name", "nodeKind": {"id": "urn:k"}})),
            "is not a node kind",
        ),
    ] {
        let refused = refusal(shape.clone());
        assert!(refused.contains(problem), "{shape} gave {refused}");
    }
    assert!(ShapeCatalog::from_json("deep", &"[".repeat(100_000)).is_err());
    let circle = ["urn:a", "urn:b", "urn:c"].map(|id| {
        let mut shape = ShapeData::new(id);
        shape.extends = Some(if id == "urn:a" { "urn:b" } else { "urn:c" }.to_owned());
        shape
    });
    assert!(ShapeCatalog::new("circle", circle)
        .expect_err("refused")
        .to_string()
        .contains("urn:c extends itself"));
}

/// A label that has a meaning of its own on the wire cannot be named, and the rest can.
#[test]
fn reserved_labels_are_left_out() {
    let property = |label: &str| json!({"label": label, "path": "schema:name"});
    let shape = json!([{"id": TASK, "propertyShapes": [property("and"), property("$id"), property("a.b"), property("ok")]}]);
    let task = ShapeCatalog::from_json("labels", &shape.to_string())
        .expect("a catalog")
        .shape(TASK)
        .expect("a shape");
    assert_eq!(task.properties().iter().map(|property| property.label()).collect::<Vec<_>>(), ["ok"]);
}

/// Shapes of the program can be in a catalog too, and mean the same there.
#[test]
fn declared_shapes_as_data() {
    let catalog = ShapeCatalog::new("declared", [ShapeData::from(Registered::shape())]).expect("a catalog");
    let shape = catalog.shape(Registered::shape().id()).expect("a shape");
    assert_eq!(
        ShapeData::from(shape).hash().expect("a hash"),
        ShapeData::from(Registered::shape()).hash().expect("a hash")
    );
    assert_eq!(shape.name(), "Person");
}

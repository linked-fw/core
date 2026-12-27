//! The declarations in `shapes.rs` say what `shapes.json` says.

use linked_core::{registry, Package, Shape, ShapeMeta};
use serde_json::Value;

use crate::{contract, layer_shapes, shapes};

#[test]
fn shapes_have_the_metadata_of_the_contract() {
    shapes::set_up();
    // Two shapes named PathNode, a fixture and a built-in one, have the same IRI.
    let fixture = |id: &str| (id == shapes::PathNode::shape().id()).then(shapes::PathNode::shape);
    let registered = registry::current();
    let of_queries = contract::json("shapes.json");
    let of_layer = contract::json("shapes-layer.json");
    let mut problems = compare_all(|id| fixture(id).or(registered.shape(id)), &of_queries);
    let of_library = layer_shapes::every_shape();
    problems.extend(compare_all(|id| of_library.shape(id), &of_layer));
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

fn compare_all(find: impl Fn(&str) -> Option<&'static ShapeMeta>, contract: &Value) -> Vec<String> {
    let mut problems = Vec::new();
    for shape in contract["shapes"].as_array().expect("a list of shapes") {
        let id = shape["id"].as_str().expect("an id");
        let Some(own) = find(id) else {
            problems.push(format!("{id}: not declared"));
            continue;
        };
        own.check().unwrap_or_else(|error| problems.push(format!("{id}: {error}")));
        // `ts` is the declaration in TypeScript; the other two are compared below.
        let head = without(shape, &["ts", "propertyShapes", "labels"]);
        compare(&mut problems, id, &parse(&own.to_json()), &head);

        let labels: Vec<_> = own.all_properties().iter().map(|property| property.label()).collect();
        compare(&mut problems, &format!("{id} labels"), &labels.into(), &shape["labels"]);

        let properties: Vec<_> = own.properties().iter().map(|property| parse(&property.to_json())).collect();
        let wanted = shape["propertyShapes"].as_array().expect("a list of properties");
        if properties.len() != wanted.len() {
            problems.push(format!("{id}: {} properties, not {}", properties.len(), wanted.len()));
        }
        for (own, wanted) in properties.iter().zip(wanted) {
            compare(&mut problems, wanted["id"].as_str().unwrap_or(id), own, wanted);
        }
    }
    problems
}

#[test]
fn package_names_become_slugs() {
    let contract = contract::json("shapes.json");
    for (name, slug) in contract["slugs"].as_object().expect("slugs") {
        assert_eq!(Package::new(name).slug(), slug.as_str().expect("a slug"), "{name}");
    }
    for package in contract["packages"].as_array().expect("packages") {
        let name = package["name"].as_str().expect("a name");
        let own = match package["baseUri"].as_str() {
            Some(base) => Package::new(name).base_uri(base),
            None => Package::new(name),
        };
        assert_eq!(own.iri(), package["iri"].as_str().expect("an iri"));
    }
}

fn parse(json: &str) -> Value {
    serde_json::from_str(json).expect("JSON")
}

fn without(value: &Value, keys: &[&str]) -> Value {
    let mut value = value.clone();
    if let Some(object) = value.as_object_mut() {
        for key in keys {
            object.shift_remove(*key);
        }
    }
    value
}

/// Numbers are compared as numbers and objects without regard to the order of their keys, which
/// the contract does not fix for metadata.
fn compare(problems: &mut Vec<String>, place: &str, own: &Value, wanted: &Value) {
    if !same(own, wanted) {
        problems.push(format!("{place}:\n  own      {own}\n  contract {wanted}"));
    }
}

fn same(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::Array(a), Value::Array(b)) => a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same(a, b)),
        (Value::Object(a), Value::Object(b)) => {
            a.len() == b.len() && a.iter().all(|(key, a)| b.get(key).is_some_and(|b| same(a, b)))
        }
        _ => a == b,
    }
}

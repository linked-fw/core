//! One name for the package of all shapes and ontologies of a crate, which this test is.
#![allow(dead_code)]

mod support;

use linked_core::{ontology, prelude::*, Package};

linked_core::package!(Package::new("acme-shop").base_uri("https://acme.example.org/"));

const OTHER: Package = Package::new("@acme/other");

ontology! {
    mod shop = "https://acme.example.org/ont/" { Order, number }
}

mod inside {
    use linked_core::{ontology, prelude::*};

    ontology! {
        #[ontology(package = "@acme/named")]
        pub mod named = "https://acme.example.org/named/" { a }
    }
    ontology! {
        #[ontology(package = crate::OTHER)]
        pub mod constant = "https://acme.example.org/constant/" { a }
    }

    #[derive(Shape)]
    #[shape(target_class = super::shop::Order)]
    pub struct Order {
        #[property(path = super::shop::number)]
        number: String,
    }

    #[derive(Shape)]
    #[shape(package = super::OTHER)]
    pub struct Other {}
}

#[test]
fn shapes_and_ontologies_share_the_package_of_the_crate() {
    #[derive(Shape)]
    struct InAFunction {}

    assert_eq!(inside::Order::shape().id(), "https://acme.example.org/shape/acme-shop/Order");
    assert_eq!(InAFunction::shape().id(), "https://acme.example.org/shape/acme-shop/InAFunction");
    assert_eq!(shop::ONTOLOGY.package(), "acme-shop");
}

#[test]
fn a_declaration_can_name_another() {
    assert_eq!(inside::Other::shape().id(), "https://linked.cm/shape/other/Other");
    assert_eq!(inside::named::ONTOLOGY.package(), "@acme/named");
    assert_eq!(inside::constant::ONTOLOGY.package(), "@acme/other");
}
#[cfg(feature = "ontology-sync")]
#[test]
fn the_ontologies_go_beside_the_shapes() {
    use linked_core::{GraphTarget, OntologyGraphSync, Registry};
    use serde_json::{json, Value};

    let store = support::Fake::new(|method, json| {
        let query: Value = serde_json::from_str(json).expect("JSON");
        let graph = query["graph"].as_str().unwrap_or_default();
        if method == "graphQuery" && !graph.contains("inference-probe") {
            assert_eq!(graph, "https://acme.example.org/pkg/acme-shop/graph/ontology");
        }
        Ok(match (method, query["op"].as_str()) {
            ("graphQuery", _) => json!({"graph": graph, "changed": true}),
            (_, Some("ask")) => true.into(),
            _ => json!([]),
        })
    });
    // Also without a shape that knows the root.
    let sync = OntologyGraphSync::of([shop::ONTOLOGY.with_data([("shop.ttl", "<urn:a> a <urn:b> .")])]);
    let sync = sync.registry(&Registry::new()).target(GraphTarget::Package);
    let done = support::block_on(sync.run_on(&store)).expect("synced");
    assert_eq!(done.written, ["acme-shop"]);
}

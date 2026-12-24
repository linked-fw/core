//! Ontologies: what the macro writes, what registering does, and what both refuse.
//!
//! Registering changes a list of the whole program, so the tests here register under packages of
//! their own.

use linked_core::ontologies::{graphs, linked_core as core, owl, prov, rdf, rdfs, sd, shacl, xsd};
use linked_core::{get_registered_ontologies, register_ontologies, suggested_prefixes, SuggestedPrefix};
use linked_core::{ontology, prelude::*, Iri, Ontology};

ontology! {
    /// The words of our own shop.
    #[ontology(name = "my-shop", suggested_prefix = "shop", data = ["data/shop.ttl"])]
    pub mod shop = "https://example.org/ont/shop/" {
        /// A bill for one customer.
        Invoice,
        total,
        paidBy,
        "3DModel",
        "ISO639-2",
        type,
        ns,
        NAMESPACE,
        summary = "short summary",
    }
}

ontology! {
    mod schema = "https://schema.org/" { Person, name, knows }
}

#[derive(Shape)]
#[shape(target_class = shop::Invoice)]
#[allow(dead_code)]
struct Invoice {
    #[property(path = shop::total, datatype = xsd::decimal, min_exclusive = 0)]
    total: f64,
    #[property(path = [shop::paidBy, schema::name])]
    customer: Vec<String>,
    #[property(path = shop::type_, in = [shop::_3DModel, shop::ISO639_2], default_value = shop::_3DModel)]
    kind: linked_core::Resource,
    #[property(path = shop::ns_, node_kind = [shacl::IRI, shacl::Literal])]
    about: Option<linked_core::Anything>,
}

#[test]
fn a_term_is_a_constant() {
    const INVOICE: Iri = shop::Invoice;
    assert_eq!(INVOICE, "https://example.org/ont/shop/Invoice");
    assert_eq!(shop::NAMESPACE, "https://example.org/ont/shop/");
    assert_eq!(shop::ns("vat"), "https://example.org/ont/shop/vat");
    let names: Vec<_> = shop::ONTOLOGY
        .terms()
        .iter()
        .map(|term| term.as_str().rsplit('/').next().unwrap_or("").to_owned())
        .collect();
    let listed =
        ["Invoice", "total", "paidBy", "3DModel", "ISO639-2", "type", "ns", "NAMESPACE", "short summary"];
    assert_eq!(names, listed);
    assert_eq!(shop::NAMESPACE_, "https://example.org/ont/shop/NAMESPACE");
    assert_eq!(shop::summary, "https://example.org/ont/shop/short summary");
}

#[test]
fn terms_work_in_a_declaration_and_in_a_query() {
    Invoice::shape().check().expect("a valid shape");
    assert_eq!(Invoice::shape().target_class(), Some(shop::Invoice.as_str()));
    let json: Vec<_> = Invoice::shape().properties().iter().map(|property| property.to_json()).collect();
    assert!(
        json[1].contains(
            r#""seq":[{"id":"https://example.org/ont/shop/paidBy"},{"id":"https://schema.org/name"}]"#
        ),
        "{}",
        json[1]
    );
    assert!(json[2].contains(r#""in":[{"id":"https://example.org/ont/shop/3DModel"}"#), "{}", json[2]);
    assert!(json[3].contains("shacl#IRIOrLiteral"), "{}", json[3]);

    let query = Invoice::query().where_(|i| i.kind().equals(shop::_3DModel)).to_json().expect("a query");
    assert!(query.contains(r#"{"@id":"https://example.org/ont/shop/3DModel"}"#), "{query}");
}

#[test]
fn the_built_in_ones_are_ontologies_as_well() {
    for (term, iri) in [
        (rdf::type_, "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"),
        (rdfs::label, "http://www.w3.org/2000/01/rdf-schema#label"),
        (xsd::dateTime, "http://www.w3.org/2001/XMLSchema#dateTime"),
        (shacl::in_, "http://www.w3.org/ns/shacl#in"),
        (owl::ObjectProperty, "http://www.w3.org/2002/07/owl#ObjectProperty"),
        (prov::wasAttributedTo, "http://www.w3.org/ns/prov#wasAttributedTo"),
        (sd::NamedGraph, "http://www.w3.org/ns/sparql-service-description#NamedGraph"),
        (core::displayRank, "https://linked.cm/ont/core/displayRank"),
        (graphs::allShapes, "https://linked.cm/pkg/core/graph/all-shapes"),
    ] {
        assert_eq!(term, iri);
    }
}

#[test]
fn registering_makes_an_ontology_known() {
    register_ontologies([shop::ONTOLOGY, schema::ONTOLOGY]).expect("valid ontologies");
    register_ontologies([shop::ONTOLOGY]).expect("again");
    let known = get_registered_ontologies();
    assert_eq!((known[0].package(), known[0].name()), ("@_linked/core", "core"));
    assert_eq!(known[0].suggested_prefix(), Some("core"));
    let found: Vec<_> = known.iter().filter(|known| known.namespace() == shop::NAMESPACE).collect();
    let [ours] = found[..] else { panic!("registered {} times", found.len()) };
    assert_eq!((ours.package(), ours.name()), ("linked-core", "my-shop"));
    assert_eq!(ours.data()[0].path, "data/shop.ttl");
    assert!(ours.data()[0].text.contains("shop:Invoice a"));

    let suggested = suggested_prefixes();
    let of = |prefix: &str| suggested.iter().find(|suggested| suggested.prefix == prefix);
    let is_ours = |found: &SuggestedPrefix| found.namespace == shop::NAMESPACE && found.name == "my-shop";
    assert!(of("shop").is_some_and(is_ours));
    assert!(suggested.iter().all(|suggested| suggested.namespace != schema::NAMESPACE));
    assert!(linked_core::Prefix::get_full_uri("shop").is_none(), "registering loads no prefix");
}

#[test]
fn registering_again_replaces() {
    let of = |term: &str| Ontology::new("replaced", "words", "https://example.org/w/").with_terms([term]);
    register_ontologies([of("a")]).expect("valid");
    register_ontologies([of("b")]).expect("valid");
    let known: Vec<_> =
        get_registered_ontologies().into_iter().filter(|known| known.package() == "replaced").collect();
    assert_eq!(known.len(), 1);
    assert_eq!(known[0].terms(), [linked_core::iri("https://example.org/w/b")]);
}

#[test]
fn what_is_not_valid_is_not_registered() {
    let of = |name: &str| Ontology::new("bad", name, "https://example.org/");
    let refused =
        |ontologies: Vec<Ontology>| register_ontologies(ontologies).expect_err("not valid").to_string();
    for name in ["", "Shop", "a b", "-a", "a--b", "a_"] {
        let text = refused(vec![of("fine"), of(name)]);
        assert_eq!(
            text,
            format!(
                "register_ontologies (bad): \"{name}\" is not a valid ontology name (lowercase letters and digits \
                 in words joined by \"-\" or \"_\")."
            )
        );
    }
    let text = refused(vec![of("a"), of("a")]);
    assert_eq!(text, "register_ontologies (bad): the ontology name \"a\" is declared twice.");
    let text = refused(vec![Ontology::new("bad", "a", "")]);
    assert_eq!(text, "register_ontologies (bad): the ontology \"a\" has no namespace.");
    let text = refused(vec![of("a").with_suggested_prefix("a.")]);
    assert!(text.contains("the suggested prefix \"a.\" of \"a\" is not a valid prefix"), "{text}");
    assert!(get_registered_ontologies().iter().all(|known| known.package() != "bad"));
}

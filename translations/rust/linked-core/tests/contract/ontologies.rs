//! The cases of the layer `ontologies` that a program does while it runs: registering, and prefixes.
//! The names of the constants are tested beside the macro that makes them.

use std::collections::BTreeMap;

use linked_core::ontologies::{graphs, linked_core as core, owl, prov, rdf, rdfs, sd, shacl, xsd};
use linked_core::{get_registered_ontologies, register_ontologies, suggested_prefixes, Ontology};
use linked_core::{Prefix, PrefixMap};
use serde_json::{json, Value};

use crate::contract;

fn of_feature(id: &str) -> Vec<Value> {
    let is_of = |case: &Value| case["id"].as_str().is_some_and(|case| case.starts_with(id));
    let cases = contract::cases("ontologies").into_iter().filter(is_of);
    cases.filter(|case| case["untyped"] != true).collect()
}

fn text(value: &Value) -> &str {
    value.as_str().expect("a text")
}

fn declared(package: &str, value: &Value) -> Ontology {
    let namespace = text(&value["namespace"]);
    let terms = value["terms"].as_object().into_iter().flatten();
    let mut ontology =
        Ontology::new(package, text(&value["name"]), namespace).with_terms(terms.map(|(name, _)| name));
    if let Some(prefix) = value["suggestedPrefix"].as_str() {
        ontology = ontology.with_suggested_prefix(prefix);
    }
    if let Some(files) = value["data"].as_array() {
        ontology = ontology.with_data(files.iter().map(|file| (text(file), "")));
    }
    ontology
}

#[test]
fn registering() {
    for case in of_feature("ontologies.register/") {
        let mut packages = Vec::new();
        let mut refused = None;
        for (index, call) in case["register"].as_array().expect("calls").iter().enumerate() {
            let package = text(&call["package"]);
            packages.push(package);
            let ontologies = call["ontologies"].as_array().expect("a list");
            if register_ontologies(ontologies.iter().map(|value| declared(package, value))).is_err() {
                refused = Some(index);
            }
        }
        assert_eq!(refused.map(|index| json!(index)).as_ref(), case["error"].get("call"), "{}", case["id"]);

        let ours = |package: &str| packages.contains(&package);
        let registered: Value = get_registered_ontologies()
            .iter()
            .filter(|known| ours(known.package()))
            .map(|known| {
                let terms: serde_json::Map<_, _> = known
                    .terms()
                    .iter()
                    .map(|term| (term.as_str()[known.namespace().len()..].to_owned(), json!(term.as_str())))
                    .collect();
                let data: Vec<_> = known.data().iter().map(|file| &file.path).collect();
                json!({"package": known.package(), "name": known.name(), "namespace": known.namespace(),
                       "data": data, "terms": terms})
            })
            .collect();
        assert_eq!(registered, case["registered"], "{}", case["id"]);
        let suggested: Value = suggested_prefixes()
            .into_iter()
            .filter(|known| ours(&known.package))
            .map(|known| {
                json!({"package": known.package, "name": known.name, "namespace": known.namespace,
                       "prefix": known.prefix})
            })
            .collect();
        assert_eq!(suggested, case["suggested"], "{}", case["id"]);
    }
}

fn map(value: &Value) -> Result<PrefixMap, linked_core::Error> {
    PrefixMap::new(value.as_object().into_iter().flatten().map(|(prefix, iri)| (prefix, text(iri))))
}

#[test]
fn prefixes() {
    for case in of_feature("prefixes.") {
        let before = map(&case["before"]).expect("a valid map");
        let loaded = map(&case["prefixes"]);
        assert_eq!(loaded.is_err(), case.get("error").is_some(), "{}", case["id"]);
        let prefixes = loaded.unwrap_or(before);
        let entries: BTreeMap<_, _> = prefixes.iter().collect();
        assert_eq!(json!(entries), case["loaded"], "{}", case["id"]);
        for call in case["calls"].as_array().expect("calls") {
            let value = text(&call["value"]);
            let place = format!("{} {call}", case["id"]);
            match text(&call["call"]) {
                "toPrefixed" => assert_eq!(json!(prefixes.to_prefixed(value)), call["result"], "{place}"),
                "isFullIri" => assert_eq!(json!(Prefix::is_full_iri(value)), call["result"], "{place}"),
                "toFull" => match (prefixes.to_full(value), call.get("unknownPrefix")) {
                    (Ok(iri), None) => assert_eq!(json!(iri), call["result"], "{place}"),
                    (Err(error), Some(unknown)) => {
                        assert!(error.to_string().contains(text(&unknown["prefix"])), "{place}: {error}");
                    }
                    (own, _) => panic!("{place}: {own:?}"),
                },
                other => panic!("no such call: {other}"),
            }
        }
    }
}

/// Every term of core is a constant here, and the other way around.
#[test]
fn vocabularies() {
    let Ok(file) = std::fs::read_to_string(contract::dir().join("ontologies.json")) else {
        return println!("this version of the contract has no vocabularies");
    };
    let file: Value = serde_json::from_str(&file).expect("JSON");
    let own = [rdf::ONTOLOGY, rdfs::ONTOLOGY, xsd::ONTOLOGY, shacl::ONTOLOGY, owl::ONTOLOGY, prov::ONTOLOGY]
        .into_iter()
        .chain([sd::ONTOLOGY, core::ONTOLOGY]);
    let own: BTreeMap<_, _> = own.map(|own| (own.name().to_owned(), own)).collect();
    let terms = |ontology: &Ontology| {
        let mut terms: Vec<_> = ontology.terms().iter().map(|term| term.as_str().to_owned()).collect();
        terms.sort();
        terms
    };
    let wanted = file["vocabularies"].as_array().expect("vocabularies");
    for vocabulary in wanted {
        let own = own.get(text(&vocabulary["name"])).unwrap_or_else(|| panic!("no {}", vocabulary["name"]));
        assert_eq!(own.namespace(), vocabulary["namespace"], "{}", own.name());
        let listed = vocabulary["terms"].as_array().expect("terms");
        let mut listed: Vec<_> = listed.iter().map(|term| text(&term["iri"]).to_owned()).collect();
        listed.sort();
        assert_eq!(terms(own), listed, "{}", own.name());
    }
    assert_eq!(own.len(), wanted.len());
    assert!(terms(&graphs::ONTOLOGY).iter().all(|graph| file["graphs"].to_string().contains(graph)));
}

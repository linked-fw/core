//! What the contract has no cases for: the sync of ontologies as graphs.
#![cfg(feature = "ontology-sync")]

mod support;

use std::sync::{Arc, Mutex};

use linked_core::Value;
use linked_core::{prelude::*, DatasetError, GraphTarget, Ontology, OntologyGraphSync, Package, Registry};
use serde_json::json;
use support::{block_on, Fake};

type Sent = Arc<Mutex<Vec<(String, Value)>>>;

/// An empty store that finds what it is asked for, and what it was sent.
fn store() -> (Fake<impl Fn(&str, &str) -> Result<Value, DatasetError> + Send + Sync>, Sent) {
    let sent = Sent::default();
    let log = sent.clone();
    let store = Fake::new(move |method, json| {
        let query: Value = serde_json::from_str(json).expect("JSON");
        let answer = match (method, query["op"].as_str()) {
            ("graphQuery", _) => json!({"graph": query["graph"], "changed": true}),
            (_, Some("ask")) => true.into(),
            _ => json!([]),
        };
        log.lock().unwrap().push((method.to_owned(), query));
        Ok(answer)
    });
    (store, sent)
}

/// The graphs of ontologies that were written, without those of trials, and how many trials there were.
fn written(sent: &Sent) -> (Vec<Value>, usize) {
    let sent = std::mem::take(&mut *sent.lock().unwrap());
    let created: Vec<_> =
        sent.into_iter().map(|(_, query)| query).filter(|query| query["kind"] == "graph_create").collect();
    let (trials, graphs): (Vec<_>, Vec<_>) = created
        .into_iter()
        .partition(|query| query["graph"].as_str().is_some_and(|graph| graph.contains("inference-probe")));
    (graphs, trials.len() / 2)
}

fn words(package: &'static str, text: &'static str) -> Ontology {
    Ontology::new(package, "words", format!("https://example.org/{package}/"))
        .with_data([("words.ttl", text)])
}

fn sync(ontologies: impl IntoIterator<Item = Ontology>) -> OntologyGraphSync {
    OntologyGraphSync::of(ontologies).registry(&Registry::new()).target(GraphTarget::Package)
}

#[test]
fn nothing_is_sent_for_the_default_graph() {
    let (store, sent) = store();
    let sync = sync([words("a", "<urn:a> a <urn:b> .")]).target(GraphTarget::Default);
    let error = block_on(sync.run_on(&store)).unwrap_err();
    assert!(error.to_string().contains("default graph"), "{error}");
    assert!(sent.lock().unwrap().is_empty());
}

#[test]
fn nodes_without_a_name_stay_apart() {
    let (store, sent) = store();
    let one = "_:x <urn:p> [ <urn:q> _:x ] .";
    let all = sync([words("a", one), words("b", one)]).target(GraphTarget::Shared("urn:all".to_owned()));
    block_on(all.run_on(&store)).expect("synced");
    let (graphs, _) = written(&sent);
    let text = graphs[0]["content"]["text"].as_str().unwrap();
    for (one, other) in [("_:b0", "_:b1"), ("_:b2", "_:b3")] {
        assert!(text.contains(&format!("{one} <urn:q> {other} .\n")), "{text}");
        assert!(text.contains(&format!("{other} <urn:p> {one} .\n")), "{text}");
    }
    assert_eq!(text.lines().count(), 4);
}

#[test]
fn a_store_is_tried_once() {
    let ((first, sent), (second, sent_to_second)) = (store(), store());
    let sync = sync([words("a", "<urn:a> a <urn:b> .")]);
    for trials in [1, 0] {
        block_on(sync.run_on(&first)).expect("synced");
        assert_eq!(written(&sent).1, trials);
    }
    // Another store may differ, even one of the same name.
    block_on(sync.run_on(&second)).expect("synced");
    assert_eq!(written(&sent_to_second).1, 1);
}

#[test]
fn the_graph_is_named_by_the_shapes_of_the_package() {
    const BIRDS: Package = Package::new("@example/birds").base_uri("https://birds.example.org/");

    #[derive(Shape)]
    #[shape(package = BIRDS)]
    struct Bird {
        #[property(path = "https://example.org/name")]
        #[allow(dead_code)]
        name: Option<String>,
    }

    let (store, sent) = store();
    let own = sync([words("@example/birds", "<urn:a> a <urn:b> .")]);
    block_on(own.registry(&Registry::new().with::<Bird>()).run_on(&store)).expect("synced");
    assert_eq!(written(&sent).0[0]["graph"], "https://birds.example.org/pkg/birds/graph/ontology");
}

#[test]
fn two_packages_cannot_have_one_graph() {
    let (store, sent) = store();
    let sync = sync([words("@one/words", "<urn:a> a <urn:b> ."), words("@two/words", "<urn:c> a <urn:d> .")]);
    let error = block_on(sync.run_on(&store)).unwrap_err();
    assert!(error.to_string().contains("@one/words") && error.to_string().contains("@two/words"), "{error}");
    assert!(sent.lock().unwrap().is_empty());
}

/// A trial leaves nothing behind when the store refuses half of it.
#[test]
fn a_trial_that_fails_is_cleaned_up() {
    let sent = Sent::default();
    let log = sent.clone();
    let store = Fake::new(move |method, json| {
        let query: Value = serde_json::from_str(json).expect("JSON");
        log.lock().unwrap().push((method.to_owned(), query.clone()));
        match method {
            "graphQuery" => Ok(json!({"graph": query["graph"], "changed": true})),
            _ if query["op"] == "ask" => Err("out of order".into()),
            _ => Ok(json!([])),
        }
    });
    let done = block_on(sync([words("a", "<urn:a> a <urn:b> .")]).run_on(&store)).expect("synced");
    assert_eq!(done.written, ["a"]);
    let sent = sent.lock().unwrap();
    let of = |kind: &str| {
        let graphs = sent.iter().filter(|(_, query)| query["kind"] == kind);
        let mut graphs: Vec<_> = graphs.map(|(_, query)| query["graph"].to_string()).collect();
        graphs.retain(|graph| graph.contains("inference-probe"));
        graphs.sort();
        graphs
    };
    assert_eq!(of("graph_create").len(), 2);
    assert_eq!(of("graph_create"), of("graph_drop"));
}

/// The graphs of a trial go too when the statement in the default graph is refused. Then there is
/// nothing to take back.
#[test]
fn a_trial_whose_statement_is_refused_leaves_no_graph() {
    let sent = Sent::default();
    let log = sent.clone();
    let store = Fake::new(move |method, json| {
        let query: Value = serde_json::from_str(json).expect("JSON");
        log.lock().unwrap().push((method.to_owned(), query.clone()));
        match method {
            "graphQuery" => Ok(json!({"graph": query["graph"], "changed": true})),
            "updateQuery" if query["shape"].as_str().is_some_and(|shape| shape.ends_with("ClassAxioms")) => {
                Err("ClassAxioms is not a shape of this store".into())
            }
            _ if query["op"] == "ask" => Ok(json!(false)),
            _ => Ok(json!([])),
        }
    });
    block_on(sync([words("a", "<urn:a> a <urn:b> .")]).run_on(&store)).expect("synced");
    let sent = sent.lock().unwrap();
    let steps: Vec<_> = sent
        .iter()
        .filter(|(_, query)| query.to_string().contains("nference"))
        .map(|(method, query)| query["kind"].as_str().unwrap_or(method))
        .collect();
    let trial = ["graph_create", "graph_create", "readQuery", "updateQuery", "graph_drop", "graph_drop"];
    assert_eq!(steps, trial);
}

/// What a store answers is not trusted: another kind of value is an error, and no graph is written.
#[test]
fn an_answer_that_is_no_list_of_records_is_an_error() {
    for answer in [json!({}), json!("no"), json!([1]), json!([{"package": "x"}])] {
        let store = Fake::new(move |method, _| {
            assert_eq!(method, "readQuery");
            Ok(answer.clone())
        });
        let sync = sync([words("a", "<urn:a> a <urn:b> .")]);
        block_on(sync.run_on(&store)).expect_err("no list of records");
    }
}

#[test]
fn a_store_without_graph_queries_is_an_error() {
    let mut store = store().0;
    store.graphs = false;
    let error = block_on(sync([words("a", "<urn:a> a <urn:b> .")]).run_on(&store)).unwrap_err();
    assert!(error.to_string().contains("no graph queries"), "{error}");
}

//! The cases about ontologies in the store: the syncs of the layer `sync`, and the layer `turtle`,
//! which says what is sent of a data file.

use std::collections::BTreeMap;
use std::sync::Mutex;

use linked_core::{
    ExecError, GraphTarget, Ontology, OntologyGraphSync, OntologyGraphsResult, RoutedOntologyGraphs, Value,
};
use serde_json::json;

use crate::contract;
use crate::layer::registry_of;
use crate::routing::{count_warnings, warnings};
use crate::shape_graphs::{compare, list, moved, names, text, Stores};
use crate::support::{block_on, Fake};

/// A file is part of the program here, so none can be missing when it runs. One that is no Turtle
/// stands for it.
fn ontology(value: &Value) -> Ontology {
    let ontology = Ontology::new(text(&value["package"]), text(&value["name"]), text(&value["namespace"]));
    let Some(files) = value["files"].as_object().filter(|files| !files.is_empty()) else { return ontology };
    let is_lost = value.get("unreadable").is_some();
    ontology
        .with_data(files.iter().map(|(path, file)| (path, if is_lost { "no such file" } else { text(file) })))
}

fn sync_of(case: &Value) -> OntologyGraphSync {
    let ontologies = list(&case["ontologies"]);
    let mut sync = OntologyGraphSync::of(ontologies.iter().map(ontology))
        .registry(&registry_of(case))
        .target(match case["targets"]["ontologyGraph"].as_str() {
            None => GraphTarget::Package,
            Some("default") => GraphTarget::Default,
            Some(graph) => GraphTarget::Shared(graph.to_owned()),
        });
    if let Some(root) = case["stores"]["main"]["dataRoot"].as_str() {
        sync = sync.data_root(root);
    }
    sync
}

fn with_options(mut sync: OntologyGraphSync, options: &Value) -> OntologyGraphSync {
    for (option, value) in options.as_object().expect("options") {
        sync = match option.as_str() {
            "packages" => sync.packages(list(value).iter().map(text)),
            "force" if value == true => sync.force(),
            "orphanScope" if value == "all" => sync.drop_unregistered(),
            "prune" if value == false => sync.keep_moved(),
            other => panic!("no option {other}: {value}"),
        };
    }
    sync
}

fn of_one(done: &OntologyGraphsResult) -> Value {
    json!({
        "written": done.written,
        "skipped": done.skipped,
        "pruned": done.pruned,
        "target": match &done.target {
            GraphTarget::Package => "package",
            GraphTarget::Default => "default",
            GraphTarget::Shared(graph) => graph,
        },
    })
}

fn of_all(done: &RoutedOntologyGraphs) -> Value {
    let stores = done.stores.iter().map(|(name, done)| json!({"dataset": name, "result": of_one(done)}));
    let failed = done.failed.iter().map(|(name, error)| json!({"dataset": name, "error": error.to_string()}));
    json!({
        "targets": stores.collect::<Vec<_>>(),
        "pruned": moved(&done.pruned),
        "leftovers": moved(&done.leftovers),
        "failed": failed.collect::<Vec<_>>(),
    })
}

/// The words are those of the store, or of this library where core has words of its own.
fn is_same_error(own: &ExecError, wanted: &str) -> bool {
    let own = own.to_string();
    if wanted.contains("cannot replace default-graph terms") {
        own.contains("cannot be kept in the default graph")
    } else if wanted.starts_with("[syncOntologies]") {
        own.contains("this store has no graph queries")
    } else {
        wanted.contains(&own)
    }
}

fn check(case: &Value) -> Result<(), String> {
    let stores = Stores::new(case);
    // Every run is of the same prepared sync, which knows the stores it has tried.
    let sync = sync_of(case);
    let storage = case.get("routed").map(|routed| stores.storage(routed));
    if let Some(storage) = &storage {
        let routes = sync.routes(storage);
        let own: serde_json::Map<_, _> =
            routes.iter().map(|(package, stores)| (package.clone(), names(stores))).collect();
        if Value::Object(own.clone()) != case["goesTo"]["ontologies"] {
            return Err(format!("goes to {own:?}, not {}", case["goesTo"]));
        }
    }
    for run in list(&case["runs"]) {
        let mut exchanges = list(&run["exchanges"]);
        if case["stores"]["main"]["graphQueries"] == "missing" {
            // Core sees before it asks that such a store has no method for graph queries. Here every
            // dataset has one, which refuses: the sync finds out after what it reads first.
            for (shape, fields) in [
                ("OntologyGraph", r#"["package","contentHash","packageHashes"]"#),
                ("OntologySync", r#"["ontologyHash"]"#),
                ("OntologyGraph", r#"["package","modified"]"#),
            ] {
                let read = format!(
                    r#"{{"v":"1.10","shape":"https://linked.cm/shape/core/{shape}","fields":{fields}}}"#
                );
                exchanges.push(json!({"method": "readQuery", "wire": read, "answer": []}));
            }
        }
        stores.script.exchanges.lock().expect("no panic before").extend(exchanges);
        let sync = with_options(sync.clone(), &run["options"]);
        let done: Result<Value, ExecError> = match &storage {
            Some(storage) => block_on(sync.run_routed_on(storage)).map(|done| of_all(&done)),
            None => block_on(sync.run_on(&stores.by_name["main"])).map(|done| of_one(&done)),
        };
        let warned = warnings();
        let mut problems = std::mem::take(&mut *stores.script.problems.lock().expect("no panic before"));
        let left = std::mem::take(&mut *stores.script.exchanges.lock().expect("no panic before"));
        problems.extend(left.iter().map(|exchange| format!("not sent: {exchange}")));
        match (done, run["error"]["message"].as_str()) {
            (Ok(mut own), None) => problems.extend(compare(&mut own, &mut run["result"].clone()).err()),
            (Err(error), Some(wanted)) if is_same_error(&error, wanted) => {}
            (own, wanted) => problems.push(format!("gave {own:?}, not {wanted:?}")),
        }
        let expected = list(&run["warnings"]).len();
        if warned != expected {
            problems.push(format!("{warned} warnings, not {expected}"));
        }
        if !problems.is_empty() {
            return Err(problems.join("\n   "));
        }
    }
    Ok(())
}

fn report(problems: Vec<String>) {
    assert!(problems.is_empty(), "{} problems\n{}", problems.len(), problems.join("\n"));
}

#[test]
fn ontologies_go_into_graphs_as_the_contract_says() {
    count_warnings();
    let cases = contract::cases("sync");
    let of_ontologies: Vec<_> = cases.iter().filter(|case| case["sync"] != "shapes").collect();
    println!("{} cases of sync, {} of them about ontologies", cases.len(), of_ontologies.len());
    assert!(of_ontologies.iter().all(|case| case["sync"] == "ontologies"));
    let problems = of_ontologies.iter().filter_map(|case| {
        let short: String = check(case).err()?.chars().take(3000).collect();
        Some(format!("{}: {short}", case["id"]))
    });
    report(problems.collect());
}

/// What a sync of these files sends to a store that is empty: the hash and the triples. Nothing when
/// it leaves them out.
fn sent(files: &[Value]) -> Option<(String, String)> {
    let sent = Mutex::new(None);
    let paths = files.iter().enumerate().map(|(index, file)| (format!("{index}.ttl"), text(file)));
    let ontology = Ontology::new("files", "files", "https://example.org/").with_data(paths);
    let sync = OntologyGraphSync::of([ontology]).target(GraphTarget::Package);
    let store = Fake::new(|method, json| {
        let query: Value = serde_json::from_str(json).expect("JSON");
        if query["graph"] == "https://linked.cm/pkg/files/graph/ontology" {
            let part = |value: &Value| text(value).to_owned();
            *sent.lock().expect("no panic") =
                Some((part(&query["contentHash"]), part(&query["content"]["text"])));
        }
        Ok(match (method, query["op"].as_str()) {
            ("graphQuery", _) => json!({"graph": query["graph"], "changed": true}),
            (_, Some("ask")) => true.into(),
            _ => json!([]),
        })
    });
    let done = block_on(sync.run_on(&store)).expect("a sync");
    drop(store);
    let sent = sent.into_inner().expect("no panic");
    assert_eq!((done.written.len(), done.skipped.len()), if sent.is_some() { (1, 0) } else { (0, 1) });
    sent
}

/// The nodes without a name, numbered in the order of the text, and the lines sorted.
fn as_a_set(triples: &str) -> Vec<String> {
    let mut labels = BTreeMap::new();
    let mut lines: Vec<_> = triples
        .lines()
        .map(|line| {
            let mut number = |word: &str| {
                let next = labels.len();
                format!("_:{}", labels.entry(word.to_owned()).or_insert(next))
            };
            let words = line.split(' ');
            let words = words.map(|word| if word.starts_with("_:") { number(word) } else { word.to_owned() });
            words.collect::<Vec<_>>().join(" ")
        })
        .collect();
    lines.sort();
    lines
}

#[test]
fn data_files_are_read_as_the_contract_says() {
    count_warnings();
    let mut problems = Vec::new();
    for case in contract::cases("turtle") {
        let (id, files) = (text(&case["id"]), list(&case["files"]));
        let own = sent(&files);
        let warned = warnings();
        if case["refused"] == true || id == "turtle.other/graph" {
            // The second is a graph in braces, which is no Turtle: a library may refuse it.
            if own.is_some() || warned != 1 {
                problems.push(format!("{id}: not refused, {own:?}, {warned} warnings"));
            }
            continue;
        }
        let Some((hash, triples)) = own else {
            problems.push(format!("{id}: refused"));
            continue;
        };
        let wanted = text(&case["nTriples"]);
        // The reader gives the links of a list in another order, which is the same graph.
        let same = match id {
            "turtle.blank-nodes/collection" => as_a_set(&triples) == as_a_set(wanted),
            _ => triples == wanted,
        };
        if !same || hash != case["hash"] || warned != 0 {
            problems.push(format!("{id}: {hash}\n{triples}\nnot {}\n{wanted}", case["hash"]));
        }
    }
    report(problems);
}

/// The library brings the data of its own words.
#[test]
fn the_data_of_core_is_that_of_the_contract() {
    let known = linked_core::get_registered_ontologies();
    let core =
        known.iter().find(|ontology| ontology.package() == "@_linked/core").expect("the words of core");
    let [file] = core.data() else { panic!("one file") };
    let same = file.text == contract::read(&contract::dir().join("data/core.ttl"));
    assert!(same, "copy contract/data/core.ttl to linked-core/data");
}

//! The cases of the layer `sync` that are about shapes: which graphs a sync writes, and where.

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

use linked_core::shapes::{NodeShape, PropertyShape};
use linked_core::{
    AppGraph, Dataset, DatasetError, ExecError, GraphQueryCode, GraphQueryError, GraphTarget, MovedGraph,
    OntologyGraph, Registry, RoutedShapeGraphs, ShapeGraphSync, ShapeGraphsResult, Storage, Value,
};
use serde_json::json;

use crate::contract;
use crate::layer::registry_of;
use crate::routing::{count_warnings, warnings};
use crate::shapes::{Part, Section, Topic};
use crate::support::{block_on, Fake};

pub fn list(value: &Value) -> Vec<Value> {
    value.as_array().cloned().unwrap_or_default()
}

pub fn text(value: &Value) -> &str {
    value.as_str().unwrap_or_else(|| panic!("no text: {value}"))
}

/// The JSON with `{token}` for the letters and digits that a trial of a store makes up.
fn without_token(json: &str) -> String {
    let is_token = |c: char| c.is_ascii_hexdigit();
    ["linked-inference-probe-", "inferenceProbe/"].iter().fold(json.to_owned(), |json, marker| {
        let mut parts = json.split(marker);
        let first = parts.next().unwrap_or_default().to_owned();
        parts.fold(first, |out, part| {
            let end = part.find(|c| !is_token(c)).unwrap_or(part.len());
            let (token, rest) = part.split_at(end);
            let token = if token.len() == 20 { "{token}" } else { token };
            format!("{out}{marker}{token}{rest}")
        })
    })
}

/// What the stores still have to receive, and what was wrong.
#[derive(Default)]
pub struct Script {
    pub exchanges: Mutex<std::collections::VecDeque<Value>>,
    pub problems: Mutex<Vec<String>>,
}

impl Script {
    fn answer(&self, store: &str, method: &str, own: &str) -> Result<Value, DatasetError> {
        let own = &without_token(own);
        let wanted = self.exchanges.lock().expect("no panic before").pop_front().unwrap_or_default();
        let to = wanted["store"].as_str().unwrap_or(store);
        if (to, wanted["method"].as_str(), wanted["wire"].as_str()) != (store, Some(method), Some(own)) {
            let problem = format!("{store} was sent {method} {own}, expected {wanted}");
            self.problems.lock().expect("no panic before").push(problem);
        }
        let Some(message) = wanted["fails"]["message"].as_str() else {
            return Ok(wanted.get("answer").cloned().unwrap_or_default());
        };
        let code = match wanted["fails"]["code"].as_str() {
            Some("graph-exists") => GraphQueryCode::GraphExists,
            Some("graph-not-registered") => GraphQueryCode::GraphNotRegistered,
            Some("unsupported-query-kind") => GraphQueryCode::UnsupportedQueryKind,
            Some(other) => panic!("no code {other}"),
            None => return Err(message.into()),
        };
        let query = linked_core::Query::request(&linked_core::Triples::for_node("https://example.org/a"))
            .expect("a query");
        Err(GraphQueryError::new(code, &query, message).into())
    }
}

fn sync_of(registry: &Registry, case: &Value, options: &Value) -> ShapeGraphSync {
    let mut sync = registry.sync_shape_graphs().target(match case["targets"]["shapeGraph"].as_str() {
        None => GraphTarget::Package,
        Some("default") => GraphTarget::Default,
        Some(graph) => GraphTarget::Shared(graph.to_owned()),
    });
    for (option, value) in options.as_object().expect("options") {
        sync = match option.as_str() {
            "packages" => sync.packages(list(value).iter().map(text)),
            "force" if value == true => sync.force(),
            "orphanScope" if value == "all" => sync.drop_unregistered(),
            "appShapes" => {
                let sync = sync.app_graph(text(&value["graph"]));
                match value["package"].as_str() {
                    Some(package) => sync.app_package(package),
                    None => sync,
                }
            }
            other => panic!("no option {other}: {value}"),
        };
    }
    sync
}

/// A result as the contract writes it.
fn of_one(done: &ShapeGraphsResult) -> Value {
    let mut out = json!({
        "written": done.written,
        "skipped": done.skipped,
        "pruned": done.pruned,
        "cleaned": done.cleaned,
        "target": match &done.target {
            GraphTarget::Package => "package",
            GraphTarget::Default => "default",
            GraphTarget::Shared(graph) => graph,
        },
    });
    if let Some(app_graph) = done.app_graph {
        out["appGraph"] = match app_graph {
            AppGraph::Written => "written",
            AppGraph::Skipped => "skipped",
            AppGraph::Dropped => "dropped",
        }
        .into();
    }
    if let Some(written) = done.default_graph {
        out["defaultGraph"] = written.into();
    }
    if done.fallback {
        out["fallback"] = true.into();
    }
    out
}

pub fn moved(graphs: &[MovedGraph]) -> Value {
    let json = |moved: &MovedGraph| json!({"dataset": moved.dataset, "package": moved.package, "graph": moved.graph.as_str()});
    graphs.iter().map(json).collect()
}

/// The names that a case has for these stores.
pub fn names(stores: &[Arc<dyn Dataset>]) -> Value {
    stores.iter().map(|store| store.name()["Store \"".len()..].trim_end_matches('"').to_owned()).collect()
}

fn of_all(done: &RoutedShapeGraphs) -> Value {
    let stores = done.stores.iter().map(|(name, done)| json!({"dataset": name, "result": of_one(done)}));
    let failed = done.failed.iter().map(|(name, error)| json!({"dataset": name, "error": error.to_string()}));
    json!({
        "targets": stores.collect::<Vec<_>>(),
        "pruned": moved(&done.pruned),
        "leftovers": moved(&done.leftovers),
        "failed": failed.collect::<Vec<_>>(),
    })
}

/// The words of an error are those of the store, or of this library where the store had none.
pub fn compare(own: &mut Value, wanted: &mut Value) -> Result<(), String> {
    let (failed, expected) = (own["failed"].take(), wanted["failed"].take());
    let (failed, expected) = (list(&failed), list(&expected));
    let same = failed.len() == expected.len()
        && failed.iter().zip(&expected).all(|(own, wanted)| {
            let from_store = text(&wanted["error"]).starts_with("Error while executing query");
            own["dataset"] == wanted["dataset"]
                && (!from_store || text(&wanted["error"]).contains(text(&own["error"])))
        });
    if same && own == wanted {
        Ok(())
    } else {
        Err(format!("gave {own}, failed {failed:?}\n   not {wanted}, failed {expected:?}"))
    }
}

pub struct Stores {
    pub script: Arc<Script>,
    pub by_name: BTreeMap<String, Arc<dyn Dataset>>,
}

impl Stores {
    pub fn new(case: &Value) -> Self {
        let script = Arc::new(Script::default());
        let stores = case["stores"].as_object().expect("stores").iter().map(|(name, store)| {
            let (script, own) = (script.clone(), name.clone());
            let mut fake = Fake::new(move |method, json| script.answer(&own, method, json));
            fake.name = format!("Store \"{name}\"");
            fake.graphs = store["graphQueries"] != "missing";
            (name.clone(), Arc::new(fake) as Arc<dyn Dataset>)
        });
        Stores { by_name: stores.collect(), script: script.clone() }
    }

    pub fn storage(&self, routed: &Value) -> Storage {
        let storage = Storage::default();
        if let Some(default) = routed["default"].as_str() {
            storage.set_default_dataset(self.by_name[default].clone());
        }
        for (name, shapes) in routed["pins"].as_object().expect("pins") {
            let store = self.by_name[name].clone();
            for shape in list(shapes) {
                match text(&shape) {
                    "Topic" => storage.set_dataset_for_shapes::<Topic>(store.clone()),
                    "Part" => storage.set_dataset_for_shapes::<Part>(store.clone()),
                    "Section" => storage.set_dataset_for_shapes::<Section>(store.clone()),
                    "OntologyGraph" => storage.set_dataset_for_shapes::<OntologyGraph>(store.clone()),
                    "NodeShape" => storage.set_dataset_for_shapes::<NodeShape>(store.clone()),
                    "PropertyShape" => storage.set_dataset_for_shapes::<PropertyShape>(store.clone()),
                    other => panic!("no shape {other}"),
                }
            }
        }
        storage
    }
}

fn check(case: &Value) -> Result<(), String> {
    let stores = Stores::new(case);
    let registry = registry_of(case);
    let storage = case.get("routed").map(|routed| stores.storage(routed));
    if let Some(storage) = &storage {
        let routes = registry.sync_shape_graphs().routes(storage);
        let packages: serde_json::Map<_, _> =
            routes.packages.iter().map(|(package, stores)| (package.clone(), names(stores))).collect();
        let wanted = &case["goesTo"];
        let own = (Value::Object(packages), names(&routes.app_graph), names(&storage.get_datasets()));
        if own != (wanted["shapes"].clone(), wanted["appShapes"].clone(), wanted["stores"].clone()) {
            return Err(format!("goes to {own:?}, not {wanted}"));
        }
    }
    for run in list(&case["runs"]) {
        let mut exchanges = list(&run["exchanges"]);
        if case["stores"]["main"]["graphQueries"] == "missing" {
            // Core sees before it asks that such a store has no method for graph queries. Here every
            // dataset has one, which refuses: the sync finds out after it read the records.
            let read = r#"{"v":"1.10","shape":"https://linked.cm/shape/core/ShapesGraph","fields":["package","contentHash","packageHashes"]}"#;
            exchanges.insert(0, json!({"method": "readQuery", "wire": read, "answer": []}));
        }
        stores.script.exchanges.lock().expect("no panic before").extend(exchanges);
        let sync = sync_of(&registry, case, &run["options"]);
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
            (Err(error), Some(wanted)) if wanted.contains(&error.to_string()) => {}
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

#[test]
fn shapes_go_into_graphs_as_the_contract_says() {
    count_warnings();
    let cases = contract::cases("sync");
    let of_shapes: Vec<_> = cases.iter().filter(|case| case["sync"] == "shapes").collect();
    println!("{} cases of sync, {} of them about shapes", cases.len(), of_shapes.len());
    let problems = of_shapes.iter().filter_map(|case| {
        let problem = check(case).err()?;
        let short: String = problem.chars().take(3000).collect();
        Some(format!("{}: {short}", case["id"]))
    });
    let problems: Vec<_> = problems.collect();
    assert!(problems.is_empty(), "{} problems\n{}", problems.len(), problems.join("\n"));
}

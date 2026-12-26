//! What the contract has no cases for: the sync of shapes as graphs, and the warnings around writes.

mod support;

use std::sync::{Arc, Mutex};

use linked_core::{prelude::*, Dynamic, ExecError, GraphTarget, Node, Registry};
use linked_core::{Package, Storage, Update, Value};
use serde_json::json;
use support::{block_on, Fake};

const NOTES: Package = Package::new("@example/notes").base_uri("https://notes.example.org/");

#[derive(Shape)]
#[shape(package = NOTES)]
struct Note {
    #[property(path = "https://example.org/text")]
    text: Option<String>,
}

fn registry() -> Registry {
    Registry::new().with::<Note>()
}

static LOG: Mutex<Vec<(std::thread::ThreadId, String)>> = Mutex::new(Vec::new());

struct Logger;

impl log::Log for Logger {
    fn enabled(&self, _: &log::Metadata) -> bool {
        true
    }
    fn log(&self, record: &log::Record) {
        LOG.lock().unwrap().push((std::thread::current().id(), record.args().to_string()));
    }
    fn flush(&self) {}
}

/// What this thread logged since the last call.
fn logged() -> Vec<String> {
    let here = std::thread::current().id();
    let mut log = LOG.lock().unwrap();
    let (own, others) = std::mem::take(&mut *log).into_iter().partition(|(thread, _)| *thread == here);
    *log = others;
    let own: Vec<(_, String)> = own;
    own.into_iter().map(|(_, text)| text).collect()
}

fn start_log() {
    let _ = log::set_logger(&Logger);
    log::set_max_level(log::LevelFilter::Warn);
}

/// Allows more than the shape it extends.
#[derive(Shape)]
#[shape(package = "@example/notes", extends = Note)]
struct Wider {
    #[property(path = "https://example.org/text", label = "text", max_count = 9)]
    texts: Vec<String>,
}

#[test]
fn a_shape_that_widens_its_parent_is_not_sent() {
    let store = Fake::new(|method, json| panic!("sent {method} {json}"));
    let shapes = Registry::new().with::<(Note, Wider)>();
    let error = block_on(shapes.sync_shape_graphs().run_on(&store)).unwrap_err();
    assert!(error.to_string().contains("Invalid override for Wider.text"), "{error}");
}

#[test]
fn a_package_nobody_registered_is_an_error() {
    let store = Fake::new(|method, json| panic!("sent {method} {json}"));
    let sync = registry().sync_shape_graphs().target(GraphTarget::Package);
    let error = block_on(sync.clone().packages(["@example/note"]).run_on(&store)).unwrap_err();
    assert!(error.to_string().contains("\"@example/note\" is registered"), "{error}");
    let both = sync.packages(["@example/notes"]).drop_unregistered();
    assert!(matches!(block_on(both.run_on(&store)), Err(ExecError::Query(_))));
}

#[test]
fn a_store_cannot_have_other_shapes_deleted() {
    let deleted = Arc::new(Mutex::new(Vec::new()));
    let log = deleted.clone();
    let store = Fake::new(move |method, json| {
        Ok(match method {
            "readQuery" if json.contains("NodeShape") => json!([
                {"id": "https://example.org/precious", "shapeHash": "x"},
                {"id": "https://notes.example.org/shape/notes/Note"},
            ]),
            "readQuery" => json!([]),
            "graphQuery" => json!({"graph": "urn:g", "changed": true}),
            _ => {
                log.lock().unwrap().push(json.to_owned());
                json!({"deleted": [], "count": 0})
            }
        })
    });
    let sync = registry().sync_shape_graphs().target(GraphTarget::Package).packages(["@example/notes"]);
    let done = block_on(sync.run_on(&store)).expect("synced");
    assert_eq!((done.written, done.cleaned), (vec!["@example/notes".to_owned()], 0));
    assert!(deleted.lock().unwrap().is_empty());

    for answer in [json!({}), json!([{"package": "x"}]), json!("no")] {
        let store = Fake::new(move |method, _| {
            assert_eq!(method, "readQuery");
            Ok(answer.clone())
        });
        block_on(sync.run_on(&store)).expect_err("no list of records");
    }
}

#[test]
fn a_text_from_a_file_is_sent_as_it_is() {
    let sent = Arc::new(Mutex::new(String::new()));
    let log = sent.clone();
    let store = Fake::new(move |method, json| {
        if method != "graphQuery" {
            return Ok(json!([]));
        }
        *log.lock().unwrap() = json.to_owned();
        Ok(json!({"graph": "urn:g", "changed": true}))
    });
    let sync = registry().sync_shape_graphs().target(GraphTarget::Package).packages(["@example/notes"]);
    let sync = sync.texts(|package| (package == "@example/notes").then(|| "# from the file\n".to_owned()));
    block_on(sync.run_on(&store)).expect("synced");
    let sent: Value = serde_json::from_str(&sent.lock().unwrap()).expect("JSON");
    assert_eq!(sent["content"]["text"], "# from the file\n");
    assert_eq!(sent["graph"], "https://notes.example.org/pkg/notes/graph/shapes");
}

#[test]
fn names_from_a_store_stay_on_their_line_of_the_log() {
    start_log();
    let store = Fake::new(|method, json| {
        Ok(match method {
            "readQuery" if json.contains("ShapesGraph") => {
                json!([{"id": "urn:a\u{1b}[2J\nERROR", "packageHashes": ["a b"]}])
            }
            "readQuery" => json!([]),
            _ => json!({"graph": "urn:g", "changed": true}),
        })
    });
    let sync = registry().sync_shape_graphs().target(GraphTarget::Package).packages(["@example/notes"]);
    block_on(sync.run_on(&store)).expect("synced");
    let log = logged();
    assert!(log.len() == 1 && log[0].contains("<urn:a [2J ERROR>"), "{log:?}");
}

#[test]
fn a_write_beside_the_transaction_is_reported() {
    start_log();
    let storage = Storage::default();
    storage.set_default_dataset(Fake::new(|method, _| {
        Ok(match method {
            "beginTransaction" => json!("tx-1"),
            "readQuery" => json!([]),
            _ => json!({"id": "urn:a"}),
        })
    }));
    let write = || Note::create(|n| n.text().set("a"));
    block_on(storage.transaction(|tx| {
        let storage = storage.clone();
        async move {
            write().exec_on(&tx).await?;
            Note::query().exec_on(&storage).await?;
            Ok::<_, ExecError>(())
        }
    }))
    .expect("committed");
    assert!(logged().is_empty());

    let beside = storage.clone();
    let done = storage.transaction(|_tx| async move { write().exec_on(&beside).await });
    block_on(done).expect("written");
    let log = logged();
    assert!(log.len() == 1 && log[0].starts_with("A write of Note in a transaction function"), "{log:?}");

    block_on(write().exec_on(&storage)).expect("written");
    assert!(logged().is_empty(), "outside of a transaction");
}

/// The shape says nothing of a datatype, and the field is a `String`.
#[test]
fn a_text_takes_no_number_by_name() {
    let set = |value: fn(&Node<Dynamic, linked_core::One>) -> linked_core::Change| {
        Update::from_shape(Note::shape()).set(|n| value(&n)).for_("urn:a").to_json()
    };
    set(|n| n.property("text").set("5")).expect("a text");
    let error = set(|n| n.property("text").set(5)).expect_err("a number").to_string();
    assert!(error.contains("a string"), "{error}");
}

#[test]
fn a_transaction_begun_in_the_function_of_another_is_warned_of() {
    start_log();
    let there = linked_core::Storage::default();
    let own = there.clone();
    logged();
    block_on(there.transaction(|_| async move {
        let _inner = own.begin();
        Ok::<_, ExecError>(())
    }))
    .expect("nothing done");
    let log = logged();
    assert!(log.len() == 1 && log[0].contains("inside the function of another one"), "{log:?}");
    drop(there.begin());
    assert!(logged().is_empty());
}

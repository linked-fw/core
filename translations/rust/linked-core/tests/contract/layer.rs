//! The cases of the layer `shapes`: one test per feature, as in [`suite`](crate::suite).

use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::future::Future;
use std::pin::pin;
use std::sync::Mutex;
use std::task::{Context, Poll, Waker};

use linked_core::__private::Canonical;
use linked_core::{Dataset, Error, QueryKind, Registry, Request, SendError, ShapeData, ShapeMeta, ShapeSync};
use serde_json::Value;

use crate::{contract, layer_shapes, shapes, suite};

pub struct Feature {
    id: &'static str,
    cases: BTreeMap<String, Value>,
    seen: BTreeSet<String>,
    refused_by_compiler: usize,
    failures: Vec<String>,
}

/// The IRI of a shape or a property; `null` for nothing.
pub trait ToResult {
    fn result(&self) -> Value;
}

impl ToResult for &ShapeMeta {
    fn result(&self) -> Value {
        self.id().into()
    }
}

impl ToResult for &linked_core::PropertyMeta {
    fn result(&self) -> Value {
        self.id().into()
    }
}

impl ToResult for &str {
    fn result(&self) -> Value {
        (*self).into()
    }
}

impl ToResult for bool {
    fn result(&self) -> Value {
        (*self).into()
    }
}

impl<T: ToResult> ToResult for Option<T> {
    fn result(&self) -> Value {
        self.as_ref().map_or(Value::Null, ToResult::result)
    }
}

impl<T: ToResult> ToResult for Vec<T> {
    fn result(&self) -> Value {
        self.iter().map(ToResult::result).collect()
    }
}

impl<T: ToResult> ToResult for &[T] {
    fn result(&self) -> Value {
        self.iter().map(ToResult::result).collect()
    }
}

impl<T: ToResult, const N: usize> ToResult for [T; N] {
    fn result(&self) -> Value {
        self.iter().map(ToResult::result).collect()
    }
}

impl Feature {
    fn read(id: &'static str) -> Self {
        let file = contract::json(&format!("cases/shapes/{id}.json"));
        let cases = file["cases"].as_array().expect("a list of cases").iter().map(|case| {
            let name = case["id"].as_str().and_then(|name| name.strip_prefix(id)).expect("feature/case");
            (name.trim_start_matches('/').to_owned(), case.clone())
        });
        Feature {
            id,
            cases: cases.collect(),
            seen: BTreeSet::new(),
            refused_by_compiler: 0,
            failures: Vec::new(),
        }
    }

    fn fail(&mut self, case: &str, problem: impl std::fmt::Display) {
        self.failures.push(format!("{}/{case}: {problem}", self.id));
    }

    fn take(&mut self, case: &str) -> Value {
        if !self.seen.insert(case.to_owned()) {
            self.fail(case, "written twice");
        }
        self.cases.get(case).cloned().unwrap_or_else(|| panic!("{}/{case}: no such case", self.id))
    }

    /// What a function of the registry gives.
    pub fn result(&mut self, case: &str, own: impl ToResult) {
        let (wanted, own) = (self.take(case), own.result());
        if wanted.get("result") != Some(&own) {
            self.fail(case, format!("\n  contract {}\n  own      {own}", wanted["result"]));
        }
    }

    pub fn turtle(&mut self, case: &str, own: Result<String, Error>) {
        self.maybe_turtle(case, own.map(Some));
    }

    /// Turtle, or nothing when there is nothing to write.
    pub fn maybe_turtle(&mut self, case: &str, own: Result<Option<String>, Error>) {
        let wanted = self.take(case);
        match (wanted.get("turtle"), own) {
            (Some(turtle), Ok(own)) if turtle.as_str() == own.as_deref() => {}
            (Some(turtle), Ok(own)) => {
                let (turtle, own) = (turtle.as_str().unwrap_or("nothing"), own.unwrap_or("nothing".into()));
                self.fail(case, format!("--- contract\n{turtle}\n--- own\n{own}"));
            }
            (Some(_), Err(error)) => self.fail(case, format!("refused: {error}")),
            (None, Ok(own)) => self.fail(case, format!("must be refused, gave {own:?}")),
            (None, Err(_)) => assert!(wanted.get("error").is_some(), "{case} has turtle or an error"),
        }
    }

    pub fn canonical(&mut self, case: &str, iri: &str, data: Canonical) {
        let wanted = self.take(case);
        for (key, own) in [("canonical", data.text(iri)), ("hash", data.hash(iri))] {
            if wanted[key].as_str() != Some(&own) {
                self.fail(case, format!("{key}\n  contract {}\n  own      {own}", wanted[key]));
            }
        }
    }

    pub fn hash(&mut self, case: &str, shape: impl Into<ShapeData>) {
        let shape = shape.into();
        match (shape.canonical(), shape.hash()) {
            (Ok(data), Ok(hash)) => {
                assert_eq!(hash, data.hash(&shape.id));
                self.canonical(case, &shape.id, data);
            }
            (Err(error), _) | (_, Err(error)) => self.fail(case, error),
        }
    }

    /// A sync, played against a store that answers what the contract says.
    pub fn sync(&mut self, case: &str, sync: impl FnOnce(&Registry) -> ShapeSync) {
        let wanted = self.take(case);
        let sync = sync(&registry_of(&wanted));
        let list = |value: &Value| value.as_array().cloned().unwrap_or_default();
        let (mut plan, mut tasks) = (list(&wanted["plan"]), list(&wanted["tasks"]));
        // For one shape the contract has everything in one task, also the read.
        let in_one = self.id == "shape-sync.one"
            || self.id == "shape-sync.data"
            || (tasks.len() == 1 && plan.is_empty());
        let mut refused = wanted.get("error").is_some();
        if in_one {
            let task = &mut tasks[0];
            let exchanges = list(&task["exchanges"]);
            let is_read =
                |exchange: &&Value| exchange["wire"].as_str().is_some_and(|wire| !wire.contains("\"op\":"));
            let reads = exchanges.iter().filter(is_read).count();
            plan = exchanges[..reads].to_vec();
            let writes = exchanges[reads..].to_vec();
            refused = writes.is_empty() && task.get("rejects").is_some();
            if writes.is_empty() {
                tasks.clear();
            } else {
                task["exchanges"] = writes.into();
            }
        }

        let store = Store::new(plan);
        let own = block_on(sync.tasks(&store));
        store.finish().unwrap_or_else(|problem| self.fail(case, format!("plan: {problem}")));
        let own = match own {
            Ok(own) if !refused => own,
            Err(_) if refused => Vec::new(),
            Ok(_) => return self.fail(case, "must be refused"),
            Err(error) => return self.fail(case, error),
        };
        if own.len() != tasks.len() {
            let own: Vec<_> = own.iter().map(|task| task.shape()).collect();
            return self.fail(case, format!("{} tasks, not {}: {own:?}", own.len(), tasks.len()));
        }
        for (own, wanted) in own.iter().zip(&tasks) {
            let store = Store::new(list(&wanted["exchanges"]));
            let ran = block_on(own.run(&store));
            let place = own.shape();
            store.finish().unwrap_or_else(|problem| self.fail(case, format!("{place}: {problem}")));
            if ran.is_err() != wanted.get("rejects").is_some() {
                self.fail(case, format!("{place}: {:?}, but the contract has {}", ran, wanted["rejects"]));
            }
        }
    }

    /// A sync that is refused before anything is read.
    pub fn refused(&mut self, case: &str, sync: impl FnOnce(&Registry) -> ShapeSync) {
        let wanted = self.take(case);
        assert!(wanted.get("error").is_some() && wanted["plan"].as_array().is_none_or(Vec::is_empty));
        let store = Store::new(Vec::new());
        match block_on(sync(&registry_of(&wanted)).tasks(&store)) {
            Err(SendError::Query(_)) => {}
            other => self.fail(case, format!("must be refused, gave {other:?}")),
        }
        store.finish().unwrap_or_else(|problem| self.fail(case, problem));
    }

    /// A case that the compiler refuses too: `tests/refused` shows it, under its id.
    pub fn no_compile(&mut self, case: &str, reason: &'static str) {
        let id = format!("{}/{case}", self.id);
        assert!(self.take(case).get("error").is_some(), "{id} must be expressible");
        if !suite::shown_to_be_refused(&id) {
            self.fail(case, "no example in tests/refused");
        }
        println!("refused by the compiler: {id}: {reason}");
        self.refused_by_compiler += 1;
    }

    fn finish(mut self) {
        let missing: Vec<_> = self.cases.keys().filter(|case| !self.seen.contains(*case)).cloned().collect();
        for case in missing {
            self.fail(&case, "not covered");
        }
        println!(
            "{}: {} cases, {} of them refused by the compiler",
            self.id,
            self.cases.len(),
            self.refused_by_compiler
        );
        assert!(self.failures.is_empty(), "{} failures\n{}", self.failures.len(), self.failures.join("\n"));
    }
}

/// The registry that a case starts from: the built-in shapes and those that it names.
fn registry_of(case: &Value) -> Registry {
    let Some(names) = case.get("registered") else {
        return layer_shapes::registry();
    };
    let known = layer_shapes::every_shape();
    let mut registry = Registry::new();
    for name in names.as_array().expect("names").iter().map(|name| name.as_str().expect("a name")) {
        let named = |shape: &&&'static ShapeMeta| !shape.is_built_in() && shape.name() == name;
        let shape = known.shapes().iter().find(named).unwrap_or_else(|| panic!("no shape {name}"));
        registry.add(shape).expect("an IRI of its own");
    }
    registry
}

/// A store that expects these queries in this order.
struct Store {
    exchanges: Mutex<VecDeque<Value>>,
    problems: Mutex<Vec<String>>,
}

impl Store {
    fn new(exchanges: Vec<Value>) -> Self {
        Store { exchanges: Mutex::new(exchanges.into()), problems: Mutex::default() }
    }

    fn finish(self) -> Result<(), String> {
        let mut problems = self.problems.into_inner().expect("problems");
        let left = self.exchanges.into_inner().expect("exchanges");
        problems.extend(left.iter().map(|exchange| format!("not sent: {}", exchange["wire"])));
        if problems.is_empty() {
            Ok(())
        } else {
            Err(problems.join("\n"))
        }
    }
}

impl Dataset for Store {
    type Error = String;

    async fn send(&self, request: Request) -> Result<String, String> {
        let exchange = self.exchanges.lock().expect("exchanges").pop_front().unwrap_or_default();
        let wire = exchange["wire"].as_str().unwrap_or("nothing");
        let kind = match request.kind {
            QueryKind::Delete => "\"op\":\"delete\"",
            QueryKind::Create => "\"op\":\"create\"",
            _ => "",
        };
        if wire != request.json || !wire.contains(kind) {
            let problem = format!("sent the wrong query\n  contract {wire}\n  own      {}", request.json);
            self.problems.lock().expect("problems").push(problem);
        }
        match exchange["fails"].as_str() {
            Some(problem) => Err(problem.to_owned()),
            None => Ok(exchange["answer"].to_string()),
        }
    }
}

fn block_on<F: Future>(future: F) -> F::Output {
    match pin!(future).poll(&mut Context::from_waker(Waker::noop())) {
        Poll::Ready(output) => output,
        Poll::Pending => panic!("the store answers at once"),
    }
}

pub fn run(id: &'static str, cases: fn(&mut Feature)) {
    shapes::set_up();
    let mut feature = Feature::read(id);
    cases(&mut feature);
    feature.finish();
}

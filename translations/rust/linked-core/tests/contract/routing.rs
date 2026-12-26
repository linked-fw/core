//! The cases of the layer `routing`: which store hears of a query, and what of it.

use std::cell::RefCell;
use std::collections::{BTreeMap, VecDeque};
use std::sync::{Arc, Mutex, MutexGuard, Once};

use linked_core::{
    Dataset, DatasetError, ExecError, QueryFeature, Storage, Target, Transaction, UnresolvedContextError,
};
use linked_core::{DraftGraph, NamedGraph, OntologyGraph, TransactionState, Value};

use crate::shapes::*;
use crate::suite::{queries, shown_to_be_refused, ToJson};
use crate::support::{block_on, Fake, Unanswered};
use crate::{contract, DSL};

thread_local! {
    static WARNINGS: RefCell<usize> = const { RefCell::new(0) };
}

struct Count;

impl log::Log for Count {
    fn enabled(&self, _: &log::Metadata) -> bool {
        true
    }
    fn log(&self, record: &log::Record) {
        if record.level() <= log::Level::Warn {
            WARNINGS.with_borrow_mut(|count| *count += 1);
        }
    }
    fn flush(&self) {}
}

/// Counts the warnings of this thread from now on.
pub fn count_warnings() {
    static SET: Once = Once::new();
    SET.call_once(|| {
        log::set_logger(&Count).expect("the only logger");
        log::set_max_level(log::LevelFilter::Warn);
    });
    WARNINGS.set(0);
}

pub fn warnings() -> usize {
    WARNINGS.take()
}

pub fn query(id: &str) -> Box<dyn ToJson> {
    // This builds the queries of a whole feature, and what is said of the others does not count.
    let before = WARNINGS.with_borrow(|count| *count);
    let query = queries(DSL, id).remove(id).unwrap_or_else(|| panic!("no query {id}"));
    WARNINGS.set(before);
    query
}

/// What the stores still have to receive.
#[derive(Default)]
struct Script {
    sent: Mutex<VecDeque<Value>>,
    problems: Mutex<Vec<String>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().expect("no panic before")
}

impl Script {
    fn answer(&self, store: &str, method: &str, text: &str) -> Result<Value, DatasetError> {
        let Some(wanted) = lock(&self.sent).pop_front() else {
            lock(&self.problems).push(format!("{store} was sent {method} {text}, and nothing was expected"));
            return Err("not expected".into());
        };
        let body = wanted.get("wire").or(wanted.get("txId")).and_then(Value::as_str).unwrap_or_default();
        if (wanted["store"].as_str(), wanted["method"].as_str(), body) != (Some(store), Some(method), text) {
            lock(&self.problems).push(format!("{store} was sent {method} {text}, expected {wanted}"));
        }
        if let Some(context) = wanted["unset"].as_str() {
            return Err(UnresolvedContextError::new(context).into());
        }
        match wanted["fails"].as_str() {
            Some(message) if wanted["outcomeUnknown"] == true => Err(Unanswered(message.to_owned()).into()),
            Some(message) => Err(message.into()),
            None => Ok(wanted.get("answer").cloned().unwrap_or(Value::Null)),
        }
    }
}

struct Run {
    case: Value,
    script: Arc<Script>,
    storage: Storage,
    stores: BTreeMap<String, Arc<dyn Dataset>>,
    transactions: BTreeMap<String, Transaction>,
    /// A function that has a transaction runs.
    in_function: bool,
}

fn text<'a>(step: &'a Value, key: &str) -> &'a str {
    step[key].as_str().unwrap_or_else(|| panic!("no {key} in {step}"))
}

macro_rules! with_shape {
    ($name:expr, |$shape:ident| $body:expr) => {
        with_shape!(@ $name, $shape, $body; Person Employee Pet Dog Metric Topic Article Section Entry Route Part Notice Booking OntologyGraph NamedGraph DraftGraph)
    };
    (@ $name:expr, $shape:ident, $body:expr; $($known:ident)*) => {
        match $name {
            $(stringify!($known) => { type $shape = $known; $body })*
            other => panic!("no shape {other}"),
        }
    };
}

fn state(name: &str) -> TransactionState {
    match name {
        "open" => TransactionState::Open,
        "committed" => TransactionState::Committed,
        "rolledBack" => TransactionState::RolledBack,
        "failed" => TransactionState::Failed,
        "unknown" => TransactionState::Unknown,
        other => panic!("no state {other}"),
    }
}

impl Run {
    fn new(case: Value) -> Self {
        let script = Arc::new(Script::default());
        let mut stores: BTreeMap<String, Arc<dyn Dataset>> = BTreeMap::new();
        for (name, store) in case["stores"].as_object().expect("stores") {
            let (script, own) = (script.clone(), name.clone());
            let mut fake = Fake::new(move |method, text| script.answer(&own, method, text));
            fake.name.clone_from(name);
            let supported = store["supports"].as_array().expect("a list");
            let feature = |name: &Value| {
                let name = name.as_str().expect("a name");
                let known = QueryFeature::ALL.iter().copied().find(|feature| feature.as_str() == name);
                known.unwrap_or_else(|| QueryFeature::Extension(SPAN.name()))
            };
            fake.supports = supported.iter().map(feature).collect();
            fake.graphs = store.get("without").is_none();
            stores.insert(name.clone(), Arc::new(fake));
        }
        Run {
            case,
            script,
            storage: Storage::default(),
            stores,
            transactions: BTreeMap::new(),
            in_function: false,
        }
    }

    fn problem(&self, text: impl Into<String>) {
        lock(&self.script.problems).push(text.into());
    }

    fn name_of(store: &Arc<dyn Dataset>) -> Value {
        store.name().into()
    }

    /// Does a step, and gives what it answers.
    fn act(&mut self, step: &Value) -> Result<Value, ExecError> {
        let store = |key: &str| self.stores[text(step, key)].clone();
        match text(step, "do") {
            "default" if step["store"].is_null() => self.storage.unset_default_dataset(),
            "default" => self.storage.set_default_dataset(store("store")),
            "pin" => {
                for shape in step["shapes"].as_array().expect("shapes") {
                    with_shape!(shape.as_str().expect("a name"), |S| self
                        .storage
                        .set_dataset_for_shapes::<S>(store("store")));
                }
            }
            "unpin" => with_shape!(text(step, "shape"), |S| self.storage.unset_dataset_for_shape::<S>()),
            "storeOf" => {
                let store = with_shape!(text(step, "shape"), |S| self
                    .storage
                    .get_dataset_for_shape_class(<S as linked_core::Shape>::shape()));
                return Ok(store.map_or(Value::Null, |store| Self::name_of(&store)));
            }
            "stores" => return Ok(self.storage.get_datasets().iter().map(Self::name_of).collect()),
            "send" => {
                let target: &dyn Target = match (step.get("in"), step.get("to")) {
                    (Some(tx), _) => &self.transactions[tx.as_str().expect("a name")],
                    (_, Some(store)) => &self.stores[store.as_str().expect("a name")],
                    _ => &self.storage,
                };
                return query(text(step, "query")).send(target);
            }
            "begin" => {
                self.transactions.insert(text(step, "tx").to_owned(), self.storage.begin());
            }
            "commit" => block_on(self.transactions[text(step, "tx")].commit())?,
            "rollback" => block_on(self.transactions[text(step, "tx")].rollback())?,
            "transaction" => {
                let storage = self.storage.clone();
                return block_on(storage.transaction(|tx| async {
                    self.transactions.insert(text(step, "tx").to_owned(), tx);
                    self.in_function = true;
                    self.steps(&step["steps"]);
                    self.in_function = false;
                    self.expect(step);
                    match step.get("throws") {
                        Some(error) => Err(ExecError::Dataset(error.as_str().expect("a text").into())),
                        None => Ok(Value::Null),
                    }
                }));
            }
            other => panic!("no such step: {other}"),
        }
        Ok(Value::Null)
    }

    fn steps(&mut self, steps: &Value) {
        for step in steps.as_array().expect("steps") {
            self.step(step);
        }
    }

    fn step(&mut self, step: &Value) {
        if step["do"] == "nest" {
            // A transaction has no `begin`.
            let id = text(&self.case, "id");
            assert!(shown_to_be_refused(id), "no example of {id} in tests/refused");
            return;
        }
        // A function in a transaction sends its own queries before what ends the transaction.
        let nested = step.get("steps").is_some();
        if !nested {
            self.expect(step);
        }
        let result = self.act(step);
        let left = std::mem::take(&mut *lock(&self.script.sent));
        if !left.is_empty() {
            self.problem(format!("not sent: {left:?} in {step}"));
        }
        match (&result, step.get("error")) {
            (Ok(answer), None) => {
                let wanted = step.get("value").unwrap_or(&Value::Null);
                // A list without a value for its context is an empty list here: its type is a list.
                let sent = step["sent"].as_array().and_then(|sent| sent.first());
                let not_ready = sent.is_some_and(|sent| sent["unset"].is_string())
                    && wanted.is_null()
                    && answer.as_array().is_some_and(Vec::is_empty);
                if !nested && wanted != answer && !not_ready {
                    self.problem(format!("answered {answer}, not {wanted}"));
                }
            }
            (Err(error), Some(wanted)) => {
                // The words of a store reach the caller; those of the library are its own.
                let message = text(wanted, "message");
                let of_store = matches!(error, ExecError::Dataset(_) | ExecError::Unknown(_));
                if error.outcome_unknown() != (wanted["outcomeUnknown"] == true) {
                    self.problem(format!("whether the outcome is unknown: {error:?} in {step}"));
                }
                let unset = error.dataset_error::<UnresolvedContextError>().is_some();
                if unset != (wanted["name"] == "UnresolvedContextError") {
                    self.problem(format!("failed with {error:?}, not {wanted}"));
                }
                let named =
                    message.contains(&error.to_string()) || message.contains("must answer a non-empty");
                if of_store && !named {
                    self.problem(format!("failed with {error}, not {message}"));
                }
            }
            (Err(error), None) => self.problem(format!("failed: {error} in {step}")),
            (Ok(answer), Some(error)) => self.problem(format!("answered {answer}, not the error {error}")),
        }
        let name = ["tx", "in"].into_iter().find_map(|key| step[key].as_str());
        if let (Some(wanted), Some(tx)) = (step["state"].as_str(), name) {
            let own = self.transactions[tx].state();
            if own != state(wanted) {
                self.problem(format!("is {own:?} and not {wanted} after {step}"));
            }
        }
        // The contract lists what every library warns of. This one also warns of a write that a function
        // sends outside of its transaction.
        let outside = self.in_function && step["do"] == "send" && name.is_none() && is_write(step);
        let wanted = step["warnings"].as_array().map_or(0, Vec::len) + usize::from(outside);
        let own = warnings();
        if own != wanted {
            self.problem(format!("{own} warnings and not {wanted} in {step}"));
        }
    }

    fn expect(&self, step: &Value) {
        lock(&self.script.sent).extend(step["sent"].as_array().into_iter().flatten().cloned());
    }
}

/// Whether the store of a step was sent a write.
fn is_write(step: &Value) -> bool {
    let mut sent = step["sent"].as_array().into_iter().flatten();
    sent.any(|sent| matches!(sent["method"].as_str(), Some("createQuery" | "updateQuery" | "deleteQuery")))
}

#[test]
fn queries_go_where_the_contract_says() {
    set_up();
    count_warnings();
    let mut problems = Vec::new();
    let cases = contract::cases("routing");
    for case in &cases {
        let mut run = Run::new(case.clone());
        run.steps(&case["steps"]);
        problems
            .extend(lock(&run.script.problems).iter().map(|problem| format!("{}: {problem}", case["id"])));
    }
    println!("{} cases of routing", cases.len());
    assert!(problems.is_empty(), "{} problems\n{}", problems.len(), problems.join("\n"));
}

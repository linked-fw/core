//! One test per feature of the contract. Each case is a query written by hand, and the JSON it
//! gives is compared with the bytes in the contract. A case without a query fails its feature.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

use linked_core::{Error, ExecError, Extension, FieldSet, Query, QueryKind, Request, Shape, Target};
use serde_json::Value;

use crate::support::{block_on, Fake};
use crate::{contract, results, shapes};

/// Anything of the library that has JSON.
pub trait ToJson {
    fn json(&self) -> Result<String, Error>;
    /// What the library makes of an answer. For a query only.
    fn read(&self, answer: Value) -> Option<Result<Value, ExecError>>;
    /// What is sent.
    fn request(&self) -> Result<Request, Error>;
    /// Sends it, and checks the answer. For a query only.
    fn send(&self, target: &dyn Target) -> Result<Value, ExecError>;
}

impl<T: Query> ToJson for T {
    fn json(&self) -> Result<String, Error> {
        self.to_json()
    }

    fn read(&self, answer: Value) -> Option<Result<Value, ExecError>> {
        // Into Rust values first, which must agree with the check about what fits.
        let store = Fake::new(|_, _| Ok(answer.clone()));
        if let Err(error) = block_on(self.exec_on(&store)) {
            return Some(Err(error));
        }
        Some(self.check_answer(answer.clone()).map_err(ExecError::Answer))
    }

    fn request(&self) -> Result<Request, Error> {
        Query::request(self)
    }

    fn send(&self, target: &dyn Target) -> Result<Value, ExecError> {
        let Ok(request) = Query::request(self) else {
            // Not valid, so it is not sent; the target hears of it.
            return block_on(self.exec_on(target)).map(|_| Value::Null);
        };
        let answer = block_on(target.run(request))?;
        if std::any::type_name::<T::Answer>() == "()" {
            return Ok(Value::Null);
        }
        if self.kind() == QueryKind::Triples {
            // The stores of these cases answer no real triples.
            return Ok(answer);
        }
        self.check_answer(answer).map_err(ExecError::Answer)
    }
}

/// A field set is no query; it encodes by itself.
pub struct Fields(pub FieldSet);

impl ToJson for Fields {
    fn json(&self) -> Result<String, Error> {
        self.0.to_json()
    }

    fn read(&self, _: Value) -> Option<Result<Value, ExecError>> {
        None
    }

    fn request(&self) -> Result<Request, Error> {
        panic!("a field set is no query")
    }

    fn send(&self, _: &dyn Target) -> Result<Value, ExecError> {
        panic!("a field set is no query")
    }
}

/// Nor is an extension: it is refused or it is there.
pub struct Registered(pub Result<Extension, Error>);

impl ToJson for Registered {
    fn json(&self) -> Result<String, Error> {
        self.0.clone().map(|extension| extension.name().to_owned())
    }

    fn read(&self, _: Value) -> Option<Result<Value, ExecError>> {
        None
    }

    fn request(&self) -> Result<Request, Error> {
        panic!("an extension is no query")
    }

    fn send(&self, _: &dyn Target) -> Result<Value, ExecError> {
        panic!("an extension is no query")
    }
}

pub struct Feature {
    id: &'static str,
    /// The cases of the feature: the JSON, or nothing for one that is refused.
    expected: BTreeMap<String, Option<String>>,
    seen: BTreeSet<String>,
    refused_by_compiler: usize,
    impossible: Vec<(String, &'static str)>,
    failures: Vec<String>,
    /// The queries, kept for the cases of other layers that send them.
    kept: Option<BTreeMap<String, Box<dyn ToJson>>>,
}

impl Feature {
    fn read(id: &'static str) -> Self {
        let file = contract::json(&format!("cases/dsl/{id}.json"));
        let cases = file["cases"].as_array().expect("a list of cases");
        let expected = cases.iter().map(|case| {
            let case_id = case["id"].as_str().expect("an id");
            let name =
                case_id.strip_prefix(id).and_then(|rest| rest.strip_prefix('/')).expect("feature/case");
            let wire = case["wire"].as_str().map(str::to_owned);
            assert_ne!(wire.is_some(), case.get("error").is_some(), "{case_id} has JSON or an error");
            (name.to_owned(), wire)
        });
        Feature {
            id,
            expected: expected.collect(),
            seen: BTreeSet::new(),
            refused_by_compiler: 0,
            impossible: Vec::new(),
            failures: Vec::new(),
            kept: None,
        }
    }

    fn expect(&mut self, case: &str) -> Option<Option<String>> {
        if !self.seen.insert(case.to_owned()) {
            self.failures.push(format!("{}/{case}: written twice", self.id));
        }
        let expected = self.expected.get(case).cloned();
        if expected.is_none() {
            self.failures.push(format!("{}/{case}: no such case in the contract", self.id));
        }
        expected
    }

    fn compare(&mut self, case: &str, own: Result<String, Error>) {
        let place = format!("{}/{case}", self.id);
        match (self.expect(case), own) {
            (Some(Some(wire)), Ok(json)) if wire != json => {
                self.failures.push(format!("{place}\n  contract {wire}\n  own      {json}"));
            }
            (Some(Some(wire)), Err(error)) => {
                self.failures.push(format!("{place}\n  contract {wire}\n  refused  {error}"));
            }
            (Some(None), Ok(json)) => self.failures.push(format!("{place}\n  must be refused, gave {json}")),
            _ => {}
        }
    }

    /// The query of a case: it gives the JSON of the contract, or is refused where that is.
    pub fn case(&mut self, case: &str, query: impl ToJson + 'static) {
        if let Some(kept) = &mut self.kept {
            kept.insert(format!("{}/{case}", self.id), Box::new(query));
            return;
        }
        self.compare(case, query.json());
        for wanted in results::of_query(&format!("{}/{case}", self.id)) {
            let Some(answer) = wanted.answer() else { continue };
            let own = query.read(answer);
            self.failures.extend(wanted.problem(own));
        }
    }

    /// A case that the contract leaves to JavaScript, as `untyped`. Here the query is refused.
    pub fn untyped(&mut self, case: &str, query: impl ToJson) {
        let id = format!("{}/{case}", self.id);
        let file = contract::json(&format!("cases/dsl/{}.json", self.id));
        let known = file["cases"].as_array().and_then(|cases| cases.iter().find(|known| known["id"] == *id));
        if known.is_none_or(|known| known["untyped"] != true) || self.expect(case).is_none() {
            self.failures.push(format!("{id}: is not marked as untyped"));
        }
        if let Ok(json) = query.json() {
            self.failures.push(format!("{id}\n  must be refused, gave {json}"));
        }
    }

    /// A shape whose declaration is refused.
    pub fn shape<S: Shape>(&mut self, case: &str) {
        self.compare(case, S::shape().check().map(|()| String::new()));
    }

    /// A case that core refuses because of the order of `condition & quantifier`. Here both orders
    /// work and give the JSON of the quantifier first.
    pub fn either_order(&mut self, case: &str, query: impl ToJson, quantifier_first: impl ToJson) {
        let id = format!("{}/{case}", self.id);
        match self.expect(case) {
            Some(None) => {
                let (json, first) = (query.json(), quantifier_first.json());
                if json.is_err() || json.as_ref().ok() != first.as_ref().ok() {
                    self.failures.push(format!("{id}\n  got  {json:?}\n  want {first:?}"));
                }
            }
            Some(Some(_)) => self.failures.push(format!("{id}: has JSON of its own")),
            None => {}
        }
    }

    /// A case that the contract refuses and the compiler too. `tests/refused` shows it, under
    /// its id.
    pub fn no_compile(&mut self, case: &str, reason: &'static str) {
        if self.kept.is_some() {
            return;
        }
        let id = format!("{}/{case}", self.id);
        match self.expect(case) {
            Some(None) if shown_to_be_refused(&id) => {
                println!("refused by the compiler: {id}: {reason}");
                self.refused_by_compiler += 1;
            }
            Some(None) => self.failures.push(format!("{id}: no example in tests/refused")),
            Some(Some(_)) => self.failures.push(format!("{id}: has JSON, so it must be expressible")),
            None => {}
        }
    }

    /// A case with JSON that cannot be written in Rust.
    pub fn cannot(&mut self, case: &str, reason: &'static str) {
        if self.expect(case).is_some() {
            self.impossible.push((format!("{}/{case}", self.id), reason));
        }
    }

    fn finish(mut self) {
        let missing = self.expected.keys().filter(|case| !self.seen.contains(*case));
        self.failures.extend(missing.map(|case| format!("{}/{case}: not covered", self.id)));
        for (case, reason) in &self.impossible {
            println!("not expressible: {case}: {reason}");
        }
        println!(
            "{}: {} cases, {} of them refused by the compiler, {} not expressible",
            self.id,
            self.expected.len(),
            self.refused_by_compiler,
            self.impossible.len()
        );
        assert!(self.failures.is_empty(), "{} failures\n{}", self.failures.len(), self.failures.join("\n"));
    }
}

/// Whether `tests/refused` has the case, and the compiler an error of its own for it: one that
/// starts between the comment with the id of the case and the next comment.
pub fn shown_to_be_refused(id: &str) -> bool {
    static EXAMPLES: OnceLock<BTreeSet<String>> = OnceLock::new();
    EXAMPLES.get_or_init(refused_examples).contains(id)
}

fn refused_examples() -> BTreeSet<String> {
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/refused");
    let files = std::fs::read_dir(dir).expect("tests/refused").map(|file| file.expect("a file").path());
    let mut examples = BTreeSet::new();
    for path in files.filter(|path| path.extension().is_some_and(|kind| kind == "rs")) {
        let errors = contract::read(&path.with_extension("stderr"));
        let mut lines = errors.lines();
        let mut wrong = Vec::new();
        while lines.any(|line| line.starts_with("error")) {
            let place = lines.find_map(|line| line.trim().strip_prefix("--> "));
            let line = place.and_then(|place| place.rsplit(':').nth(1)?.parse::<usize>().ok());
            wrong.extend(line);
        }
        let mut current = None;
        for (index, line) in contract::read(&path).lines().enumerate() {
            match line.trim().strip_prefix("// ") {
                Some(id) => current = Some(id.to_owned()),
                None if wrong.contains(&(index + 1)) => examples.extend(current.take()),
                None => {}
            }
        }
    }
    examples
}

pub fn run(id: &'static str, cases: fn(&mut Feature)) {
    shapes::set_up();
    let mut feature = Feature::read(id);
    cases(&mut feature);
    feature.finish();
}

/// The queries of these features by the id of their case.
pub fn queries(
    features: &[(&'static str, fn(&mut Feature))],
    wanted: &str,
) -> BTreeMap<String, Box<dyn ToJson>> {
    let (id, cases) = *features
        .iter()
        .find(|(id, _)| wanted.strip_prefix(id).is_some_and(|rest| rest.starts_with('/')))
        .unwrap_or_else(|| panic!("no feature for {wanted}"));
    let mut feature = Feature { kept: Some(BTreeMap::new()), ..Feature::read(id) };
    cases(&mut feature);
    feature.kept.expect("the queries")
}

macro_rules! features {
    ($tests:ident, $covered:ident, $run:path, $kind:ty; $($id:literal => $module:ident::$name:ident;)*) => {
        mod $tests {
            $(
                #[test]
                fn $name() {
                    $run($id, crate::cases::$module::$name);
                }
            )*
        }

        const $covered: &[(&str, $kind)] = &[$(($id, cases::$module::$name)),*];
    };
}
pub(crate) use features;

/// Every feature of the layer that has cases has a test, and the other way around.
pub fn check_features(layer: &str, covered: impl Iterator<Item = &'static str>) {
    let features = contract::json("features.json");
    let features = features["features"].as_array().expect("features");
    let of_layer = |feature: &&Value| feature["layer"] == layer;
    let with_cases: BTreeSet<_> = features
        .iter()
        .filter(of_layer)
        .filter(|feature| feature["cases"].as_array().is_some_and(|cases| !cases.is_empty()))
        .map(|feature| feature["id"].as_str().expect("an id"))
        .collect();
    assert_eq!(covered.collect::<BTreeSet<_>>(), with_cases);
}

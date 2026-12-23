//! One test per feature of the contract. Each case is a query written by hand, and the JSON it
//! gives is compared with the bytes in the contract. A case without a query fails its feature.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

use linked_core::{Error, FieldSet, Query, Shape};
use serde_json::Value;

use crate::{contract, shapes};

/// Anything of the library that has JSON.
pub trait ToJson {
    fn json(&self) -> Result<String, Error>;
}

impl<T: Query> ToJson for T {
    fn json(&self) -> Result<String, Error> {
        self.to_json()
    }
}

/// A field set is no query; it encodes by itself.
pub struct Fields(pub FieldSet);

impl ToJson for Fields {
    fn json(&self) -> Result<String, Error> {
        self.0.to_json()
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
    pub fn case(&mut self, case: &str, query: impl ToJson) {
        self.compare(case, query.json());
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

macro_rules! features {
    ($tests:ident, $covered:ident, $run:path; $($id:literal => $module:ident::$name:ident;)*) => {
        mod $tests {
            $(
                #[test]
                fn $name() {
                    $run($id, crate::cases::$module::$name);
                }
            )*
        }

        const $covered: &[&str] = &[$($id),*];
    };
}
pub(crate) use features;

/// Every feature of the layer that has cases has a test, and the other way around.
pub fn check_features(layer: &str, covered: &[&str]) {
    let features = contract::json("features.json");
    let features = features["features"].as_array().expect("features");
    let of_layer = |feature: &&Value| feature["layer"] == layer;
    let with_cases: BTreeSet<_> = features
        .iter()
        .filter(of_layer)
        .filter(|feature| feature["cases"].as_array().is_some_and(|cases| !cases.is_empty()))
        .map(|feature| feature["id"].as_str().expect("an id"))
        .collect();
    assert_eq!(covered.iter().copied().collect::<BTreeSet<_>>(), with_cases);
}

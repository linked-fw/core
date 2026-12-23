//! One test per feature of the contract. Each case is a query written by hand, and the JSON it
//! gives is compared with the bytes in the contract. A case without a query fails its feature.

use std::collections::{BTreeMap, BTreeSet};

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

    /// A case that does not compile. Those that the contract refuses are in `tests/refused`.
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
        let passed = self.expected.len() - self.impossible.len();
        println!("{}: {passed} cases, {} not expressible", self.id, self.impossible.len());
        assert!(self.failures.is_empty(), "{} failures\n{}", self.failures.len(), self.failures.join("\n"));
    }
}

pub fn run(id: &'static str, cases: fn(&mut Feature)) {
    shapes::set_up();
    let mut feature = Feature::read(id);
    cases(&mut feature);
    feature.finish();
}

macro_rules! features {
    ($($id:literal => $module:ident::$name:ident;)*) => {
        mod features {
            $(
                #[test]
                fn $name() {
                    crate::suite::run($id, crate::cases::$module::$name);
                }
            )*
        }

        const COVERED: &[&str] = &[$($id),*];
    };
}
pub(crate) use features;

/// Every feature of the layer `dsl` that has cases has a test, and the other way around.
pub fn check_features(covered: &[&str]) {
    let features = contract::json("features.json");
    let features = features["features"].as_array().expect("features");
    let of_dsl = |feature: &&Value| feature["layer"] == "dsl";
    let with_cases: BTreeSet<_> = features
        .iter()
        .filter(of_dsl)
        .filter(|feature| feature["cases"].as_array().is_some_and(|cases| !cases.is_empty()))
        .map(|feature| feature["id"].as_str().expect("an id"))
        .collect();
    assert_eq!(covered.iter().copied().collect::<BTreeSet<_>>(), with_cases);
}

//! The cases of the layer `results`: what the library makes of the JSON that a store answers. Each is
//! about the query of a case in `cases/dsl`, and runs where that query is written.

use std::sync::OnceLock;

use linked_core::{Date, DateTime, ExecError};
use serde_json::Value;

use crate::contract;

pub struct Case(Value);

fn cases() -> &'static [Case] {
    static CASES: OnceLock<Vec<Case>> = OnceLock::new();
    CASES.get_or_init(|| contract::cases("results").into_iter().map(Case).collect())
}

pub fn of_query(id: &str) -> impl Iterator<Item = &'static Case> + use<'_> {
    cases().iter().filter(move |case| case.0["query"] == id)
}

impl Case {
    /// The answer, or nothing for one that is refused before it is a value: with a number that no
    /// `f64` holds. `RemoteDataset` says so of the body (`tests/remote.rs`), without the field.
    pub fn answer(&self) -> Option<Value> {
        match serde_json::from_str(self.0["answer"].as_str().expect("the text of an answer")) {
            Ok(answer) => Some(answer),
            Err(error) => {
                let too_large = error.to_string().starts_with("number out of range");
                assert!(too_large && self.0.get("misfit").is_some(), "{}: {error}", self.0["id"]);
                None
            }
        }
    }

    /// What is wrong with what the library read.
    pub fn problem(&self, own: Option<Result<Value, ExecError>>) -> Option<String> {
        let own = own.expect("a query and no field set");
        let problem = match (self.0.get("value"), own) {
            (Some(wanted), Ok(own)) => difference(wanted, &own).err(),
            (Some(_), Err(error)) => Some(format!("refused: {error}")),
            (None, Ok(own)) => Some(format!("must be refused, gave {own}")),
            (None, Err(ExecError::Answer(misfit))) => {
                let named = self.0["misfit"].as_str().expect("a field");
                let fits = misfit.field().rsplit('.').next().is_some_and(|field| field.starts_with(named));
                (!fits).then(|| format!("must name {named}: {misfit}"))
            }
            (None, Err(error)) => Some(format!("another error: {error}")),
        };
        problem.map(|problem| format!("{}: {problem}", self.0["id"]))
    }
}

/// Compares by value: a number, a date and a day are written with their datatype in the contract.
fn difference(wanted: &Value, own: &Value) -> Result<(), String> {
    let differs = || Err(format!("\n  contract {wanted}\n  own      {own}"));
    if let Some(datatype) = wanted.get("@type").and_then(Value::as_str) {
        let wanted = wanted["@value"].as_str().expect("the text of a value");
        let text = own.as_str().unwrap_or_default();
        let same = match datatype {
            "xsd:dateTime" => DateTime::parse(text).ok() == Some(DateTime::parse(wanted).expect("a date")),
            "xsd:date" => Date::parse(text).ok() == Some(Date::parse(wanted).expect("a day")),
            _ => own.as_f64() == Some(wanted.parse().expect("a number")),
        };
        return if same { Ok(()) } else { differs() };
    }
    match (wanted, own) {
        (Value::Object(a), Value::Object(b)) if a.len() == b.len() => {
            a.iter().try_for_each(|(key, value)| match b.get(key) {
                Some(own) => difference(value, own),
                None => differs(),
            })
        }
        (Value::Array(a), Value::Array(b)) if a.len() == b.len() => {
            a.iter().zip(b).try_for_each(|(a, b)| difference(a, b))
        }
        _ if wanted == own => Ok(()),
        _ => differs(),
    }
}

/// Every case is about a query that this library can write.
#[test]
fn every_result_is_read() {
    let known = contract::cases("dsl");
    for Case(case) in cases() {
        let query = known.iter().find(|known| known["id"] == case["query"]).expect("a query");
        assert!(query.get("wire").is_some(), "{} is about a query that is refused", case["id"]);
    }
    println!("{} results", cases().len());
}

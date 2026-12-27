//! Datasets made from the config file of an app.
#![cfg(feature = "remote")]

use linked_core::{load_stores, parse_datasets_config, Error, StoreLoader};
use support::Fake;

#[path = "support/mod.rs"]
mod support;

const REMOTE: &str = "@_linked/server/shapes/quadstores/RemoteDataset";

fn load(entry: &str) -> Result<linked_core::Stores, Error> {
    load_stores(&parse_datasets_config(&format!(r#"{{"datasets": {{"main": {entry}}}}}"#), |_| None)?)
}

#[test]
fn stores_by_their_name() {
    let file = format!(
        r#"{{"datasets": {{
            "main": {{"store": "{REMOTE}", "config": {{"url": "${{URL}}/", "token": "${{TOKEN}}"}}}},
            "mine": {{"store": "my-app/stores/Mine", "config": {{"name": "a store of my own"}}}}
        }}}}"#
    );
    let env = |name: &str| Some(if name == "URL" { "https://data.example.org" } else { "s3cret" }.to_owned());
    let config = parse_datasets_config(&file, env).expect("a valid file");
    let stores = StoreLoader::new()
        .with_store("my-app/stores/Mine", |config| {
            let name = config["name"].as_str().ok_or("no name")?.to_owned();
            Ok(Fake { name, ..Fake::new(|_, _| Err("no answer".into())) })
        })
        .load(&config)
        .expect("stores");

    let names: Vec<_> = stores.iter().map(|(name, store)| (name, store.name())).collect();
    assert_eq!(names[0], ("main", "RemoteDataset https://data.example.org".to_owned()));
    assert_eq!(names[1], ("mine", "a store of my own".to_owned()));
    assert!(!format!("{config:?} {stores:?}").contains("s3cret"));
    let missing = stores.get("other").err().expect("an error").to_string();
    assert_eq!(missing, r#"Invalid datasets config: it has no dataset "other". It has: main, mine."#);
}

#[test]
fn a_store_that_cannot_be_made_names_its_entry() {
    let refused = |entry: &str| load(entry).expect_err("refused").to_string();
    assert_eq!(
        refused(r#"{"store": "evil/Store"}"#),
        format!(
            "Dataset \"main\" of the datasets config (evil/Store): no store is known by that name. \
             Known: {REMOTE}. Add others in code, with StoreLoader::with_store()."
        )
    );
    let remote = |config: &str| refused(&format!(r#"{{"store": "{REMOTE}", "config": {config}}}"#));
    assert!(remote(r#"{"url": 3}"#).ends_with("RemoteDataset): \"url\" must be a text"));
    assert!(remote(r#"{"forwardUserToken": "no"}"#).ends_with("\"forwardUserToken\" must be true or false"));
}

#[test]
fn a_file_that_is_no_json() {
    let error = parse_datasets_config("{\"token\": \"s3cret\"", |_| None).expect_err("refused").to_string();
    assert!(error.starts_with("Invalid datasets config: it is not JSON: ") && !error.contains("s3cret"));
    let deep = "[".repeat(100_000);
    assert!(parse_datasets_config(&deep, |_| None).is_err());
}

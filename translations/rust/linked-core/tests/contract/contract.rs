//! Where the contract is and which version of it this library writes.

use std::path::{Path, PathBuf};

use serde_json::Value;

/// The directory of the contract: `LINKED_CONTRACT_DIR`, or the copy beside this workspace.
pub fn dir() -> PathBuf {
    match std::env::var_os("LINKED_CONTRACT_DIR") {
        Some(dir) => dir.into(),
        None => Path::new(env!("CARGO_MANIFEST_DIR")).join("../../contract"),
    }
}

/// The directory of this workspace, for the files that are checked against the contract.
pub fn workspace() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("..")
}

pub fn read(path: &Path) -> String {
    std::fs::read_to_string(path).unwrap_or_else(|error| panic!("{}: {error}", path.display()))
}

pub fn json(name: &str) -> Value {
    parse(&dir().join(name))
}

pub fn parse(path: &Path) -> Value {
    serde_json::from_str(&read(path)).unwrap_or_else(|error| panic!("{}: {error}", path.display()))
}

/// The cases of a layer, from all its files; none for a layer that this version does not have.
pub fn cases(layer: &str) -> Vec<Value> {
    let Ok(files) = std::fs::read_dir(dir().join("cases").join(layer)) else { return Vec::new() };
    let mut paths: Vec<_> = files.map(|file| file.expect("a file").path()).collect();
    paths.sort();
    let cases = |path: &PathBuf| parse(path)["cases"].as_array().expect("a list of cases").clone();
    paths.iter().flat_map(cases).collect()
}

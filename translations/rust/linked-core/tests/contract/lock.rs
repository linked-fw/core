//! The contract is the one this library was written for.

use std::path::{Path, PathBuf};

use linked_core::WIRE_VERSION;
use sha2::{Digest, Sha256};

use crate::contract;

#[test]
fn the_contract_is_the_locked_one() {
    let lock = contract::parse(&contract::workspace().join("contract.lock.json"));
    let version = contract::json("version.json");
    assert_eq!(version["wireVersion"], WIRE_VERSION);
    let digest = digest(&contract::dir());
    assert_eq!(version["digest"], *digest, "version.json does not name the files beside it");
    assert_eq!(
        (&lock["contractVersion"], &lock["digest"]),
        (&version["contractVersion"], &version["digest"]),
        "the contract changed: review what is new, implement it, then update contract.lock.json",
    );
}

/// As the README of the contract describes it.
fn digest(root: &Path) -> String {
    let mut files = Vec::new();
    collect(root, "", &mut files);
    files.sort_by(|a, b| a.0.as_bytes().cmp(b.0.as_bytes()));
    let mut whole = Sha256::new();
    for (name, path) in files {
        let content = std::fs::read(&path).unwrap_or_else(|error| panic!("{}: {error}", path.display()));
        whole.update(format!("{name}\n{:x}\n", Sha256::digest(content)));
    }
    format!("{:x}", whole.finalize())
}

fn collect(dir: &Path, prefix: &str, files: &mut Vec<(String, PathBuf)>) {
    for entry in std::fs::read_dir(dir).unwrap_or_else(|error| panic!("{}: {error}", dir.display())) {
        let entry = entry.expect("a directory entry");
        let name = entry.file_name().into_string().expect("a name in UTF-8");
        if name.starts_with('.') {
            continue;
        }
        let path = entry.path();
        let relative = format!("{prefix}{name}");
        if path.is_dir() {
            collect(&path, &format!("{relative}/"), files);
        } else if relative != "version.json" && !name.ends_with(".md") {
            files.push((relative, path));
        }
    }
}

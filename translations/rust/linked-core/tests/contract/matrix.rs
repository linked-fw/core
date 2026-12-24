//! FEATURES.md has the features of the contract, in its order, and says of each what the suite does.

use std::collections::BTreeSet;

use crate::contract;

#[test]
fn features_md_lists_the_features_of_the_contract() {
    let text = contract::read(&contract::workspace().join("FEATURES.md"));
    let features = contract::json("features.json");
    let features = features["features"].as_array().expect("features");
    let layers: BTreeSet<_> = features.iter().filter_map(|feature| feature["layer"].as_str()).collect();
    assert!(layers.contains("dsl") && layers.contains("shapes"));
    for layer in layers {
        let title = format!("Layer `{layer}`");
        let section = text
            .split("\n## ")
            .find(|section| section.starts_with(&title))
            .unwrap_or_else(|| panic!("no section on {layer}"));
        let rows: Vec<Vec<&str>> = section
            .lines()
            .filter(|line| line.starts_with("| `"))
            .map(|line| line.trim_matches('|').split(" | ").map(str::trim).collect())
            .collect();

        let of_layer: Vec<_> = features.iter().filter(|feature| feature["layer"] == layer).collect();
        let ids: Vec<_> = rows.iter().map(|row| row[0].trim_matches('`')).collect();
        let known: Vec<_> = of_layer.iter().map(|feature| feature["id"].as_str().expect("an id")).collect();
        assert_eq!(ids, known);

        for (row, feature) in rows.iter().zip(of_layer) {
            let (status, tests) = (row[1], row[row.len() - 1]);
            let cases = feature["cases"].as_array().expect("cases").len();
            // What only the syncs of ontologies need.
            let waits =
                layer == "turtle" || row[0].contains("ontology-sync.") || row[0].contains("ontologies`");
            match status {
                "later" if waits && layer != "ontologies" => {
                    println!("not there yet: {}, {cases} cases", row[0])
                }
                _ => assert!(status.starts_with("done"), "{}: {status}", row[0]),
            }
            if cases > 0 {
                assert!(tests.ends_with(&format!(", {cases}")), "{} has {cases} cases, not: {tests}", row[0]);
            }
        }
    }
}

//! FEATURES.md has the features of the contract, in its order, and says of each what the suite does.

use crate::contract;

#[test]
fn features_md_lists_the_features_of_the_contract() {
    let text = contract::read(&contract::workspace().join("FEATURES.md"));
    let features = contract::json("features.json");
    let features = features["features"].as_array().expect("features");
    for layer in ["dsl", "shapes"] {
        let title = format!("Layer `{layer}`");
        let section = text.split("\n## ").find(|section| section.starts_with(&title)).expect("the layer");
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
            assert!(status.starts_with("done"), "{}: {status}", row[0]);
            if cases > 0 {
                assert!(tests.ends_with(&format!(", {cases}")), "{} has {cases} cases, not: {tests}", row[0]);
            }
        }
    }
}

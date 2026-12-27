//! The cases of the layer `config`: the file that names the datasets, and where ontologies and
//! shapes go.

use linked_core::{parse_datasets_config, Error, ErrorKind, GraphTarget, GraphTargets};
use serde_json::{json, Value};

use crate::contract;

fn as_json(target: &GraphTarget) -> Value {
    match target {
        GraphTarget::Package => json!("package"),
        GraphTarget::Default => json!("default"),
        GraphTarget::Shared(graph) => json!(graph),
    }
}

fn read(case: &Value) -> Result<Value, Error> {
    let env = |name: &str| case["env"][name].as_str().map(str::to_owned);
    if let Some(file) = case.get("file") {
        return parse_datasets_config(&file.to_string(), env).map(|config| json!(config.as_json()));
    }
    let targets = GraphTargets::from_env(env)?;
    Ok(json!({
        "ontologyGraph": as_json(&targets.ontology_graph),
        "shapeGraph": as_json(&targets.shape_graph),
    }))
}

#[test]
fn config_files_are_read_as_the_contract_says() {
    let cases = contract::cases("config");
    println!("{} cases of config files", cases.len());
    for case in cases.iter().filter(|case| case["untyped"] != true) {
        let id = case["id"].as_str().expect("an id");
        match (read(case), case.get("result")) {
            // Core lets it through by oversight, and a store wants an object.
            (Err(error), Some(_)) if id == "config.refused/config-null" => {
                assert!(error.to_string().contains("alias \"main\" \"config\" must be an object"), "{error}");
            }
            (Ok(own), Some(wanted)) => {
                let mut wanted = wanted.clone();
                if case.get("file").is_none() {
                    // The library says what core leaves out.
                    for key in ["ontologyGraph", "shapeGraph"] {
                        wanted[key] = wanted.get(key).cloned().unwrap_or(json!("package"));
                    }
                }
                assert_eq!(own, wanted, "{id}");
            }
            (Err(error), None) => {
                assert_eq!(error.kind(), ErrorKind::Config, "{id}");
                assert_eq!(error.to_string(), case["error"]["message"], "{id}");
            }
            (own, _) => panic!("{id}: {own:?}, not {case}"),
        }
    }
}

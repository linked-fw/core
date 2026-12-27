//! The file that names the datasets of an app.

use std::collections::BTreeMap;
use std::fmt;
use std::sync::Arc;

use serde_json::{Map, Value};

use crate::dataset::{Dataset, DatasetError};
use crate::error::{Error, ErrorKind, Result};
use crate::iri::is_absolute;
use crate::ontologies::graphs;

fn invalid(problem: impl fmt::Display) -> Error {
    Error::new(ErrorKind::Config, format!("Invalid datasets config: {problem}"))
}

/// Reads the file that names the datasets of an app, `linked.backend.datasets.json`. One file serves
/// an app whatever language its parts are written in.
///
/// ```
/// # fn main() -> Result<(), linked_core::Error> {
/// let file = r#"{
///     "_note": "a key that starts with _ is a comment",
///     "datasets": {
///         "main": {
///             "store": "@_linked/server/shapes/quadstores/RemoteDataset",
///             "config": {"url": "${DATA_URL:-http://localhost:4000}", "token": "${DATA_TOKEN:-}"}
///         }
///     }
/// }"#;
/// let config = linked_core::parse_datasets_config(file, |name| std::env::var(name).ok())?;
/// # let config = linked_core::parse_datasets_config(file, |_| None)?;
/// # #[cfg(feature = "remote")] {
/// let stores = linked_core::load_stores(&config)?;
///
/// let storage = linked_core::Storage::default();
/// storage.set_default_dataset(stores.get("main")?);
/// # }
/// # Ok(())
/// # }
/// ```
///
/// In every text, `${NAME}` is a variable of the environment and `${NAME:-default}` one that may be
/// missing or empty. The value of a variable is not read again. A variable that is missing or empty
/// and has no default is an error, and so is a file of another form.
///
/// Which shape goes to which dataset is not in the file: the app says it, with
/// [`set_dataset_for_shapes`](crate::LinkedStorage::set_dataset_for_shapes).
pub fn parse_datasets_config(file: &str, env: impl Fn(&str) -> Option<String>) -> Result<DatasetsConfig> {
    let file = serde_json::from_str(file).map_err(|error| invalid(format!("it is not JSON: {error}")))?;
    let Value::Object(file) = file else {
        return Err(invalid("expected a top-level JSON object"));
    };
    let mut config = read_object(file, &env)?;
    let Some(Value::Object(datasets)) = config.get_mut("datasets") else {
        return Err(invalid("missing or malformed \"datasets\" section"));
    };
    for (name, entry) in datasets {
        let wrong = |problem: &str| Err(invalid(format!("alias \"{name}\" {problem}")));
        let Value::Object(entry) = entry else {
            return wrong("must be an object");
        };
        if !entry.get("store").and_then(Value::as_str).is_some_and(|store| !store.is_empty()) {
            return wrong("is missing a string \"store\" (npm import path)");
        }
        if !entry.entry("config").or_insert_with(|| Value::Object(Map::new())).is_object() {
            return wrong("\"config\" must be an object if present");
        }
    }
    Ok(DatasetsConfig(config))
}

fn read_object(
    object: Map<String, Value>,
    env: &dyn Fn(&str) -> Option<String>,
) -> Result<Map<String, Value>> {
    let entries = object.into_iter().filter(|(key, _)| !key.starts_with('_'));
    entries.map(|(key, value)| Ok((key, read_value(value, env)?))).collect()
}

fn read_value(value: Value, env: &dyn Fn(&str) -> Option<String>) -> Result<Value> {
    Ok(match value {
        Value::String(text) => Value::String(read_text(&text, env)?),
        Value::Array(items) => {
            Value::Array(items.into_iter().map(|item| read_value(item, env)).collect::<Result<_>>()?)
        }
        Value::Object(object) => Value::Object(read_object(object, env)?),
        other => other,
    })
}

fn read_text(text: &str, env: &dyn Fn(&str) -> Option<String>) -> Result<String> {
    let mut out = String::new();
    let mut rest = text;
    while let Some(start) = rest.find("${") {
        let (before, variable) = rest.split_at(start);
        out += before;
        let Some((name, default, after)) = variable_of(&variable[2..]) else {
            out += "${";
            rest = &variable[2..];
            continue;
        };
        out += &match (env(name).filter(|value| !value.is_empty()), default) {
            (Some(value), _) => value,
            (None, Some(default)) => default.to_owned(),
            (None, None) => {
                let problem = format!(
                    "Required env var \"{name}\" is not set and has no default (referenced in datasets config)"
                );
                return Err(Error::new(ErrorKind::Config, problem));
            }
        };
        rest = after;
    }
    Ok(out + rest)
}

/// `NAME}` or `NAME:-default}`: the name, the default, and what comes after.
fn variable_of(text: &str) -> Option<(&str, Option<&str>, &str)> {
    let end = text.find(|c: char| !(c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_'))?;
    let (name, rest) = text.split_at(end);
    if name.is_empty() {
        return None;
    }
    if let Some(after) = rest.strip_prefix('}') {
        return Some((name, None, after));
    }
    let (default, after) = rest.strip_prefix(":-")?.split_once('}')?;
    Some((name, Some(default), after))
}

/// What [`parse_datasets_config`] read. Its debug output shows the names of the datasets alone, as
/// their settings hold secrets.
#[derive(Clone, PartialEq)]
pub struct DatasetsConfig(Map<String, Value>);

impl DatasetsConfig {
    /// The whole file, without its comments and with its variables filled in.
    pub fn as_json(&self) -> &Map<String, Value> {
        &self.0
    }

    fn entries(&self) -> impl Iterator<Item = (&String, &Value)> {
        self.0["datasets"].as_object().into_iter().flatten()
    }
}

impl fmt::Debug for DatasetsConfig {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("DatasetsConfig ")?;
        f.debug_list().entries(self.entries().map(|(name, _)| name)).finish()
    }
}

/// Makes the datasets that a config names. For stores of your own, see [`StoreLoader`].
pub fn load_stores(config: &DatasetsConfig) -> Result<Stores> {
    StoreLoader::new().load(config)
}

type MakeStore = dyn Fn(&Value) -> Result<Arc<dyn Dataset>, DatasetError> + Send + Sync;

/// Makes datasets from a config, also those of kinds the app has itself.
///
/// The file names a kind of store, and the app says in code what a name stands for. So whoever can
/// write the file cannot choose which code runs. `RemoteDataset` is known under the name it has in
/// core, `@_linked/server/shapes/quadstores/RemoteDataset`.
///
/// ```
/// # use linked_core::{Answer, Dataset, DatasetError, Request, StoreLoader};
/// struct Archive { path: String }
/// # impl Dataset for Archive {
/// #     fn name(&self) -> String { format!("Archive {}", self.path) }
/// #     fn read_query<'a>(&'a self, _: &'a Request) -> Answer<'a> { unimplemented!() }
/// #     fn create_query<'a>(&'a self, _: &'a Request) -> Answer<'a> { unimplemented!() }
/// #     fn update_query<'a>(&'a self, _: &'a Request) -> Answer<'a> { unimplemented!() }
/// #     fn delete_query<'a>(&'a self, _: &'a Request) -> Answer<'a> { unimplemented!() }
/// # }
///
/// # fn main() -> Result<(), linked_core::Error> {
/// # let file = r#"{"datasets": {"old": {"store": "my-app/stores/Archive", "config": {"path": "/srv"}}}}"#;
/// let config = linked_core::parse_datasets_config(file, |name| std::env::var(name).ok())?;
/// let stores = StoreLoader::new()
///     .with_store("my-app/stores/Archive", |config| {
///         let path = config["path"].as_str().ok_or("it needs a path")?;
///         Ok(Archive { path: path.to_owned() })
///     })
///     .load(&config)?;
/// # assert_eq!(stores.get("old")?.name(), "Archive /srv");
/// # Ok(())
/// # }
/// ```
pub struct StoreLoader(BTreeMap<String, Box<MakeStore>>);

impl Default for StoreLoader {
    fn default() -> Self {
        let loader = StoreLoader(BTreeMap::new());
        #[cfg(feature = "remote")]
        let loader = loader.with_store(crate::RemoteDataset::STORE, crate::RemoteDataset::from_config);
        loader
    }
}

impl StoreLoader {
    /// Knows `RemoteDataset`.
    pub fn new() -> Self {
        Self::default()
    }

    /// What a `store` of the file stands for: a function that makes the dataset from its `config`,
    /// which is always an object. The last one for a name counts.
    pub fn with_store<D: Dataset + 'static>(
        mut self,
        store: impl Into<String>,
        make: impl Fn(&Value) -> Result<D, DatasetError> + Send + Sync + 'static,
    ) -> Self {
        self.0.insert(store.into(), Box::new(move |config| Ok(Arc::new(make(config)?))));
        self
    }

    /// Makes every dataset of the config, or none when one of them fails.
    pub fn load(&self, config: &DatasetsConfig) -> Result<Stores> {
        let mut stores = BTreeMap::new();
        for (name, entry) in config.entries() {
            let store = entry["store"].as_str().unwrap_or_default();
            let failed = |problem: String| {
                let problem = format!("Dataset \"{name}\" of the datasets config ({store}): {problem}");
                Err(Error::new(ErrorKind::Config, problem))
            };
            let Some(make) = self.0.get(store) else {
                let known: Vec<_> = self.0.keys().map(String::as_str).collect();
                return failed(format!(
                    "no store is known by that name. Known: {}. Add others in code, with StoreLoader::with_store().",
                    if known.is_empty() { "none".to_owned() } else { known.join(", ") }
                ));
            };
            if entry.get("graphs").is_some() {
                log::warn!(
                    "Dataset \"{name}\" of the datasets config has \"graphs\", which nothing reads: \
                     say in code which shapes it is for, with LinkedStorage::set_dataset_for_shapes()."
                );
            }
            for key in ["ontologyGraph", "shapeGraph"] {
                if entry["config"].get(key).is_some() {
                    log::warn!(
                        "Dataset \"{name}\" of the datasets config sets \"{key}\", which no store reads: \
                         it is one setting of the program, from {ONTOLOGY_GRAPH} and {SHAPE_GRAPH}."
                    );
                }
            }
            match make(&entry["config"]) {
                Ok(dataset) => stores.insert(name.clone(), dataset),
                Err(error) => return failed(error.to_string()),
            };
        }
        Ok(Stores(stores))
    }
}

impl fmt::Debug for StoreLoader {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("StoreLoader ")?;
        f.debug_list().entries(self.0.keys()).finish()
    }
}

/// The datasets of a config by their names in it.
#[derive(Clone)]
pub struct Stores(BTreeMap<String, Arc<dyn Dataset>>);

impl Stores {
    /// The dataset of this name. An unknown name is an error that says which there are.
    pub fn get(&self, name: &str) -> Result<Arc<dyn Dataset>> {
        self.0.get(name).cloned().ok_or_else(|| {
            let known: Vec<_> = self.0.keys().map(String::as_str).collect();
            let known = known.join(", ");
            invalid(format!("it has no dataset \"{name}\". It has: {known}."))
        })
    }

    /// Every dataset with its name.
    pub fn iter(&self) -> impl Iterator<Item = (&str, &Arc<dyn Dataset>)> {
        self.0.iter().map(|(name, dataset)| (name.as_str(), dataset))
    }
}

impl fmt::Debug for Stores {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_map().entries(self.iter().map(|(name, dataset)| (name, dataset.name()))).finish()
    }
}

const ONTOLOGY_GRAPH: &str = "LINKED_ONTOLOGY_GRAPH";
const SHAPE_GRAPH: &str = "LINKED_SHAPE_GRAPH";

/// Where the ontologies, or the shapes, of the packages of a program are kept in the store.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum GraphTarget {
    /// Each package has a graph of its own.
    #[default]
    Package,
    /// The default graph.
    Default,
    /// One graph for all, by its IRI.
    Shared(String),
}

/// The two settings of a program for what is not the data of a shape.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
#[non_exhaustive]
pub struct GraphTargets {
    /// Where ontologies are.
    pub ontology_graph: GraphTarget,
    /// Where shapes are.
    pub shape_graph: GraphTarget,
}

impl GraphTargets {
    /// Reads `LINKED_ONTOLOGY_GRAPH` and `LINKED_SHAPE_GRAPH`: `package`, `default`, or the IRI of
    /// one shared graph. A variable that is not set or empty is `package`.
    ///
    /// ```
    /// # use linked_core::GraphTargets;
    /// let targets = GraphTargets::from_env(|name| std::env::var(name).ok())?;
    /// # Ok::<_, linked_core::Error>(())
    /// ```
    pub fn from_env(env: impl Fn(&str) -> Option<String>) -> Result<Self> {
        let read = |setting, variable| graph_target(setting, variable, env(variable).unwrap_or_default());
        let targets = GraphTargets {
            ontology_graph: read("ontologyGraph", ONTOLOGY_GRAPH)?,
            shape_graph: read("shapeGraph", SHAPE_GRAPH)?,
        };
        match &targets.ontology_graph {
            GraphTarget::Shared(graph) if targets.ontology_graph == targets.shape_graph => {
                let problem = format!(
                    "ontologyGraph and shapeGraph both name <{graph}>: the ontology data and the shapes each \
                     need a graph of their own (each is rebuilt whole)."
                );
                Err(Error::new(ErrorKind::Config, problem))
            }
            _ => Ok(targets),
        }
    }
}

fn graph_target(setting: &str, variable: &str, value: String) -> Result<GraphTarget> {
    let portable =
        [graphs::default, graphs::union, graphs::allOntologies, graphs::allShapes, graphs::registry];
    let problem = match value.as_str() {
        "" | "package" => return Ok(GraphTarget::Package),
        "default" => return Ok(GraphTarget::Default),
        other if !is_absolute(other) => format!(
            "{} (from env {variable}): expected 'package' (one graph per package, the default), 'default' (the default graph) \
             or the absolute IRI of one shared graph.",
            Value::from(other)
        ),
        other if portable.iter().any(|name| *name == other) || other.starts_with("urn:x-arq:") => format!(
            "<{other}> (from env {variable}): that name stands for graphs the store resolves itself and \
             cannot be written; name a graph of its own."
        ),
        other if is_of_package(other) => format!(
            "<{other}> (from env {variable}): that is the name of a package's own graph in the 'package' \
             mode; name a shared graph of its own."
        ),
        _ => return Ok(GraphTarget::Shared(value)),
    };
    Err(Error::new(ErrorKind::Config, format!("Invalid {setting} {problem}")))
}

/// `…/pkg/<slug>/graph/ontology` or `…/shapes`.
pub(crate) fn is_of_package(graph: &str) -> bool {
    let mut parts = graph.rsplit('/');
    matches!(parts.next(), Some("ontology" | "shapes"))
        && parts.next() == Some("graph")
        && parts.next().is_some_and(|slug| !slug.is_empty())
        && parts.next() == Some("pkg")
        && parts.next().is_some()
}

//! The cases of the layer `catalogs`: shapes that are read at run time, beside the registered ones.
//!
//! The contract speaks of a catalog that is active. Here a catalog is a value, and what a step does
//! starts from it, so there is none that could be the wrong one. JSON is not read back by this
//! library: a step that does is one that makes the same query.

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

use linked_core::shapes::NodeShape;
use linked_core::{
    iri, registry, Change, Create, Delete, Dynamic, Error, Node, NodeData, One, Query, Registry, Select,
    ShapeCatalog, ShapeData, ShapeMeta, Storage, Update, Value,
};
use serde_json::json;

use crate::contract;
use crate::shapes::{Person, Topic};
use crate::support::{block_on, Fake};

type Answered = Select<Dynamic, Value>;

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap_or_else(|| panic!("no {key} in {value}"))
}

fn texts(value: &Value) -> Vec<String> {
    value.as_array().into_iter().flatten().map(|text| text.as_str().expect("a text").to_owned()).collect()
}

struct Run {
    catalogs: BTreeMap<String, ShapeCatalog>,
    selects: Vec<Option<Answered>>,
    storage: Storage,
    /// The store that was called last.
    called: Arc<Mutex<Option<String>>>,
}

impl Run {
    fn new(case: &Value) -> Self {
        let catalogs = case["catalogs"].as_object().expect("catalogs").iter();
        let catalogs = catalogs.map(|(name, shapes)| {
            (name.clone(), ShapeCatalog::from_json(name, &shapes.to_string()).expect("a catalog"))
        });
        let (storage, called) = (Storage::default(), Arc::<Mutex<Option<String>>>::default());
        let store = |name: &str| {
            let (called, name) = (called.clone(), name.to_owned());
            Fake::new(move |_, _| {
                *called.lock().expect("no panic before") = Some(name.clone());
                Ok(Value::Null)
            })
        };
        storage.set_default_dataset(store("default"));
        for (shape, name) in case["pinned"].as_object().into_iter().flatten() {
            let store = store(name.as_str().expect("a name"));
            match shape.rsplit('/').next().expect("a name") {
                "NodeShape" => storage.set_dataset_for_shapes::<NodeShape>(store),
                "Person" => storage.set_dataset_for_shapes::<Person>(store),
                "Topic" => storage.set_dataset_for_shapes::<Topic>(store),
                other => panic!("no shape {other}"),
            }
        }
        Run { catalogs: catalogs.collect(), selects: Vec::new(), storage, called }
    }

    /// The shape of a step, in the catalog it names or in the registry.
    fn shape(&self, scope: &Value, iri: &str) -> Result<&'static ShapeMeta, Error> {
        match scope.as_str() {
            Some(name) => self.catalogs[name].shape(iri),
            None => registry::shape(iri).ok_or_else(|| {
                Select::from_shape(iri).to_json().expect_err("from_shape finds what the registry has")
            }),
        }
    }

    fn data(shape: &'static ShapeMeta, node: &Node<Dynamic, One>, data: &Value) -> Vec<Change> {
        let new = |label: &str, value: &Value| {
            let nested = shape.property(label).and_then(|property| property.value_shape()).expect("a shape");
            NodeData::from_shape(nested, |n| Self::data(nested, &n, value))
        };
        let change = |(label, value): (&String, &Value)| {
            let property = node.property(label);
            match value {
                Value::String(text) => property.set(text.as_str()),
                Value::Bool(value) => property.set(*value),
                Value::Number(number) => property.set(number.as_f64().expect("a number")),
                Value::Array(nodes) => property.set((new(label, &nodes[0]), iri(text(&nodes[1], "id")))),
                node => property.set(iri(text(node, "id"))),
            }
        };
        data.as_object().expect("data").iter().map(change).collect()
    }

    /// The JSON of the query of a step.
    fn wire(&mut self, scope: &Value, step: &Value) -> Result<String, Error> {
        let send = step["send"] == true;
        let done = |query: &dyn Fn() -> Result<String, Error>, sent: &dyn Fn()| {
            let json = query()?;
            if send {
                sent();
            }
            Ok(json)
        };
        if step["do"] == "limit" {
            let from = step["from"].as_u64().expect("an index") as usize;
            let query = self.selects[from].clone().expect("a select");
            let query = query.limit(step["limit"].as_u64().expect("a number"));
            *self.selects.last_mut().expect("a step") = Some(query.clone());
            return query.to_json();
        }
        let shape = self.shape(scope, text(step, "shape"));
        let condition = |node: &Node<Dynamic, One>| {
            node.value(text(&step["where"], "path")).equals(text(&step["where"], "equals"))
        };
        match text(step, "do") {
            "select" => {
                let mut query = Select::from_shape(shape?).select_fields(texts(&step["fields"]));
                if step.get("where").is_some() {
                    query = query.where_(|node| condition(&node));
                }
                *self.selects.last_mut().expect("a step") = Some(query.clone());
                done(&|| query.to_json(), &|| drop(block_on(query.exec_on(&self.storage))))
            }
            "count" => Select::from_shape(shape?).where_(|node| condition(&node)).count().to_json(),
            "create" => {
                let shape = shape?;
                let query = Create::from_shape(shape).set(|node| Self::data(shape, &node, &step["data"]));
                done(&|| query.to_json(), &|| drop(block_on(query.exec_on(&self.storage))))
            }
            "update" => {
                let shape = shape?;
                let query = Update::from_shape(shape).set(|node| Self::data(shape, &node, &step["data"]));
                query.for_(text(step, "for")).to_json()
            }
            "delete" => Delete::from_shape(shape?, texts(&step["ids"])).to_json(),
            other => panic!("no step {other}"),
        }
    }

    fn step(&mut self, step: &Value) -> Result<(), String> {
        let scope = &step["in"];
        let differs = |own: Value| {
            if own == step["value"] {
                Ok(())
            } else {
                Err(format!("{own}, not {}", step["value"]))
            }
        };
        self.selects.push(None);
        match text(step, "do") {
            "nest" => {
                let nested = step["steps"].as_array().expect("steps");
                nested.iter().try_for_each(|step| self.step(step))
            }
            "active" => differs(scope.as_str().map_or(Value::Null, |name| json!(self.catalogs[name].name()))),
            "shapes" => {
                let shapes = self.catalogs[scope.as_str().expect("a catalog")].shapes();
                differs(shapes.iter().map(|shape| shape.id()).collect())
            }
            "shape" => {
                let shape = match scope.as_str() {
                    Some(name) => self.catalogs[name].shape(text(step, "shape")).ok(),
                    None => registry::shape(text(step, "shape")),
                };
                let properties = shape.map_or(Value::Null, |shape| {
                    let properties = shape.all_properties().into_iter();
                    properties.map(|property| (property.label(), property.id())).collect()
                });
                differs(properties)
            }
            "register" => {
                let new = ShapeData::new(text(step, "shape"));
                let catalog = ShapeCatalog::new("new", [new]).expect("a catalog");
                let shape = catalog.shape(text(step, "shape")).expect("a shape");
                match Registry::new().add(shape) {
                    Err(error) if error.to_string().contains("of the ShapeCatalog(\"new\")") => Ok(()),
                    other => Err(format!("registering gave {other:?}")),
                }
            }
            "decode" => {
                let wire: Value = serde_json::from_str(text(step, "wire")).expect("JSON");
                let mut made = wire.clone();
                made["do"] = wire.get("op").cloned().unwrap_or(json!("select"));
                let scope = step.get("with").unwrap_or(scope);
                self.compare(step, |run| run.wire(scope, &made))
            }
            _ => self.compare(step, |run| run.wire(scope, step)),
        }
    }

    fn compare(
        &mut self,
        step: &Value,
        make: impl FnOnce(&mut Self) -> Result<String, Error>,
    ) -> Result<(), String> {
        *self.called.lock().expect("no panic before") = None;
        let made = make(self);
        let called = self.called.lock().expect("no panic before").take();
        match (made, step.get("error")) {
            (Err(_), Some(_)) => Ok(()),
            (Ok(json), None) if json == text(step, "wire") && called.as_deref() == step["store"].as_str() => {
                Ok(())
            }
            (made, _) => Err(format!("{made:?} sent to {called:?}")),
        }
    }
}

#[test]
fn catalogs_do_what_the_contract_says() {
    crate::shapes::set_up();
    let cases = contract::cases("catalogs");
    println!("{} cases of catalogs", cases.len());
    let mut problems = Vec::new();
    for case in cases.iter().filter(|case| case["untyped"] != true) {
        // Their steps are texts for a library that reads them, which this one does not. What a reader has
        // to refuse in them the builders cannot say, or refuse in the features for the same thing:
        // `context`, `where.logic`, `where.outer`, `where.match`, `values.typed-literals`, `extensions.calls`.
        let id = text(case, "id").strip_prefix("catalogs.decode/");
        let only_read = [
            "contradictions",
            "null-members",
            "unknown-op",
            "context-path",
            "context-path-malformed",
            "empty-subjects",
            "write-subjects",
            "not-a-condition",
            "version",
            "other-major",
            "requires",
            "unknown-extension",
            "outer-path",
            "match",
            "match-ambiguous",
            "typed-literal",
            "typed-literal-malformed",
        ];
        if id.is_some_and(|id| only_read.contains(&id)) {
            println!("not expressible: {}", case["id"]);
            continue;
        }
        let mut run = Run::new(case);
        for (index, step) in case["steps"].as_array().expect("steps").iter().enumerate() {
            if let Err(problem) = run.step(step) {
                problems.push(format!("{} step {index}: {problem}\n   {step}", case["id"]));
            }
        }
    }
    assert!(problems.is_empty(), "{} problems\n{}", problems.len(), problems.join("\n"));
}

//! Shapes that are read while the program runs.

use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt;
use std::sync::{LazyLock, Mutex, OnceLock};

use serde_json::Value;

use crate::error::{Error, Result};
use crate::meta::{name_problem, Link, ShapeMeta};
use crate::registry::Registry;
use crate::sha256;
use crate::shape_data::{PropertyData, ShapeData};

/// Shapes that are read while the program runs, from a store or a file, without
/// [registering](crate::registry) them.
///
/// The registry holds one shape for an IRI. A program that serves several projects, or several
/// versions of one, has the same shape with different properties side by side: each set is a catalog.
///
/// ```
/// use linked_core::{prelude::*, Select, ShapeCatalog, Update};
///
/// # fn main() -> Result<(), linked_core::Error> {
/// let draft = ShapeCatalog::from_json("acme#draft", r#"[{
///     "id": "https://acme.example/shape/Task",
///     "targetClass": {"id": "https://acme.example/Task"},
///     "propertyShapes": [
///         {"label": "title", "path": {"id": "https://acme.example/title"}, "maxCount": 1},
///         {"label": "blockedBy", "path": {"id": "https://acme.example/blockedBy"},
///          "valueShape": {"id": "https://acme.example/shape/Task"}}
///     ]
/// }]"#)?;
///
/// let task = draft.shape("https://acme.example/shape/Task")?;
/// let query = Select::from_shape(task).select_fields(["title", "blockedBy.title"]);
/// let write = Update::from_shape(task)
///     .set(|t| t.property("title").set("Paint the door"))
///     .for_("https://acme.example/task/1");
/// # query.to_json()?; write.to_json()?;
/// # Ok(())
/// # }
/// ```
///
/// The catalog is a value, and a query starts from one of its shapes. So nothing is active in the
/// background that could show up in another thread or another request. The query stays with the
/// catalog wherever it is sent; its JSON names the shapes by IRI alone.
///
/// - A catalog holds the shapes it is given and the built-in ones of the library. The built-in ones
///   always come from the library: a given shape with such an IRI is left out. Of two with one IRI
///   the last counts.
/// - It never looks into the registry. The shapes of relations, the shapes that are extended and
///   those for a class are looked up in the catalog.
/// - Its shapes have no dataset of their own: their queries go to the default one, unless you name
///   another with [`exec_on`](crate::Query::exec_on).
///
/// A catalog is kept in memory until the program ends, and making one of the same shapes under the
/// same name again gives the one that is there. That suits a program with some number of projects
/// and versions, and not one that makes endless new ones.
#[derive(Clone, Copy)]
pub struct ShapeCatalog(&'static Catalog);

/// What a shape of a catalog refers to.
#[derive(Default)]
pub struct Catalog {
    name: String,
    own: OnceLock<Vec<ShapeMeta>>,
    all: OnceLock<Registry>,
}

impl Catalog {
    /// The shape at an index. Links are followed only after the catalog is complete.
    pub fn shape(&'static self, index: usize) -> &'static ShapeMeta {
        &self.own.get().expect("a catalog is complete before anything reads it")[index]
    }

    /// The shapes of the catalog in the form in which a program has its own.
    pub fn registry(&'static self) -> &'static Registry {
        self.all.get().expect("a catalog is complete before anything reads it")
    }

    pub fn require(&'static self, iri: &str) -> Result<&'static ShapeMeta, String> {
        self.registry()
            .shape(iri)
            .ok_or_else(|| format!("The shape catalog \"{}\" has no shape \"{iri}\".", self.name))
    }
}

impl fmt::Debug for Catalog {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "ShapeCatalog({:?})", self.name)
    }
}

static CATALOGS: LazyLock<Mutex<HashMap<String, &'static Catalog>>> = LazyLock::new(Default::default);

impl ShapeCatalog {
    /// A catalog of these shapes. The name is for messages.
    ///
    /// It fails for a shape that extends itself, for a path that is none, and for a pattern that cannot
    /// be used. A relation to a shape the catalog lacks can be read and written as nodes, and not be
    /// followed. A shape that extends one the catalog lacks has its own properties only, and the log
    /// warns; its queries still go where those of that shape go. The log also warns of a shape that
    /// widens a property it inherits, which is used as it is.
    pub fn new(name: impl Into<String>, shapes: impl IntoIterator<Item = ShapeData>) -> Result<Self> {
        let built_in = Registry::default();
        let mut own: Vec<ShapeData> = Vec::new();
        let mut places = BTreeMap::new();
        for shape in shapes {
            if built_in.shape(&shape.id).is_some() {
                continue;
            }
            match places.get(&shape.id) {
                Some(place) => own[*place] = shape,
                None => {
                    places.insert(shape.id.clone(), own.len());
                    own.push(shape);
                }
            }
        }
        own.iter_mut().for_each(without_reserved);
        check_extends(&own, &places, &built_in)?;

        let name = name.into();
        let content = sha256::hex(format!("{name:?} {own:?}").as_bytes());
        let mut catalogs = CATALOGS.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(known) = catalogs.get(&content) {
            return Ok(ShapeCatalog(known));
        }
        let mut problems = Vec::new();
        let shapes_in = |catalog: &'static Catalog, problems: &mut Vec<String>| -> Vec<ShapeMeta> {
            let link = Linker { catalog, places: &places, built_in: &built_in };
            let shapes = own.iter().enumerate();
            shapes
                .map(|(index, shape)| {
                    ShapeMeta::of_data(shape, Link::Catalog(catalog, index), &link, problems)
                })
                .collect()
        };
        // Finds what is wrong before anything stays in memory.
        static TRIAL: LazyLock<Catalog> = LazyLock::new(Catalog::default);
        shapes_in(&TRIAL, &mut problems);
        // The shapes refer to each other, in circles too, and queries keep references to them.
        let catalog: &'static Catalog = match problems.is_empty() {
            true => Box::leak(Box::new(Catalog { name, ..Catalog::default() })),
            false => return Err(Error::many(crate::ErrorKind::Shape, problems).expect_err("problems")),
        };
        let shapes = shapes_in(catalog, &mut problems);
        let shapes = catalog.own.get_or_init(|| shapes);
        catalog.all.get_or_init(|| built_in.with_all(shapes));
        catalogs.insert(content, catalog);
        for problem in shapes.iter().flat_map(ShapeMeta::override_problems) {
            log::warn!("Shape catalog \"{}\": {problem}", catalog.name);
        }
        Ok(ShapeCatalog(catalog))
    }

    /// A catalog from JSON: a list of shapes, or an object that has them as its values, each in the
    /// form of [`ShapeData::from_json`].
    pub fn from_json(name: impl Into<String>, json: &str) -> Result<Self> {
        let refused = |problem: String| Error::shape(format!("Shapes of a catalog: {problem}"));
        let shapes = match serde_json::from_str(json) {
            Ok(Value::Array(shapes)) => shapes,
            Ok(Value::Object(shapes)) => shapes.into_iter().map(|(_, shape)| shape).collect(),
            Ok(_) => return Err(refused("expected a list or an object of shapes.".to_owned())),
            Err(error) => return Err(refused(format!("it is not JSON: {error}."))),
        };
        ShapeCatalog::new(name, shapes.iter().map(ShapeData::from_json).collect::<Result<Vec<_>>>()?)
    }

    /// The name it was given.
    pub fn name(&self) -> &'static str {
        &self.0.name
    }

    /// The shape with this IRI, to start a query from.
    pub fn shape(&self, iri: impl AsRef<str>) -> Result<&'static ShapeMeta> {
        self.0.require(iri.as_ref()).map_err(Error::shape)
    }

    /// Whether the catalog has a shape with this IRI.
    pub fn has(&self, iri: impl AsRef<str>) -> bool {
        self.0.registry().shape(iri.as_ref()).is_some()
    }

    /// Every shape: the built-in ones, then the given ones in their order.
    pub fn shapes(&self) -> &'static [&'static ShapeMeta] {
        self.0.registry().shapes()
    }
}

impl fmt::Debug for ShapeCatalog {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

/// Finds the shapes that others name.
pub(crate) struct Linker<'a> {
    pub catalog: &'static Catalog,
    places: &'a BTreeMap<String, usize>,
    built_in: &'a Registry,
}

impl Linker<'_> {
    pub fn find(&self, iri: &str) -> Option<Link> {
        let own = self.places.get(iri).map(|place| Link::Catalog(self.catalog, *place));
        own.or_else(|| self.built_in.shape(iri).map(ShapeMeta::link))
    }
}

/// A label that means something else on the wire cannot be used in a query.
fn without_reserved(shape: &mut ShapeData) {
    let id = &shape.id;
    shape.properties.retain(|PropertyData { label, .. }| {
        let reserved = label.starts_with('$') || ["and", "or", "not"].contains(&label.as_str());
        let usable = !reserved && !label.is_empty() && !label.contains('.') && name_problem(label).is_none();
        if !usable {
            log::warn!("The property {label:?} of {id} is left out of the catalog: a query cannot name it.");
        }
        usable
    });
}

fn check_extends(own: &[ShapeData], places: &BTreeMap<String, usize>, built_in: &Registry) -> Result<()> {
    let mut problems = Vec::new();
    // How many shapes one after the other each of these extends.
    let mut ends: BTreeMap<&str, usize> = BTreeMap::new();
    for shape in own {
        let mut seen = BTreeSet::new();
        let mut current = shape;
        let mut depth = 0;
        while let Some(parent) = &current.extends {
            if !seen.insert(current.id.as_str()) {
                problems.push(format!("The shape {} extends itself.", shape.id));
                break;
            }
            if seen.len() > 100 {
                break;
            }
            if let Some(more) = ends.get(parent.as_str()) {
                depth += more;
                break;
            }
            if built_in.shape(parent).is_some() {
                break;
            }
            let Some(place) = places.get(parent) else {
                if current.id == shape.id {
                    log::warn!(
                        "{} extends {parent}, which the catalog lacks: the properties it inherits are not known.",
                        shape.id
                    );
                }
                break;
            };
            current = &own[*place];
        }
        depth += seen.len();
        if depth > 100 {
            // Every shape further down the chain would say the same.
            problems
                .push(format!("The shape {} extends more than 100 shapes, one after the other.", shape.id));
            break;
        }
        ends.insert(&shape.id, depth);
    }
    problems.dedup();
    Error::many(crate::ErrorKind::Shape, problems)
}

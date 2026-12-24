//! Writing shapes to a store as data, so that whatever reads the store knows its shapes.
//!
//! A sync has two steps. It reads which shapes the store has, and gives a task for each one that
//! has to be written. An application runs the tasks, one by one or side by side, and can show how
//! far it is or go on after a failure.
//!
//! ```
//! use linked_core::{registry, Dataset};
//!
//! async fn sync<D: Dataset>(store: &D) -> Result<(), linked_core::SendError<D::Error>> {
//!     for task in registry::current().sync_shapes().tasks(store).await? {
//!         println!("{}", task.shape());
//!         task.run(store).await?;
//!     }
//!     Ok(())
//! }
//! ```
//!
//! Without `async`, take the queries and send them yourself. This is all that the methods above do:
//!
//! ```
//! use linked_core::{registry, Request};
//!
//! fn sync(send: impl Fn(&Request) -> String) -> Result<(), linked_core::Error> {
//!     let mut plan = registry::current().sync_shapes().plan()?;
//!     while let Some(read) = plan.request() {
//!         let answer = send(read);
//!         plan.answer(&answer)?;
//!     }
//!     for task in plan.into_tasks() {
//!         for write in task.requests()? {
//!             send(&write);
//!         }
//!     }
//!     Ok(())
//! }
//! ```

use std::collections::{BTreeMap, BTreeSet};
use std::future::Future;

use crate::dataset::{Dataset, Request};
use crate::error::{Error, Result};
use crate::graph::names;
use crate::json::Json;
use crate::meta::ShapeMeta;
use crate::mutation::{Create, Delete, Mutations};
use crate::query::SendError;
use crate::registry::Registry;
use crate::shacl::NodeShape;
use crate::shape::Queries;
use crate::shape_data::{Generated, ShapeData};

/// What happens to shapes that the store has and the registry has not.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[non_exhaustive]
pub enum Orphans {
    /// They stay. The registry of a program holds the shapes it registers, which is often not
    /// every shape of the store.
    #[default]
    Keep,
    /// Those with an IRI in the namespace of a registered shape are deleted. Right when the
    /// program registers every shape of each package it has a shape of.
    OwnedNamespaces,
    /// All of them are deleted. Right when the program registers every shape there is, and nothing
    /// else writes shapes to the store.
    All,
}

/// A sync that is prepared: [`Registry::sync_shapes`] or [`Registry::sync_shape`] makes it.
///
/// A shape is written when its [hash](ShapeData::hash) is not the stored one: the stored shape is
/// deleted with all it owns, and created again. Links of other shapes to it stay.
#[derive(Clone, Debug)]
#[must_use = "a sync does nothing until its tasks run"]
pub struct ShapeSync {
    registry: Registry,
    only: Option<String>,
    force: bool,
    orphans: Orphans,
}

impl ShapeSync {
    pub(crate) fn all(registry: &Registry) -> Self {
        ShapeSync { registry: registry.clone(), only: None, force: false, orphans: Orphans::Keep }
    }

    pub(crate) fn one(registry: &Registry, iri: &str) -> Self {
        ShapeSync { only: Some(iri.to_owned()), ..ShapeSync::all(registry) }
    }

    /// Writes every shape, changed or not, for a store that was edited by hand.
    pub fn force(self) -> Self {
        ShapeSync { force: true, ..self }
    }

    /// Says what happens to stored shapes that are not registered. They stay unless this says
    /// otherwise.
    pub fn orphans(self, orphans: Orphans) -> Self {
        ShapeSync { orphans, ..self }
    }

    /// Reads what the store has and gives what there is to do.
    pub fn tasks<'d, D: Dataset>(
        &self,
        dataset: &'d D,
    ) -> impl Future<Output = Result<Vec<SyncTask>, SendError<D::Error>>> + Send + use<'d, D> {
        let plan = self.plan();
        async move {
            let mut plan = plan.map_err(SendError::Query)?;
            while let Some(request) = plan.request().cloned() {
                let answer = dataset.send(request).await.map_err(SendError::Dataset)?;
                plan.answer(&answer).map_err(SendError::Query)?;
            }
            Ok(plan.into_tasks())
        }
    }

    /// The same without sending anything: the plan says what to read, takes the answers and then
    /// has the tasks. See the example of the [module](self).
    pub fn plan(&self) -> Result<SyncPlan, Error> {
        let shapes = self.shapes()?;
        let mut plan = SyncPlan {
            known: shapes.iter().map(|shape| shape.id().to_owned()).collect(),
            shapes: Vec::new(),
            orphans: self.orphans,
            request: None,
            tasks: Vec::new(),
        };
        for shape in &shapes {
            for generated in ShapeData::from(*shape).generated_ids() {
                if plan.known.contains(&generated) || self.registry.shape(&generated).is_some() {
                    return Err(Error::shape(format!(
                        "The shape {generated} has the IRI of a constraint that is generated for {}: rename it.",
                        shape.id()
                    )));
                }
            }
        }
        for shape in &shapes {
            plan.known.extend(ShapeData::from(*shape).generated_ids());
        }
        if self.force || shapes.is_empty() {
            plan.tasks = shapes.iter().map(|shape| SyncTask::write(shape)).collect();
            plan.shapes = shapes;
            plan.read_orphans()?;
        } else {
            let hashes = NodeShape::select(|shape| shape.shape_hash())
                .for_nodes(shapes.iter().map(|shape| shape.id()).collect::<Vec<_>>())
                .from_graph(names::DEFAULT);
            plan.request = Some(Pending { request: Request::of(&hashes)?, about: About::Hashes });
            plan.shapes = shapes;
        }
        Ok(plan)
    }

    fn shapes(&self) -> Result<Vec<&'static ShapeMeta>> {
        self.registry.check()?;
        let Some(iri) = &self.only else {
            let shapes = self.registry.shapes();
            if self.orphans == Orphans::All && shapes.iter().all(|shape| shape.is_built_in()) {
                return Err(Error::shape(
                    "No shape of this program is registered, only those of the library itself, so Orphans::All \
                     would delete every other shape of the store: register yours with registry::register::<…>() \
                     before the sync.",
                ));
            }
            return Ok(shapes.iter().copied().filter(|shape| shape.published_in().is_some()).collect());
        };
        let shape = self
            .registry
            .shape(iri)
            .ok_or_else(|| Error::shape(format!("No shape is registered for \"{iri}\".")))?;
        if shape.is_built_in() || shape.published_in().is_none() {
            return Err(Error::shape(format!(
                "{iri} belongs to the library. Its shapes are written when all shapes are synced."
            )));
        }
        if self.orphans != Orphans::Keep {
            return Err(Error::shape(
                "A sync of one shape leaves the others alone: sync_shapes() can delete.",
            ));
        }
        Ok(vec![shape])
    }
}

/// What a [`ShapeSync`] reads before it knows its tasks.
#[derive(Clone, Debug)]
pub struct SyncPlan {
    shapes: Vec<&'static ShapeMeta>,
    /// The IRIs that are no orphans.
    known: BTreeSet<String>,
    orphans: Orphans,
    request: Option<Pending>,
    tasks: Vec<SyncTask>,
}

#[derive(Clone, Debug)]
struct Pending {
    request: Request,
    about: About,
}

#[derive(Clone, Copy, Debug)]
enum About {
    Hashes,
    Orphans,
}

impl SyncPlan {
    /// The next query to send, or `None` when the tasks are known.
    pub fn request(&self) -> Option<&Request> {
        self.request.as_ref().map(|pending| &pending.request)
    }

    /// Takes the answer to [`request`](Self::request): a list of rows as JSON, or `null`.
    ///
    /// After an error there is no next request, and no task: nothing may be written.
    pub fn answer(&mut self, json: &str) -> Result<(), Error> {
        let result = self.take(json);
        if result.is_err() {
            self.request = None;
            self.tasks.clear();
        }
        result
    }

    /// The tasks. Those that are known before every request is answered are not all.
    pub fn into_tasks(self) -> Vec<SyncTask> {
        if self.request.is_some() {
            Vec::new()
        } else {
            self.tasks
        }
    }

    fn take(&mut self, json: &str) -> Result<()> {
        let Some(Pending { about, .. }) = self.request.take() else {
            return Err(Error::answer("The sync has asked nothing, so there is nothing to answer."));
        };
        let rows = rows(json)?;
        match about {
            About::Hashes => {
                let stored: BTreeMap<_, _> =
                    rows.into_iter().filter_map(|(id, hash)| Some((id, hash?))).collect();
                for shape in &self.shapes {
                    if stored.get(shape.id()) != Some(&ShapeData::from(*shape).hash()?) {
                        self.tasks.push(SyncTask::write(shape));
                    }
                }
                self.read_orphans()
            }
            About::Orphans => {
                let own: BTreeSet<_> = self
                    .shapes
                    .iter()
                    .filter(|shape| !shape.is_built_in())
                    .map(|shape| namespace(shape.id()))
                    .collect();
                let all = self.orphans == Orphans::All;
                let orphans = rows
                    .into_iter()
                    .map(|(id, _)| id)
                    .filter(|id| !self.known.contains(id) && (all || own.contains(namespace(id))));
                self.tasks.extend(orphans.map(|shape| SyncTask { shape, declared: None }));
                Ok(())
            }
        }
    }

    fn read_orphans(&mut self) -> Result<()> {
        if self.orphans != Orphans::Keep {
            let request = Request::of(&NodeShape::query().from_graph(names::DEFAULT))?;
            self.request = Some(Pending { request, about: About::Orphans });
        }
        Ok(())
    }
}

/// The IRI up to its last `/` or `#`.
fn namespace(iri: &str) -> &str {
    iri.rfind(['/', '#']).map_or(iri, |end| &iri[..=end])
}

/// The id and the hash of each row.
fn rows(json: &str) -> Result<Vec<(String, Option<String>)>> {
    let refused = |why: &str| Error::answer(format!("The store did not answer with a list of rows: {why}."));
    let rows = match crate::json::parse(json).map_err(|problem| refused(&problem))? {
        Json::Null => Vec::new(),
        Json::Array(rows) => rows,
        _ => return Err(refused("it is another kind of value")),
    };
    rows.into_iter()
        .map(|row| {
            let Json::Object(entries) = row else {
                return Err(refused("a row is no object"));
            };
            let text = |key: &str| {
                entries.iter().find(|(known, _)| known == key).and_then(|(_, value)| match value {
                    Json::String(text) => Some(text.clone()),
                    _ => None,
                })
            };
            let id = text("id").ok_or_else(|| refused("a row has no id"))?;
            Ok((id, text("shapeHash")))
        })
        .collect()
}

/// One shape to write, or one to delete.
#[derive(Clone, Debug)]
#[must_use = "a task does nothing until it runs"]
pub struct SyncTask {
    shape: String,
    /// Nothing for an orphan.
    declared: Option<&'static ShapeMeta>,
}

impl SyncTask {
    fn write(shape: &'static ShapeMeta) -> Self {
        SyncTask { shape: shape.id().to_owned(), declared: Some(shape) }
    }

    /// The IRI of the shape.
    pub fn shape(&self) -> &str {
        &self.shape
    }

    /// Whether the shape is deleted, because it is not registered.
    pub fn is_orphan(&self) -> bool {
        self.declared.is_none()
    }

    /// Sends the queries of the task, one after the other. A failure ends it; when the second
    /// query fails, the shape is gone from the store until the next sync writes it.
    pub fn run<'d, D: Dataset>(
        &self,
        dataset: &'d D,
    ) -> impl Future<Output = Result<(), SendError<D::Error>>> + Send + use<'d, D> {
        let requests = self.requests();
        async move {
            let requests = requests.map_err(SendError::Query)?;
            for request in requests {
                dataset.send(request).await.map_err(SendError::Dataset)?;
            }
            Ok(())
        }
    }

    /// The queries of the task, to send in this order, each after the one before succeeded.
    pub fn requests(&self) -> Result<Vec<Request>, Error> {
        let Some(shape) = self.declared else {
            return Ok(vec![Request::of(&NodeShape::delete(&self.shape))?]);
        };
        let shape = ShapeData::from(shape);
        let hash = shape.hash()?;
        let create = Create::<NodeShape>::of_node(shape.to_node(Generated::Included)?)
            .and_set(|stored| stored.shape_hash().set(hash));
        Ok(vec![Request::of(&Delete::<NodeShape>::to_replace(&self.shape))?, Request::of(&create)?])
    }
}

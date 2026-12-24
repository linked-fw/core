//! Keeping the shapes of a program in named graphs of its stores.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt;
use std::sync::Arc;

use crate::config::{is_of_package, GraphTarget, GraphTargets};
use crate::dataset::{BoxFuture, Dataset, GraphQueryCode, GraphQueryError, Target};
use crate::error::{Error, Result};
use crate::graph::{Content, GraphShape};
use crate::meta::ShapeMeta;
use crate::mutation::{Change, Delete};
use crate::ontologies::{graphs, shacl};
use crate::query::{ExecError, Query};
use crate::registry::{utf16, Registry};
use crate::sha256;
use crate::shape::{Queries, Shape};
use crate::shape_data::ShapeData;
use crate::shapes::NodeShape;
use crate::storage::{same, LinkedStorage, Storage};
use crate::sync::{explained, rows, text};
use crate::turtle::Turtle;
use crate::warning::printable;
use crate::{Iri, One, ShapesGraph};

/// The file that a package publishes its shapes in, which the record of a graph names.
const SOURCE: &str = "data/shapes.ttl";

type RecordFields = <ShapesGraph as Shape>::Fields<ShapesGraph, One>;

type Texts = dyn Fn(&str) -> Option<String> + Send + Sync;

/// A sync that is prepared: [`Registry::sync_shape_graphs`] makes it.
///
/// Each package gets a named graph with its shapes as Turtle. A graph is written as a whole, and
/// only when the hash of its text is not the one the store has. The shapes that an earlier
/// [`ShapeSync`](crate::ShapeSync) left in the default graph are deleted there.
///
/// Another place for the shapes is a [`GraphTarget`]: one graph for all packages, or the default
/// graph. A store without graph queries gets them in its default graph too.
#[derive(Clone)]
#[must_use = "a sync does nothing until it runs"]
pub struct ShapeGraphSync {
    registry: Registry,
    force: bool,
    packages: Option<BTreeSet<String>>,
    drop_unregistered: bool,
    app_graph: Option<String>,
    app_package: Option<String>,
    target: Option<GraphTarget>,
    texts: Option<Arc<Texts>>,
    keep_moved: bool,
}

impl fmt::Debug for ShapeGraphSync {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("ShapeGraphSync")
            .field("packages", &self.packages)
            .field("app_graph", &self.app_graph)
            .field("target", &self.target)
            .finish_non_exhaustive()
    }
}

/// What a [`ShapeGraphSync`] did in one store.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
#[non_exhaustive]
pub struct ShapeGraphsResult {
    /// The packages whose shapes were written, sorted.
    pub written: Vec<String>,
    /// The packages whose shapes the store had already, sorted.
    pub skipped: Vec<String>,
    /// The packages whose shapes were removed, because they are not registered or not asked for.
    pub pruned: Vec<String>,
    /// How many shapes were deleted from the default graph, as a graph of their own has them now.
    pub cleaned: usize,
    /// What became of the graph of the app; nothing without
    /// [`app_graph`](ShapeGraphSync::app_graph).
    pub app_graph: Option<AppGraph>,
    /// How many shapes were written to the default graph, when they belong there.
    pub default_graph: Option<usize>,
    /// Where the shapes belong.
    pub target: GraphTarget,
    /// The store has no graph queries, so the shapes went to its default graph instead.
    pub fallback: bool,
}

/// What became of the graph of an app.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AppGraph {
    /// It was written.
    Written,
    /// The store had it already, or there is nothing to put in it.
    Skipped,
    /// It was deleted, as there is nothing to put in it any more.
    Dropped,
}

/// What a [`ShapeGraphSync`] did in every store.
#[derive(Debug, Default)]
#[must_use = "a store that failed is only listed in `failed`"]
#[non_exhaustive]
pub struct RoutedShapeGraphs {
    /// The name of each store that should hold shapes, and what was done there.
    pub stores: Vec<(String, ShapeGraphsResult)>,
    /// Graphs that were dropped from the default store, because their shapes go elsewhere now.
    pub pruned: Vec<MovedGraph>,
    /// Graphs like these in other stores. They stay, as another app may use them there.
    pub leftovers: Vec<MovedGraph>,
    /// The name of each store that failed, with its error. The others were synced.
    pub failed: Vec<(String, ExecError)>,
}

/// The graph of a package in a store that the shapes of the package do not go to.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct MovedGraph {
    /// The name of the store.
    pub dataset: String,
    /// The package.
    pub package: String,
    /// The graph.
    pub graph: Iri,
}

/// The stores that the shapes go to. [`ShapeGraphSync::routes`] tells.
#[derive(Clone)]
#[non_exhaustive]
pub struct ShapeGraphRoutes {
    /// Each package with its stores.
    pub packages: Vec<(String, Vec<Arc<dyn Dataset>>)>,
    /// The stores for the graph of the app.
    pub app_graph: Vec<Arc<dyn Dataset>>,
}

impl fmt::Debug for ShapeGraphRoutes {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let names = |stores: &[Arc<dyn Dataset>]| stores.iter().map(|store| store.name()).collect::<Vec<_>>();
        let packages: Vec<_> = self.packages.iter().map(|(name, stores)| (name, names(stores))).collect();
        f.debug_struct("ShapeGraphRoutes")
            .field("packages", &packages)
            .field("app_graph", &names(&self.app_graph))
            .finish()
    }
}

impl ShapeGraphRoutes {
    fn of(&self, package: &str) -> &[Arc<dyn Dataset>] {
        self.packages.iter().find(|(name, _)| name == package).map_or(&[], |(_, stores)| stores)
    }
}

fn has(stores: &[Arc<dyn Dataset>], store: &Arc<dyn Dataset>) -> bool {
    stores.iter().any(|known| same(known, store))
}

impl ShapeGraphSync {
    pub(crate) fn new(registry: &Registry) -> Self {
        ShapeGraphSync {
            registry: registry.clone(),
            force: false,
            packages: None,
            drop_unregistered: false,
            app_graph: None,
            app_package: None,
            target: None,
            texts: None,
            keep_moved: false,
        }
    }

    /// Writes every graph, changed or not, for a store that was edited by hand.
    pub fn force(self) -> Self {
        ShapeGraphSync { force: true, ..self }
    }

    /// Syncs these packages alone. One graph for all packages then holds these and no others.
    pub fn packages<P: Into<String>>(self, packages: impl IntoIterator<Item = P>) -> Self {
        ShapeGraphSync { packages: Some(packages.into_iter().map(Into::into).collect()), ..self }
    }

    /// Drops the graphs of packages that are not registered. Right when the program registers the
    /// shapes of every package there is.
    pub fn drop_unregistered(self) -> Self {
        ShapeGraphSync { drop_unregistered: true, ..self }
    }

    /// Also writes the constraints that follow from `contains` properties, a node that is owned has
    /// one owner, to this graph of the app. They depend on every shape that is registered, so they
    /// belong to no package.
    pub fn app_graph(self, graph: impl Into<Iri>) -> Self {
        ShapeGraphSync { app_graph: Some(graph.into().into()), ..self }
    }

    /// Notes the package of the app in the record of its [`app_graph`](Self::app_graph).
    pub fn app_package(self, package: impl Into<String>) -> Self {
        ShapeGraphSync { app_package: Some(package.into()), ..self }
    }

    /// Says where the shapes belong. Without it the environment does:
    /// `LINKED_SHAPE_GRAPH`, see [`GraphTargets::from_env`].
    pub fn target(self, target: GraphTarget) -> Self {
        ShapeGraphSync { target: Some(target), ..self }
    }

    /// Takes the Turtle of a package from here, such as from the file it is published with. For a
    /// package that this gives nothing for, the text is made from its shapes, which is the same.
    pub fn texts(self, texts: impl Fn(&str) -> Option<String> + Send + Sync + 'static) -> Self {
        ShapeGraphSync { texts: Some(Arc::new(texts)), ..self }
    }

    /// Lets [`run_routed`](Self::run_routed) leave the graphs that its default store holds and that
    /// belong elsewhere now.
    pub fn keep_moved(self) -> Self {
        ShapeGraphSync { keep_moved: true, ..self }
    }

    /// Syncs the store that [`LinkedStorage`] has for [`ShapesGraph`], which is the only one of
    /// most programs.
    pub fn run(&self) -> BoxFuture<'static, Result<ShapeGraphsResult, ExecError>> {
        self.run_on(LinkedStorage::global())
    }

    /// The same for this dataset, or the store that this storage leads to. A transaction takes no
    /// graph queries.
    pub fn run_on<'t, T: Target + ?Sized>(
        &self,
        store: &'t T,
    ) -> BoxFuture<'t, Result<ShapeGraphsResult, ExecError>> {
        let sync = self.clone();
        Box::pin(async move {
            let target = sync.checked()?;
            sync.sync(store, target).await
        })
    }

    /// Syncs every store of [`LinkedStorage`] that should hold shapes: those of a package go to
    /// each store that has data of one of them, and to the one for [`NodeShape`].
    ///
    /// A store that fails is listed in the result, and the others go on.
    pub fn run_routed(&self) -> BoxFuture<'static, Result<RoutedShapeGraphs, ExecError>> {
        self.run_routed_on(LinkedStorage::global())
    }

    /// The same for the stores of this storage.
    pub fn run_routed_on<'t>(
        &self,
        storage: &'t Storage,
    ) -> BoxFuture<'t, Result<RoutedShapeGraphs, ExecError>> {
        let sync = self.clone();
        Box::pin(async move {
            let target = sync.checked()?;
            sync.sync_routed(storage, target).await
        })
    }

    /// The stores that [`run_routed_on`](Self::run_routed_on) would write to. Nothing without a
    /// default dataset.
    pub fn routes(&self, storage: &Storage) -> ShapeGraphRoutes {
        let datasets = storage.get_datasets();
        if storage.get_default_dataset().is_none() {
            return ShapeGraphRoutes { packages: Vec::new(), app_graph: Vec::new() };
        }
        let stores_of = |shapes: &mut dyn Iterator<Item = &'static ShapeMeta>| {
            let found: Vec<_> =
                shapes.filter_map(|shape| storage.get_dataset_for_shape_class(shape)).collect();
            datasets.iter().filter(|store| has(&found, store)).cloned().collect::<Vec<_>>()
        };
        let shapes = self.registry.shapes();
        let is_of_shapes = |shape: &&'static ShapeMeta| {
            let class = shape.target_class();
            [shacl::NodeShape, shacl::PropertyShape].iter().any(|known| class == Some(known.as_str()))
        };
        let of_shapes: Vec<_> = shapes.iter().copied().filter(is_of_shapes).collect();
        let owns = |shape: &&'static ShapeMeta| {
            shape.published_in().is_some() && ShapeData::from(*shape).generated_ids().next().is_some()
        };
        let owners: BTreeSet<_> = shapes.iter().copied().filter(owns).map(ShapeMeta::id).collect();
        let is_owner = |shape: &&'static ShapeMeta| {
            owners.contains(shape.id()) || shape.super_shapes().any(|parent| owners.contains(parent.id()))
        };
        let packages = self.registry.packages().into_iter().map(|package| {
            let own = self.registry.package_shapes(package);
            (package.to_owned(), stores_of(&mut own.into_iter().chain(of_shapes.iter().copied())))
        });
        ShapeGraphRoutes {
            packages: packages.collect(),
            app_graph: stores_of(
                &mut shapes.iter().copied().filter(is_owner).chain(of_shapes.iter().copied()),
            ),
        }
    }

    /// Where the shapes belong, once what was asked for makes sense.
    fn checked(&self) -> Result<GraphTarget> {
        self.registry.check()?;
        let known = self.registry.packages();
        let mut asked = self.packages.iter().flatten();
        if let Some(package) = asked.find(|package| !known.contains(&package.as_str())) {
            return Err(Error::shape(format!("No shape of the package \"{package}\" is registered.")));
        }
        if self.drop_unregistered && self.packages.is_some() {
            return Err(Error::shape(
                "A sync of some packages leaves the graphs of others alone: drop_unregistered() goes with a sync \
                 of all.",
            ));
        }
        match &self.target {
            Some(target) => Ok(target.clone()),
            None => Ok(GraphTargets::from_env(|name| std::env::var(name).ok())?.shape_graph),
        }
    }

    async fn sync<T: Target + ?Sized>(
        &self,
        store: &T,
        target: GraphTarget,
    ) -> Result<ShapeGraphsResult, ExecError> {
        let mut run = Run { sync: self, store, records: BTreeMap::new(), wrote: false };
        let result = match &target {
            GraphTarget::Package => run.package_graphs().await,
            GraphTarget::Shared(graph) => run.shared_graph(graph).await,
            GraphTarget::Default => run.default_graph(true).await,
        };
        // A store runs graph queries, or refuses the first one before anything was written.
        let result = match result {
            Err(error) if !run.wrote && refused_with(&error, GraphQueryCode::UnsupportedQueryKind) => {
                ShapeGraphsResult { fallback: true, ..run.default_graph(false).await? }
            }
            other => other?,
        };
        Ok(ShapeGraphsResult { target, ..result })
    }

    async fn sync_routed(
        &self,
        storage: &Storage,
        target: GraphTarget,
    ) -> Result<RoutedShapeGraphs, ExecError> {
        let routes = self.routes(storage);
        let default = storage.get_default_dataset();
        let datasets = storage.get_datasets();
        let mut result = RoutedShapeGraphs::default();
        let mut synced = Vec::new();
        for dataset in &datasets {
            let own = |(name, stores): &(String, Vec<_>)| has(stores, dataset).then(|| name.clone());
            let members: Vec<_> = routes.packages.iter().filter_map(own).collect();
            let app = has(&routes.app_graph, dataset);
            if !members.is_empty() || app {
                let packages = match &self.packages {
                    Some(asked) => Some(members.into_iter().filter(|name| asked.contains(name)).collect()),
                    None if members.len() == routes.packages.len() => None,
                    None => Some(members.into_iter().collect()),
                };
                let app_graph = self.app_graph.clone().filter(|_| app);
                let sync = ShapeGraphSync { packages, app_graph, ..self.clone() };
                match sync.sync(dataset, target.clone()).await {
                    Ok(done) => result.stores.push((dataset.name(), done)),
                    Err(error) => {
                        result.failed.push((dataset.name(), error));
                        continue;
                    }
                }
            }
            synced.push(dataset);
        }
        if self.keep_moved || target != GraphTarget::Package {
            return Ok(result);
        }
        for dataset in synced {
            let is_default = default.as_ref().is_some_and(|default| same(default, dataset));
            if let Err(error) = self.moved(dataset, is_default, &routes, &mut result).await {
                if !refused_with(&error, GraphQueryCode::UnsupportedQueryKind) {
                    result.failed.push((dataset.name(), error));
                }
            }
        }
        if !result.leftovers.is_empty() {
            let graphs: Vec<_> = result
                .leftovers
                .iter()
                .map(|left| format!("<{}> ({}) in {}", left.graph, left.package, left.dataset))
                .collect();
            log::warn!(
                "The shapes in these graphs go to another store now, and a sync drops such graphs from the default \
                 store alone: {}. Drop them by hand once no other app reads them there.",
                graphs.join("; ")
            );
        }
        Ok(result)
    }

    /// Finds the graphs of packages that do not go to this store, and drops them from the default
    /// one.
    async fn moved(
        &self,
        dataset: &Arc<dyn Dataset>,
        is_default: bool,
        routes: &ShapeGraphRoutes,
        result: &mut RoutedShapeGraphs,
    ) -> Result<(), ExecError> {
        for (graph, record) in in_order(&read_records(dataset).await?) {
            let Some(package) = record.package.as_ref().filter(|_| !record.is_shared()) else { continue };
            let known = routes.packages.iter().any(|(name, _)| name == package);
            let asked = self.packages.as_ref().is_none_or(|asked| asked.contains(package));
            let is_its_own = || *graph == self.graph_of(package);
            if !known || !asked || !is_its_own() || has(routes.of(package), dataset) {
                continue;
            }
            let moved = MovedGraph {
                dataset: dataset.name(),
                package: package.clone(),
                graph: Iri::new(graph.as_str()),
            };
            if is_default {
                ShapesGraph::delete(graph.as_str()).exec_on(dataset).await?;
                result.pruned.push(moved);
            } else {
                result.leftovers.push(moved);
            }
        }
        Ok(())
    }

    /// The graph for the shapes of a package, whose IRIs say what the root of the package is.
    fn graph_of(&self, package: &str) -> String {
        let shapes = self.registry.package_shapes(package);
        shapes.first().map(|shape| format!("{}/graph/shapes", shape.package_iri)).unwrap_or_default()
    }

    fn text(&self, package: &str) -> Result<Option<String>> {
        match self.texts.as_ref().and_then(|texts| texts(package)) {
            Some(text) => Ok(Some(text)),
            None => Turtle::new().package(&self.registry, package),
        }
    }

    /// The constraints that follow from the `contains` properties of every registered shape.
    fn app_text(&self) -> Result<Option<String>> {
        let packages = self.registry.packages();
        Turtle::new()
            .single_owner_shapes(packages.iter().flat_map(|package| self.registry.package_shapes(package)))
    }

    /// The packages of this run with their texts, sorted.
    fn texts_to_write(&self) -> impl Iterator<Item = (&'static str, Result<Option<String>>)> + '_ {
        let asked = |name: &&str| self.packages.as_ref().is_none_or(|asked| asked.contains(*name));
        self.registry.packages().into_iter().filter(asked).map(|name| (name, self.text(name)))
    }
}

fn refused_with(error: &ExecError, code: GraphQueryCode) -> bool {
    error.dataset_error::<GraphQueryError>().is_some_and(|refused| refused.code() == code)
}

fn hash_of(text: &str) -> String {
    sha256::hex(format!("linked-shape-graph/1\n{text}").as_bytes())
}

/// What the store says of one of its graphs with shapes.
#[derive(Default)]
struct Record {
    package: Option<String>,
    content_hash: Option<String>,
    package_hashes: Vec<String>,
}

impl Record {
    /// Whether the graph holds the shapes of several packages.
    fn is_shared(&self) -> bool {
        !self.package_hashes.is_empty()
    }
}

type Records = BTreeMap<String, Record>;

/// In the order of the contract, which is not that of Rust for every text.
fn in_order(records: &Records) -> Vec<(&String, &Record)> {
    let mut records: Vec<_> = records.iter().collect();
    records.sort_by(|(a, _), (b, _)| utf16(a).cmp(utf16(b)));
    records
}

async fn read_records<T: Target + ?Sized>(store: &T) -> Result<Records, ExecError> {
    let query = ShapesGraph::select(|graph| (graph.package(), graph.content_hash(), graph.package_hashes()));
    let records = rows(store.run(query.request()?).await?)?.into_iter().map(|(id, row)| {
        let package_hashes = match row.get("packageHashes") {
            Some(crate::Value::Array(hashes)) => {
                hashes.iter().filter_map(|hash| hash.as_str().map(str::to_owned)).collect()
            }
            _ => text(&row, "packageHashes").into_iter().collect(),
        };
        let record = Record {
            package: text(&row, "package"),
            content_hash: text(&row, "contentHash"),
            package_hashes,
        };
        (id, record)
    });
    Ok(records.collect())
}

/// One sync of one store.
struct Run<'a, T: ?Sized> {
    sync: &'a ShapeGraphSync,
    store: &'a T,
    records: Records,
    /// Whether a graph query succeeded.
    wrote: bool,
}

impl<T: Target + ?Sized> Run<'_, T> {
    async fn package_graphs(&mut self) -> Result<ShapeGraphsResult, ExecError> {
        self.records = read_records(self.store).await?;
        self.warn_of_others(&GraphTarget::Package, 0);
        let registry = &self.sync.registry;
        let mut result = ShapeGraphsResult::default();
        let mut now_in_graphs = Vec::new();
        for (package, content) in self.sync.texts_to_write() {
            let Some(content) = content? else { continue };
            let graph = self.sync.graph_of(package);
            let done = match self.write(&graph, &content, Some(package), Some(SOURCE)).await? {
                true => &mut result.written,
                false => &mut result.skipped,
            };
            done.push(package.to_owned());
            now_in_graphs.extend(registry.package_shapes(package).into_iter().map(ShapeMeta::id));
        }
        if let Some(graph) = &self.sync.app_graph {
            result.app_graph = Some(match self.sync.app_text()? {
                Some(content) => {
                    let package = self.sync.app_package.as_deref();
                    match self.write(graph, &content, package, None).await? {
                        true => AppGraph::Written,
                        false => AppGraph::Skipped,
                    }
                }
                None if self.records.contains_key(graph) => {
                    self.drop_graph(graph).await?;
                    AppGraph::Dropped
                }
                None => AppGraph::Skipped,
            });
        }

        let mut left = self.in_default_graph(now_in_graphs).await?;
        left.sort_by(|a, b| utf16(a).cmp(utf16(b)));
        for shape in left {
            let delete = Delete::<NodeShape>::to_replace(&shape).request()?;
            self.store.run(delete).await.map_err(|error| {
                explained(
                    error,
                    "The graphs are written, but the default graph still has shapes of an earlier sync, which a \
                     data server does not delete: remove them on the server itself.",
                )
            })?;
            result.cleaned += 1;
        }

        if self.sync.drop_unregistered && self.sync.packages.is_none() {
            let known = registry.packages();
            let gone: Vec<(String, String)> = in_order(&self.records)
                .into_iter()
                .filter(|(graph, record)| {
                    is_of_package(graph)
                        && !record.is_shared()
                        && self.sync.app_graph.as_ref() != Some(*graph)
                })
                .filter_map(|(graph, record)| Some((graph.clone(), record.package.clone()?)))
                .filter(|(_, package)| !known.contains(&package.as_str()))
                .collect();
            for (graph, package) in gone {
                self.drop_graph(&graph).await?;
                result.pruned.push(package);
            }
        }
        Ok(result)
    }

    /// Writes a graph, unless the store has the same text already.
    async fn write(
        &mut self,
        graph: &str,
        content: &str,
        package: Option<&str>,
        source: Option<&str>,
    ) -> Result<bool, ExecError> {
        let hash = hash_of(content);
        let source = |record: &RecordFields| -> Vec<Change> {
            source.map(|source| record.sources().set(source)).into_iter().collect()
        };
        let content = || Content::turtle(content);
        match self.records.get(graph) {
            Some(record) if !self.sync.force && record.content_hash.as_ref() == Some(&hash) => {
                return Ok(false);
            }
            Some(_) => {
                let update = ShapesGraph::replace_content(graph, content()).with_content_hash(hash);
                update.set(|record| source(&record)).exec_on(self.store).await?;
            }
            None => {
                let create = ShapesGraph::create(graph).with_content(content()).with_content_hash(hash);
                let package = |record: &RecordFields| -> Vec<Change> {
                    package.map(|package| record.package().set(package)).into_iter().collect()
                };
                create.set(|record| (package(&record), source(&record))).exec_on(self.store).await?;
            }
        }
        self.wrote = true;
        Ok(true)
    }

    async fn drop_graph(&mut self, graph: &str) -> Result<(), ExecError> {
        ShapesGraph::delete(graph).exec_on(self.store).await?;
        self.wrote = true;
        Ok(())
    }

    /// Those of these shapes that a sync wrote to the default graph.
    async fn in_default_graph(&self, shapes: Vec<&'static str>) -> Result<Vec<String>, ExecError> {
        if shapes.is_empty() {
            return Ok(Vec::new());
        }
        let hashes =
            NodeShape::select(|shape| shape.shape_hash()).for_all(shapes.clone()).from(graphs::default);
        let stored = rows(self.store.run(hashes.request()?).await?)?;
        // What is not asked for is not to be deleted, whatever a store answers.
        let is_one = |id: &str| shapes.contains(&id);
        let synced = stored.into_iter().filter(|(id, row)| text(row, "shapeHash").is_some() && is_one(id));
        Ok(synced.map(|(id, _)| id).collect())
    }

    /// The shapes of every package in one graph, which is written as a whole.
    async fn shared_graph(&mut self, graph: &str) -> Result<ShapeGraphsResult, ExecError> {
        self.records = read_records(self.store).await?;
        let registry = &self.sync.registry;
        let mut names = Vec::new();
        let mut hashes = Vec::new();
        let mut texts = Vec::new();
        for (package, content) in self.sync.texts_to_write() {
            let Some(content) = content? else { continue };
            hashes.push(format!("{package} {}", hash_of(&content)));
            names.push(package.to_owned());
            texts.push(content);
        }
        let mut parts = format!("linked-shape-graph-shared/1\n{}", hashes.join("\n"));
        let app_text = self.sync.app_text()?;
        let has_app_text = app_text.is_some();
        if let Some(content) = app_text {
            parts = format!("{parts}\n\n{}", hash_of(&content));
            texts.push(content);
        }
        let hash = sha256::hex(parts.as_bytes());

        let every = registry.packages().into_iter().flat_map(|package| registry.package_shapes(package));
        let in_default = self.in_default_graph(every.map(ShapeMeta::id).collect()).await?;
        self.warn_of_others(&GraphTarget::Shared(graph.to_owned()), in_default.len());

        let app_graph =
            |done| self.sync.app_graph.as_ref().map(|_| if has_app_text { done } else { AppGraph::Skipped });
        let record = self.records.get(graph);
        if !self.sync.force && record.is_some_and(|record| record.content_hash.as_ref() == Some(&hash)) {
            return Ok(ShapeGraphsResult {
                skipped: names,
                app_graph: app_graph(AppGraph::Skipped),
                ..ShapeGraphsResult::default()
            });
        }
        let content = Content::turtle(texts.join("\n"));
        let sources: Vec<_> = names.iter().map(|name| format!("{name}/{SOURCE}")).collect();
        let fields = |record: RecordFields| {
            (record.sources().set(sources.clone()), record.package_hashes().set(hashes.clone()))
        };
        let replace =
            ShapesGraph::replace_content(graph, content.clone()).with_content_hash(hash.clone()).set(fields);
        let create = ShapesGraph::create(graph).with_content(content).with_content_hash(hash).set(fields);
        if record.is_some() {
            replace.exec_on(self.store).await?;
        } else if let Err(error) = create.exec_on(self.store).await {
            if !refused_with(&error, GraphQueryCode::GraphExists) {
                return Err(error);
            }
            // Something wrote the graph without a record of it.
            if let Err(error) = replace.exec_on(self.store).await {
                if !refused_with(&error, GraphQueryCode::GraphNotRegistered) {
                    return Err(error);
                }
                ShapesGraph::delete(graph).exec_on(self.store).await?;
                self.wrote = true;
                create.exec_on(self.store).await?;
            }
        }
        let before = record.map(|record| record.package_hashes.as_slice()).unwrap_or_default();
        let before = before.iter().filter_map(|line| line.split(' ').next());
        let mut pruned: Vec<_> = before
            .filter(|name| !name.is_empty() && !names.iter().any(|kept| kept == name))
            .map(str::to_owned)
            .collect();
        pruned.sort_by(|a, b| utf16(a).cmp(utf16(b)));
        pruned.dedup();
        let app_graph = app_graph(AppGraph::Written);
        self.wrote = true;
        Ok(ShapeGraphsResult { written: names, pruned, app_graph, ..ShapeGraphsResult::default() })
    }

    /// Each shape by itself in the default graph.
    async fn default_graph(&mut self, chosen: bool) -> Result<ShapeGraphsResult, ExecError> {
        if chosen {
            // A store that cannot answer this has no graphs that could be in the wrong place.
            self.records = read_records(self.store).await.unwrap_or_default();
            self.warn_of_others(&GraphTarget::Default, 0);
        }
        let sync = self.sync.registry.sync_shapes();
        let sync = if self.sync.force { sync.force() } else { sync };
        let tasks = sync.tasks_on(self.store).await?;
        for task in &tasks {
            task.run_on(self.store).await?;
        }
        Ok(ShapeGraphsResult { default_graph: Some(tasks.len()), ..ShapeGraphsResult::default() })
    }

    /// One warning about shapes that another setting left in the store. They stay there.
    fn warn_of_others(&self, target: &GraphTarget, in_default_graph: usize) {
        let own = match target {
            GraphTarget::Shared(graph) => Some(graph),
            _ => None,
        };
        let others = in_order(&self.records);
        let others = others.iter().filter(|(graph, _)| Some(*graph) != own);
        let name = |graph: &str| format!("<{}>", printable(graph));
        let shared: Vec<_> =
            others.clone().filter(|(_, record)| record.is_shared()).map(|(graph, _)| name(graph)).collect();
        let (of_packages, of_apps): (Vec<_>, Vec<_>) = others
            .filter(|(_, record)| !record.is_shared())
            .map(|(graph, _)| *graph)
            .partition(|graph| is_of_package(graph));
        let mut found = Vec::new();
        if *target != GraphTarget::Package {
            if !of_packages.is_empty() {
                let graphs: Vec<_> = of_packages.iter().map(|graph| name(graph)).collect();
                found.push(format!("graphs of packages: {}", graphs.join(", ")));
            }
            if let Some(graph) = of_apps.first() {
                found.push(format!("the graph of an app: {}", name(graph)));
            }
        }
        if !shared.is_empty() {
            found.push(format!("graphs for several packages: {}", shared.join(", ")));
        }
        if in_default_graph > 0 {
            found.push(format!("{in_default_graph} registered shapes in the default graph"));
        }
        if !found.is_empty() {
            let place = match target {
                GraphTarget::Package => "in a graph for each package".to_owned(),
                GraphTarget::Default => "in the default graph".to_owned(),
                GraphTarget::Shared(graph) => format!("in <{graph}>"),
            };
            log::warn!(
                "Shapes belong {place}, and the store also has {}. A sync leaves them there: delete them when the \
                 setting changed.",
                found.join("; ")
            );
        }
    }
}

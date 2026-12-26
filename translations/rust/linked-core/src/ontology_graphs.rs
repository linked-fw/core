//! Keeping the ontologies of a program in named graphs of its stores.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt;
use std::hash::{BuildHasher, Hasher, RandomState};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use crate::builtin::{NamedGraph, OntologyGraph, OntologySync};
use crate::config::{is_of_package, GraphTarget, GraphTargets};
use crate::dataset::{BoxFuture, Dataset, GraphQueryCode, Request, Target};
use crate::date::DateTime;
use crate::error::{Error, Result};
use crate::graph::{Content, GraphShape};
use crate::graph_records::{
    has, in_order, read_records, refused_with, stores_of, warn_of_leftovers, MovedGraph, Places, Record,
    Records,
};
use crate::meta::ShapeMeta;
use crate::mutation::{Change, Mutations};
use crate::ontologies::{owl, rdf, rdfs, sd};
use crate::ontology::{get_registered_ontologies, DataFile, Ontology};
use crate::query::{ExecError, Query};
use crate::registry::{self, utf16, Registry};
use crate::sha256;
use crate::shape::{Queries, Shape};
use crate::storage::{same, LinkedStorage, Storage};
use crate::sync::{rows, text};
use crate::triple_text::n_triples;
use crate::warning::printable;
use crate::{Iri, Value};

/// Prepares writing the registered ontologies to the stores of the program.
///
/// ```no_run
/// use linked_core::{sync_ontologies, ExecError};
///
/// async fn start() -> Result<(), ExecError> {
///     let done = sync_ontologies().run().await?;
///     println!("{} written, {} unchanged", done.written.len(), done.skipped.len());
///     Ok(())
/// }
/// ```
pub fn sync_ontologies() -> OntologyGraphSync {
    OntologyGraphSync::of(get_registered_ontologies())
}

/// A sync that is prepared: [`sync_ontologies`] makes it.
///
/// Each package gets a named graph with the triples of its data files. A graph is written as a
/// whole, and only when the hash of the files is not the one the store has. An ontology without data
/// files is left out.
///
/// The other place for ontologies is one graph for all packages, [`GraphTarget::Shared`]. The
/// default graph is none: no query can replace the ontologies in it.
///
/// Stores find the nodes of a class through the classes below it, and those are in these graphs. Before
/// a sync writes the first one it tries, once for each store and prepared sync, whether the store looks there: it creates two small graphs, asks
/// for a node in one of them, and removes them. A store that does not find it gets the
/// ontologies all the same, and a warning.
#[derive(Clone)]
#[must_use = "a sync does nothing until it runs"]
pub struct OntologyGraphSync {
    ontologies: Vec<Ontology>,
    registry: Option<Registry>,
    force: bool,
    packages: Option<BTreeSet<String>>,
    drop_unregistered: bool,
    target: Option<GraphTarget>,
    data_root: Option<String>,
    keep_moved: bool,
    /// The stores that were tried, and answered, by where they are and their names.
    tried: Arc<Mutex<Vec<(usize, String)>>>,
}

impl fmt::Debug for OntologyGraphSync {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let names = self.ontologies.iter().map(|ontology| (ontology.package(), ontology.name()));
        f.debug_struct("OntologyGraphSync")
            .field("ontologies", &names.collect::<Vec<_>>())
            .field("packages", &self.packages)
            .field("target", &self.target)
            .finish_non_exhaustive()
    }
}

/// What an [`OntologyGraphSync`] did in one store.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
#[non_exhaustive]
pub struct OntologyGraphsResult {
    /// The packages whose ontologies were written, sorted.
    pub written: Vec<String>,
    /// The packages whose ontologies the store had already, and those with a file that is not
    /// Turtle, sorted.
    pub skipped: Vec<String>,
    /// The packages whose ontologies were removed, because they are not registered.
    pub pruned: Vec<String>,
    /// Where the ontologies belong.
    pub target: GraphTarget,
}

/// What an [`OntologyGraphSync`] did in every store.
#[derive(Debug, Default)]
#[must_use = "a store that failed is only listed in `failed`"]
#[non_exhaustive]
pub struct RoutedOntologyGraphs {
    /// The name of each store that should hold ontologies, and what was done there.
    pub stores: Vec<(String, OntologyGraphsResult)>,
    /// Graphs that were dropped from the default store, because their ontologies go elsewhere now.
    pub pruned: Vec<MovedGraph>,
    /// Graphs like these in other stores. They stay, as another app may use them there.
    pub leftovers: Vec<MovedGraph>,
    /// The name of each store that failed, with its error. The others were synced.
    pub failed: Vec<(String, ExecError)>,
}

/// Every package whose ontologies have data.
struct Loaded<'a> {
    /// Sorted by name, but for those with a file that is not Turtle.
    packages: Vec<PackageData<'a>>,
    unreadable: Vec<&'a str>,
}

#[derive(Clone)]
struct PackageData<'a> {
    name: &'a str,
    graph: String,
    files: Vec<&'a DataFile>,
    hash: String,
}

impl PackageData<'_> {
    /// The files as the record of the graph names them, each once.
    fn sources(&self) -> Vec<String> {
        let mut sources = Vec::new();
        for file in &self.files {
            let mut path = &*file.path;
            while let Some(rest) = path.strip_prefix("./").or_else(|| path.strip_prefix("../")) {
                path = rest;
            }
            if !sources.iter().any(|known| known == path) {
                sources.push(path.to_owned());
            }
        }
        sources
    }

    fn hash_line(&self) -> String {
        format!("{} {}", self.name, self.hash)
    }
}

fn triples_of(packages: &[PackageData<'_>]) -> Result<Content> {
    let files: Vec<_> = packages.iter().flat_map(|package| &package.files).collect();
    let text = n_triples(files.iter().map(|file| &*file.text)).map_err(|(index, problem)| {
        Error::shape(format!("The file {} is not Turtle: {problem}", printable(&files[index].path)))
    })?;
    Ok(Content::n_triples(text))
}

impl OntologyGraphSync {
    /// A sync of these ontologies in place of the registered ones.
    pub fn of(ontologies: impl IntoIterator<Item = Ontology>) -> Self {
        OntologyGraphSync {
            ontologies: ontologies.into_iter().collect(),
            registry: None,
            force: false,
            packages: None,
            drop_unregistered: false,
            target: None,
            data_root: None,
            keep_moved: false,
            tried: Arc::default(),
        }
    }

    /// Finds the stores for a [routed](Self::run_routed) sync by the shapes of this registry, and not
    /// by those of the program.
    pub fn registry(self, registry: &Registry) -> Self {
        OntologyGraphSync { registry: Some(registry.clone()), ..self }
    }

    /// Writes every graph, changed or not, for a store that was edited by hand.
    pub fn force(self) -> Self {
        OntologyGraphSync { force: true, ..self }
    }

    /// Syncs these packages alone, and drops no graph. One that is not registered counts as nothing to do. One graph for all packages is still written
    /// with all of them, and the result names these.
    pub fn packages<P: Into<String>>(self, packages: impl IntoIterator<Item = P>) -> Self {
        OntologyGraphSync { packages: Some(packages.into_iter().map(Into::into).collect()), ..self }
    }

    /// Drops the graphs of packages that are not registered. Right when the program registers the
    /// ontologies of every package there is. It leaves a graph that is shared.
    pub fn drop_unregistered(self) -> Self {
        OntologyGraphSync { drop_unregistered: true, ..self }
    }

    /// Says where the ontologies belong. Without it the environment does:
    /// `LINKED_ONTOLOGY_GRAPH`, see [`GraphTargets::from_env`].
    pub fn target(self, target: GraphTarget) -> Self {
        OntologyGraphSync { target: Some(target), ..self }
    }

    /// The root of the IRIs of the store, which the two graphs of the trial are named after. Without
    /// it the variable `DATA_ROOT` says it, or it is `https://linked.cm`.
    pub fn data_root(self, root: impl Into<String>) -> Self {
        OntologyGraphSync { data_root: Some(root.into()), ..self }
    }

    /// Lets [`run_routed`](Self::run_routed) leave the graphs that its default store holds and that
    /// belong elsewhere now.
    pub fn keep_moved(self) -> Self {
        OntologyGraphSync { keep_moved: true, ..self }
    }

    /// Syncs the store that [`LinkedStorage`] has for [`OntologyGraph`], which is the only one of
    /// most programs.
    pub fn run(&self) -> BoxFuture<'static, Result<OntologyGraphsResult, ExecError>> {
        self.run_on(LinkedStorage::global())
    }

    /// The same for this dataset, or the store that this storage leads to. A transaction takes no
    /// graph queries.
    pub fn run_on<'t, T: Target + ?Sized>(
        &self,
        store: &'t T,
    ) -> BoxFuture<'t, Result<OntologyGraphsResult, ExecError>> {
        let sync = self.clone();
        Box::pin(async move {
            let target = sync.checked()?;
            sync.sync(store, &target, &sync.load()?).await
        })
    }

    /// Syncs every store of [`LinkedStorage`] that should hold ontologies. Those of a package go to
    /// the stores of its shapes, to those of every shape with a target class in one of its
    /// namespaces, and to the default store, or the ones of the shapes that describe classes and properties
    /// where the program has such shapes.
    ///
    /// A store that fails is listed in the result, and the others go on.
    pub fn run_routed(&self) -> BoxFuture<'static, Result<RoutedOntologyGraphs, ExecError>> {
        self.run_routed_on(LinkedStorage::global())
    }

    /// The same for the stores of this storage.
    pub fn run_routed_on<'t>(
        &self,
        storage: &'t Storage,
    ) -> BoxFuture<'t, Result<RoutedOntologyGraphs, ExecError>> {
        let sync = self.clone();
        Box::pin(async move {
            let target = sync.checked()?;
            sync.sync_routed(storage, &target, &sync.load()?).await
        })
    }

    /// Each package with the stores that [`run_routed_on`](Self::run_routed_on) would write its
    /// ontologies to. Nothing without a default dataset.
    pub fn routes(&self, storage: &Storage) -> Vec<(String, Vec<Arc<dyn Dataset>>)> {
        let Some(default) = storage.get_default_dataset() else { return Vec::new() };
        let registry = self.shapes();
        let shapes = registry.shapes();
        let describes_terms = |shape: &&'static ShapeMeta| {
            let class = shape.target_class();
            // The last two are not among the constants of `owl`.
            let others = ["Restriction", "AnnotationProperty", "Class"].map(owl::ns);
            [rdfs::Class, rdf::Property, owl::ObjectProperty, owl::DatatypeProperty]
                .iter()
                .chain(&others)
                .any(|known| class == Some(known.as_str()))
        };
        let of_terms = match stores_of(storage, shapes.iter().copied().filter(describes_terms)) {
            none if none.is_empty() => vec![default],
            some => some,
        };
        let of_package = |(package, ontologies): (&str, Vec<&Ontology>)| {
            let uses = |shape: &&'static ShapeMeta| {
                let class = shape.target_class().unwrap_or_default();
                ontologies.iter().any(|ontology| {
                    !ontology.namespace().is_empty() && class.starts_with(ontology.namespace())
                })
            };
            let own = registry.package_shapes(package).into_iter();
            let mut found = stores_of(storage, own.chain(shapes.iter().copied().filter(uses)));
            found.extend(of_terms.iter().cloned());
            let datasets = storage.get_datasets().into_iter();
            (package.to_owned(), datasets.filter(|store| has(&found, store)).collect())
        };
        self.with_data().into_iter().map(of_package).collect()
    }

    fn shapes(&self) -> Registry {
        self.registry.clone().unwrap_or_else(registry::current)
    }

    /// The ontologies with data files, by package.
    fn with_data(&self) -> Vec<(&str, Vec<&Ontology>)> {
        let mut packages: BTreeMap<_, (&str, Vec<_>)> = BTreeMap::new();
        for ontology in self.ontologies.iter().filter(|ontology| !ontology.data().is_empty()) {
            let key: Vec<_> = utf16(ontology.package()).collect();
            packages.entry(key).or_insert((ontology.package(), Vec::new())).1.push(ontology);
        }
        packages.into_values().collect()
    }

    /// Where the ontologies belong, once what was asked for makes sense.
    fn checked(&self) -> Result<GraphTarget> {
        let target = match &self.target {
            Some(target) => target.clone(),
            None => GraphTargets::from_env(|name| std::env::var(name).ok())?.ontology_graph,
        };
        match target {
            GraphTarget::Default => Err(Error::shape(
                "The ontologies cannot be kept in the default graph: no query can replace them there. Give each \
                 package its graph, which is what happens when nothing is said, or name one graph for all.",
            )),
            target => Ok(target),
        }
    }

    /// Reads the data of every package. A file that is not Turtle leaves its package out, with a
    /// warning.
    fn load(&self) -> Result<Loaded<'_>> {
        let registry = self.shapes();
        let mut loaded = Loaded { packages: Vec::new(), unreadable: Vec::new() };
        for (name, ontologies) in self.with_data() {
            let files: Vec<_> = ontologies.iter().flat_map(|ontology| ontology.data()).collect();
            let texts: Vec<_> = files.iter().map(|file| &*file.text).collect();
            let hash = sha256::hex(format!("linked-ontology-sync/2\n{}", texts.join("\n")).as_bytes());
            // Where the graph with the shapes of the package is.
            let package = match registry.package_shapes(name).first() {
                Some(shape) => shape.package_iri.clone(),
                None => ontologies[0].package_iri(),
            };
            let graph = format!("{package}/graph/ontology");
            if let Some(other) = loaded.packages.iter().find(|known| known.graph == graph) {
                return Err(Error::shape(format!(
                    "The packages \"{}\" and \"{name}\" both have the graph <{graph}>: each sync would replace the \
                     ontologies of one by those of the other.",
                    other.name
                )));
            }
            let package = PackageData { name, graph, files, hash };
            match triples_of(std::slice::from_ref(&package)) {
                Ok(_) => loaded.packages.push(package),
                Err(error) => {
                    log::warn!("The ontologies of {} are left out of the sync. {error}", printable(name));
                    loaded.unreadable.push(name);
                }
            }
        }
        Ok(loaded)
    }

    async fn sync<T: Target + ?Sized>(
        &self,
        store: &T,
        target: &GraphTarget,
        data: &Loaded<'_>,
    ) -> Result<OntologyGraphsResult, ExecError> {
        let mut run = Run { sync: self, store, data, records: Records::new() };
        let mut result = match target {
            GraphTarget::Shared(graph) => run.shared_graph(graph).await?,
            _ => run.package_graphs().await?,
        };
        for names in [&mut result.written, &mut result.skipped, &mut result.pruned] {
            names.sort_by(|a, b| utf16(a).cmp(utf16(b)));
            names.dedup();
        }
        Ok(OntologyGraphsResult { target: target.clone(), ..result })
    }

    async fn sync_routed(
        &self,
        storage: &Storage,
        target: &GraphTarget,
        data: &Loaded<'_>,
    ) -> Result<RoutedOntologyGraphs, ExecError> {
        let routes = self.routes(storage);
        let default = storage.get_default_dataset();
        let mut result = RoutedOntologyGraphs::default();
        let mut synced = Vec::new();
        for dataset in &storage.get_datasets() {
            let goes_there =
                |name: &str| routes.iter().any(|(package, stores)| package == name && has(stores, dataset));
            let members = Loaded {
                packages: data.packages.iter().filter(|package| goes_there(package.name)).cloned().collect(),
                unreadable: data.unreadable.iter().copied().filter(|name| goes_there(name)).collect(),
            };
            if !members.packages.is_empty() || !members.unreadable.is_empty() {
                match self.sync(dataset, target, &members).await {
                    Ok(done) => result.stores.push((dataset.name(), done)),
                    Err(error) => {
                        result.failed.push((dataset.name(), error));
                        continue;
                    }
                }
            }
            synced.push(dataset.clone());
        }
        if self.keep_moved || *target != GraphTarget::Package {
            return Ok(result);
        }
        let stores_for = |name: &str| routes.iter().find(|(package, _)| package == name);
        let packages = data.packages.iter().map(|package| {
            let stores = stores_for(package.name).map_or(&[][..], |(_, stores)| stores);
            (package.name, package.graph.clone(), stores)
        });
        let places = Places { packages: packages.collect(), only: self.packages.as_ref() };
        for dataset in &synced {
            let is_default = default.as_ref().is_some_and(|default| same(default, dataset));
            if let Err(error) = move_out(&places, dataset, is_default, &mut result).await {
                if !refused_with(&error, GraphQueryCode::UnsupportedQueryKind) {
                    result.failed.push((dataset.name(), error));
                }
            }
        }
        warn_of_leftovers("ontologies", &result.leftovers);
        Ok(result)
    }

    fn is_asked(&self, name: &str) -> bool {
        self.packages.as_ref().is_none_or(|asked| asked.contains(name))
    }
}

/// Drops the graphs of packages that do not go to this store when it is the default one.
async fn move_out(
    places: &Places<'_>,
    dataset: &Arc<dyn Dataset>,
    is_default: bool,
    result: &mut RoutedOntologyGraphs,
) -> Result<(), ExecError> {
    for moved in places.moved(dataset, &read_records(dataset, records_query()?).await?) {
        if is_default {
            OntologyGraph::delete(moved.graph.as_str()).exec_on(dataset).await?;
            result.pruned.push(moved);
        } else {
            result.leftovers.push(moved);
        }
    }
    Ok(())
}

fn records_query() -> Result<Request> {
    OntologyGraph::select(|graph| (graph.package(), graph.content_hash(), graph.package_hashes())).request()
}

/// Where core notes the hash of ontologies that it keeps in the default graph.
const IN_DEFAULT_GRAPH: &str = "https://linked.cm/pkg/core/ontology-sync/default-graph";

/// One sync of one store.
struct Run<'a, T: ?Sized> {
    sync: &'a OntologyGraphSync,
    store: &'a T,
    data: &'a Loaded<'a>,
    records: Records,
}

/// What a sync writes to one graph.
struct Write<'a> {
    graph: &'a str,
    /// The package of a graph that is not shared.
    package: Option<&'a str>,
    sources: Vec<String>,
    package_hashes: Option<Vec<String>>,
    content: Content,
    hash: String,
}

impl<T: Target + ?Sized> Run<'_, T> {
    async fn package_graphs(&mut self) -> Result<OntologyGraphsResult, ExecError> {
        self.read(None).await?;
        let mut result = OntologyGraphsResult::default();
        for package in self.data.packages.iter().filter(|package| self.sync.is_asked(package.name)) {
            if self.is_unchanged(&package.graph, &package.hash) {
                result.skipped.push(package.name.to_owned());
                continue;
            }
            self.write(Write {
                graph: &package.graph,
                package: Some(package.name),
                sources: package.sources(),
                package_hashes: None,
                content: triples_of(std::slice::from_ref(package))?,
                hash: package.hash.clone(),
            })
            .await?;
            result.written.push(package.name.to_owned());
        }
        let unreadable = self.data.unreadable.iter().filter(|name| self.sync.is_asked(name));
        result.skipped.extend(unreadable.map(|name| (*name).to_owned()));

        if self.sync.drop_unregistered && self.sync.packages.is_none() {
            let is_known = |name: &str| self.sync.ontologies.iter().any(|known| known.package() == name);
            for (graph, record) in in_order(&self.records) {
                let Some(package) = &record.package else { continue };
                if !record.is_shared() && !is_known(package) {
                    OntologyGraph::delete(graph.as_str()).exec_on(self.store).await?;
                    result.pruned.push(package.clone());
                }
            }
        }
        Ok(result)
    }

    /// The ontologies of every package in one graph, which is written as a whole.
    async fn shared_graph(&mut self, graph: &str) -> Result<OntologyGraphsResult, ExecError> {
        self.read(Some(graph)).await?;
        let packages = &self.data.packages;
        let unreadable = &self.data.unreadable;
        let names = packages.iter().map(|package| package.name).chain(unreadable.iter().copied());
        let names: Vec<_> = names.filter(|name| self.sync.is_asked(name)).map(str::to_owned).collect();
        let nothing = OntologyGraphsResult { skipped: names.clone(), ..OntologyGraphsResult::default() };
        if !unreadable.is_empty() {
            log::warn!(
                "The ontologies in <{graph}> are not written: without those of {} they would be gone from it.",
                printable(&unreadable.join(", "))
            );
            return Ok(nothing);
        }
        let hashes: Vec<_> = packages.iter().map(PackageData::hash_line).collect();
        let hash = sha256::hex(format!("linked-ontology-shared/1\n{}", hashes.join("\n")).as_bytes());
        if self.is_unchanged(graph, &hash) {
            return Ok(nothing);
        }
        let files = |package: &PackageData<'_>| {
            let sources = package.sources().into_iter();
            sources.map(|file| format!("{}/{file}", package.name)).collect::<Vec<_>>()
        };
        self.write(Write {
            graph,
            package: None,
            sources: packages.iter().flat_map(files).collect(),
            package_hashes: Some(hashes),
            content: triples_of(packages)?,
            hash,
        })
        .await?;
        let before = self.records.get(graph).map(|record| record.package_hashes.as_slice());
        let before = before.unwrap_or_default().iter().filter_map(|line| line.split(' ').next());
        let is_gone = |name: &&str| !name.is_empty() && !packages.iter().any(|known| known.name == *name);
        let pruned = before.filter(is_gone).map(str::to_owned).collect();
        Ok(OntologyGraphsResult { written: names, pruned, ..OntologyGraphsResult::default() })
    }

    fn is_unchanged(&self, graph: &str, hash: &str) -> bool {
        let stored = self.records.get(graph).and_then(|record| record.content_hash.as_deref());
        !self.sync.force && stored == Some(hash)
    }

    async fn write(&mut self, write: Write<'_>) -> Result<(), ExecError> {
        self.try_inference().await?;
        type Fields = <OntologyGraph as Shape>::Fields<OntologyGraph, crate::One>;
        let fields = |record: &Fields| -> Vec<Change> {
            let hashes = write.package_hashes.clone().map(|hashes| record.package_hashes().set(hashes));
            [record.sources().set(write.sources.clone())].into_iter().chain(hashes).collect()
        };
        let replace = OntologyGraph::replace_content(write.graph, write.content.clone())
            .with_content_hash(write.hash.as_str())
            .set(|record| fields(&record));
        if self.records.contains_key(write.graph) {
            replace.exec_on(self.store).await?;
            return Ok(());
        }
        let create = OntologyGraph::create(write.graph)
            .with_content(write.content.clone())
            .with_content_hash(write.hash.as_str())
            .set(|record| {
                let package: Option<Change> = write.package.map(|package| record.package().set(package));
                (package, fields(&record))
            });
        match create.exec_on(self.store).await {
            // Another program made it meanwhile, or something wrote the graph without a record.
            Err(error) if refused_with(&error, GraphQueryCode::GraphExists) => {}
            done => return done.map(drop),
        }
        match replace.exec_on(self.store).await {
            Err(error) if refused_with(&error, GraphQueryCode::GraphNotRegistered) => {}
            done => return done.map(drop),
        }
        NamedGraph::delete(write.graph).exec_on(self.store).await?;
        create.exec_on(self.store).await.map(drop)
    }

    /// Reads the records of the store, and warns of ontologies that another setting left there. They
    /// stay.
    async fn read(&mut self, shared: Option<&str>) -> Result<(), ExecError> {
        self.records = read_records(self.store, records_query()?).await?;
        let noted = OntologySync::select(|sync| sync.ontology_hash()).request()?;
        let noted = rows(self.store.run(noted).await?)?;

        let others = in_order(&self.records);
        let others = others.iter().filter(|(graph, _)| Some(graph.as_str()) != shared);
        let names = |is_one: &dyn Fn(&str, &Record) -> bool| {
            let found = others.clone().filter(|(graph, record)| is_one(graph, record));
            found.map(|(graph, _)| format!("<{}>", printable(graph))).collect::<Vec<_>>().join(", ")
        };
        let mut found = Vec::new();
        let of_packages = names(&|graph, record| {
            shared.is_some() && is_of_package(graph) && record.package.is_some() && !record.is_shared()
        });
        if !of_packages.is_empty() {
            found.push(format!("graphs of packages: {of_packages}"));
        }
        let of_several = names(&|_, record| record.is_shared());
        if !of_several.is_empty() {
            found.push(format!("graphs for several packages: {of_several}"));
        }
        if noted.iter().any(|(id, _)| id == IN_DEFAULT_GRAPH) {
            found.push("ontologies in the default graph".to_owned());
        }
        if !found.is_empty() {
            let place = match shared {
                Some(graph) => format!("in <{graph}>"),
                None => "in a graph for each package".to_owned(),
            };
            log::warn!(
                "Ontologies belong {place}, and the store also has {}. A sync leaves them there: delete them when \
                 the setting changed.",
                found.join("; ")
            );
        }
        Ok(())
    }

    /// Finds out whether the store knows the classes of a node from the graphs of ontologies, and warns
    /// when it does not. Only a store without graph queries is an error.
    async fn try_inference(&self) -> Result<(), ExecError> {
        let store = self.store.store_of(OntologyGraph::shape());
        let tried = || self.sync.tried.lock().unwrap_or_else(PoisonError::into_inner);
        if store.as_ref().is_some_and(|store| tried().contains(store)) {
            return Ok(());
        }
        let root = self.sync.data_root.clone().or_else(|| std::env::var("DATA_ROOT").ok());
        let root = root.unwrap_or_default();
        let root = match root.trim().trim_end_matches('/') {
            "" => "https://linked.cm",
            root => root,
        };
        let what_it_means = "a query for a class misses the nodes of the classes below it, unless the store \
                             infers from the graphs whose record says `feedsHierarchy`";
        let found = Trial::new(root).run(self.store).await;
        if found.is_ok() {
            tried().extend(store);
        }
        match found {
            Ok(Inference::NamedGraphs) => Ok(()),
            Ok(found) => {
                let from = match found {
                    Inference::DefaultGraph => "the default graph only",
                    _ => "nothing",
                };
                log::warn!("The store infers the classes of a node from {from}: {what_it_means}.");
                Ok(())
            }
            Err(error) if refused_with(&error, GraphQueryCode::UnsupportedQueryKind) => {
                Err(ExecError::Unsupported(format!(
                    "Ontologies are kept in named graphs, and this store has no graph queries: {error}"
                )))
            }
            Err(error) => {
                log::warn!(
                    "It is not known what the store infers the classes of a node from ({}). The ontologies are \
                     written, and {what_it_means}.",
                    printable(&error.to_string())
                );
                Ok(())
            }
        }
    }
}

/// What a store knows the classes above that of a node from.
enum Inference {
    NamedGraphs,
    DefaultGraph,
    Nothing,
}

/// The package that the records of trials name. No program registers it.
const TRIAL_PACKAGE: &str = "@_linked/inference-probe";
const TRIAL_GRAPH: &str = "/graph/import/linked-inference-probe-";

/// The superclasses of a class. It has no target class, so an update by id leaves the type of the class
/// alone. No registry has it.
#[derive(linked_core_derive::Shape)]
#[shape(package = "@_linked/core")]
struct ClassAxioms {
    #[property(path = rdfs::subClassOf)]
    sub_class_of: Vec<ClassAxioms>,
}

/// Two graphs and a statement in the default graph, whose names hold letters and digits that no
/// other trial has.
struct Trial {
    token: String,
    graph: String,
    data: String,
}

impl Trial {
    fn new(root: &str) -> Self {
        // Each state has keys of its own, from the random numbers of the system.
        let random = || RandomState::new().build_hasher().finish();
        let token = format!("{:016x}{:04x}", random(), random() & 0xffff);
        let graph = format!("{root}{TRIAL_GRAPH}{token}");
        Trial { data: format!("{graph}-data"), graph, token }
    }

    async fn run<T: Target + ?Sized>(&self, store: &T) -> Result<Inference, ExecError> {
        // One that cannot be done now is done by the next trial.
        let _ = remove_old(store).await;
        let mut in_default_graph = false;
        let found = self.find(store, &mut in_default_graph).await;
        // The graphs are how the next trial finds the statement, when it stays.
        if !in_default_graph || state_subclass(store, &self.token, false).await.is_ok() {
            for graph in [&self.graph, &self.data] {
                let _ = OntologyGraph::delete(graph.as_str()).exec_on(store).await;
            }
        }
        found
    }

    async fn find<T: Target + ?Sized>(
        &self,
        store: &T,
        in_default_graph: &mut bool,
    ) -> Result<Inference, ExecError> {
        let term = |name: &str| trial_term(&self.token, name);
        let line = |subject: &str, predicate: &Iri, object: &str| {
            Content::n_triples(format!("<{subject}> <{predicate}> <{object}> .\n"))
        };
        let instances = format!(
            "<{}> <{type_}> <{}> .\n<{}> <{type_}> <{}> .\n",
            term("named"),
            term("Named"),
            term("default"),
            term("Default"),
            type_ = rdf::type_
        );
        OntologyGraph::create(self.data.as_str())
            .set(|record| (record.package().set(TRIAL_PACKAGE), record.feeds_hierarchy().set(false)))
            .with_content(Content::n_triples(instances))
            .exec_on(store)
            .await?;
        OntologyGraph::create(self.graph.as_str())
            .set(|record| record.package().set(TRIAL_PACKAGE))
            .with_content(line(&term("Named"), &rdfs::subClassOf, sd::NamedGraph.as_str()))
            .exec_on(store)
            .await?;
        if self.is_found(store, "named").await? {
            return Ok(Inference::NamedGraphs);
        }
        let stated = state_subclass(store, &self.token, true).await;
        // One that was refused left nothing to take back.
        *in_default_graph = stated.as_ref().err().is_none_or(ExecError::outcome_unknown);
        stated?;
        Ok(if self.is_found(store, "default").await? { Inference::DefaultGraph } else { Inference::Nothing })
    }

    /// Whether this node is found as one of the class above its own.
    async fn is_found<T: Target + ?Sized>(&self, store: &T, name: &str) -> Result<bool, ExecError> {
        let node = Iri::new(trial_term(&self.token, name));
        NamedGraph::query().for_(node).from(self.data.as_str()).exists().exec_on(store).await
    }
}

fn trial_term(token: &str, name: &str) -> String {
    format!("https://linked.cm/ont/core/inferenceProbe/{token}/{name}")
}

/// States in the default graph that the class of a trial is below that of named graphs, or takes it
/// back. What the store answers does not matter: the class is no node that it knows.
async fn state_subclass<T: Target + ?Sized>(store: &T, token: &str, stated: bool) -> Result<(), ExecError> {
    let update = ClassAxioms::update(|class| match stated {
        true => class.sub_class_of().add(sd::NamedGraph),
        false => class.sub_class_of().remove(sd::NamedGraph),
    });
    store.run(update.for_(Iri::new(trial_term(token, "Default"))).request()?).await.map(drop)
}

/// Removes trials that were left behind, which are those older than five minutes.
async fn remove_old<T: Target + ?Sized>(store: &T) -> Result<(), ExecError> {
    let records = OntologyGraph::select(|graph| (graph.package(), graph.modified())).request()?;
    for (graph, row) in rows(store.run(records).await?)? {
        let Some((_, token)) = graph.split_once(TRIAL_GRAPH) else { continue };
        let token = token.strip_suffix("-data").unwrap_or(token);
        let is_token =
            !token.is_empty() && token.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit());
        if !is_token || text(&row, "package").as_deref() != Some(TRIAL_PACKAGE) || is_recent(&row) {
            continue;
        }
        state_subclass(store, token, false).await?;
        OntologyGraph::delete(graph.as_str()).exec_on(store).await?;
    }
    Ok(())
}

/// Whether a trial may still be running.
fn is_recent(record: &Value) -> bool {
    let modified = text(record, "modified").and_then(|modified| DateTime::parse(&modified).ok());
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis();
    modified.is_some_and(|modified| i128::from(modified.unix_millis()) > now as i128 - 5 * 60 * 1000)
}

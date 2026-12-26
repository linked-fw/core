//! Which dataset a query goes to.

use std::cell::Cell;
use std::collections::HashSet;
use std::future::Future;
use std::sync::{Arc, OnceLock, RwLock};

use serde_json::Value;

use crate::dataset::{check_support, resolve, BoxFuture, Dataset, QueryKind, Request, Target};
use crate::error::Result;
use crate::meta::ShapeMeta;
use crate::query::ExecError;
use crate::registry::{self, Shapes};
use crate::transaction::Transaction;
use crate::warning::warn_loudly;

pub(crate) type Shared = Arc<dyn Dataset>;

/// Datasets by shape, and one for the rest: what [`LinkedStorage`] is for a whole program, as a
/// value of its own.
///
/// A program that serves several tenants has one for each, and tests that run side by side have one
/// each. Copies share their datasets. A query goes there with
/// [`exec_on`](crate::Query::exec_on)`(&storage)`.
#[derive(Clone, Default)]
pub struct Storage(Arc<RwLock<Routes>>);

#[derive(Default)]
struct Routes {
    default: Option<Shared>,
    pins: Vec<(&'static ShapeMeta, Shared)>,
}

impl std::fmt::Debug for Storage {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let routes = self.routes();
        let pins = routes.pins.iter().map(|(shape, dataset)| (shape.name(), dataset.name()));
        f.debug_struct("Storage")
            .field("default", &routes.default.as_ref().map(|dataset| dataset.name()))
            .field("shapes", &pins.collect::<Vec<_>>())
            .finish()
    }
}

pub(crate) fn same(one: &Shared, other: &Shared) -> bool {
    std::ptr::eq(one.place(), other.place())
}

fn none() -> ExecError {
    ExecError::Routing(
        "No dataset is there for this query. Call LinkedStorage::set_default_dataset() first.".to_owned(),
    )
}

/// For every method: on a [`Storage`], and on the one of the program.
macro_rules! both {
    ($($(#[$doc:meta])* pub fn $name:ident$([$generic:ident: $bound:path])?(&$this:ident $(, $arg:ident: $type:ty)*)
        $(-> $answer:ty)? $body:block)*) => {
        impl Storage {
            $($(#[$doc])* pub fn $name$(<$generic: $bound>)?(&$this $(, $arg: $type)*) $(-> $answer)? $body)*
        }

        impl LinkedStorage {
            $($(#[$doc])* pub fn $name$(<$generic: $bound>)?($($arg: $type),*) $(-> $answer)? {
                LinkedStorage::global().$name$(::<$generic>)?($($arg),*)
            })*
        }
    };
}

/// The datasets of the program. A query that is awaited goes to the one for its shape.
///
/// ```
/// use linked_core::{prelude::*, LinkedStorage, RemoteDataset};
/// # #[derive(Shape)] struct Invoice {}
///
/// LinkedStorage::set_default_dataset(RemoteDataset::new("https://data.example.org").with_token("…"));
/// LinkedStorage::set_dataset_for_shapes::<Invoice>(RemoteDataset::new("https://billing.example.org"));
/// ```
///
/// A shape goes where its nearest ancestor with a dataset of its own goes. Without one it goes to
/// the default. Tests and programs with several tenants use a [`Storage`] each instead.
#[derive(Debug)]
pub enum LinkedStorage {}

impl LinkedStorage {
    /// The storage of the program, as a value.
    pub fn global() -> &'static Storage {
        static GLOBAL: OnceLock<Storage> = OnceLock::new();
        GLOBAL.get_or_init(Storage::default)
    }
}

both! {
    /// Sends every query to this dataset, but for the shapes that have one of their own.
    pub fn set_default_dataset(&self, dataset: impl Dataset + 'static) {
        self.write().default = Some(Arc::new(dataset));
    }

    /// Leaves the shapes without a dataset of their own without any.
    pub fn unset_default_dataset(&self) {
        self.write().default = None;
    }

    /// Sends the queries on these shapes, and on the shapes that extend them, to this dataset. One
    /// shape or a tuple: `set_dataset_for_shapes::<(Invoice, Payment)>(billing)`.
    pub fn set_dataset_for_shapes[S: Shapes](&self, dataset: impl Dataset + 'static) {
        self.pin(&S::metas(crate::seal::Seal), Arc::new(dataset));
    }

    /// Takes the dataset of these shapes away.
    pub fn unset_dataset_for_shape[S: Shapes](&self) {
        let ids: HashSet<_> = S::metas(crate::seal::Seal).into_iter().map(|shape| shape.id()).collect();
        self.write().pins.retain(|(shape, _)| !ids.contains(shape.id()));
    }

    /// The dataset for the shapes without one of their own.
    pub fn get_default_dataset(&self) -> Option<Arc<dyn Dataset>> {
        self.routes().default.clone()
    }

    /// Every dataset once, the default first.
    pub fn get_datasets(&self) -> Vec<Arc<dyn Dataset>> {
        let routes = self.routes();
        let mut datasets: Vec<Shared> = Vec::new();
        for dataset in routes.default.iter().chain(routes.pins.iter().map(|(_, dataset)| dataset)) {
            if !datasets.iter().any(|known| same(known, dataset)) {
                datasets.push(dataset.clone());
            }
        }
        datasets
    }

    /// The dataset that queries on a shape go to: that of its nearest ancestor with one of its own,
    /// or the default.
    pub fn get_dataset_for_shape_class(&self, shape: &'static ShapeMeta) -> Option<Arc<dyn Dataset>> {
        let routes = self.routes();
        // By IRI: a shape of a catalog goes where the declared one with its IRI goes.
        let pinned = |iri: &str| {
            let pin = routes.pins.iter().find(|(pin, _)| pin.id() == iri);
            pin.map(|(_, dataset)| dataset.clone())
        };
        let of_shape =
            |shape: &'static ShapeMeta| pinned(&shape.id).or_else(|| pinned(shape.absent_parent.as_deref()?));
        shape.lineage().find_map(of_shape).or_else(|| routes.default.clone())
    }

    /// Opens a transaction. Nothing is sent yet: a store hears of it with the first query that
    /// goes there.
    ///
    /// ```
    /// # use linked_core::{prelude::*, LinkedStorage};
    /// # #[derive(Shape)]
    /// # struct Person { #[property(path = "https://example.org/name")] name: String }
    /// # async fn show() -> Result<(), linked_core::ExecError> {
    /// let tx = LinkedStorage::begin();
    /// Person::delete("https://example.org/moa").exec_on(&tx).await?;
    /// Person::create(|p| p.name().set("Moa")).exec_on(&tx).await?;
    /// tx.commit().await?;
    /// # Ok(()) }
    /// ```
    ///
    /// One that is begun in the function of another is a transaction of its own, and the log warns.
    pub fn begin(&self) -> Transaction {
        if INSIDE.get() == Arc::as_ptr(&self.0) {
            warn_loudly(format_args!(
                "A transaction was begun inside the function of another one. The two are independent: what the inner \
                 one commits stays when the outer one fails. Run the queries in the outer one, with exec_on(&tx)."
            ));
        }
        Transaction::new(self.clone())
    }
}

impl LinkedStorage {
    /// Runs a function in a transaction: commits when it gives `Ok`, takes everything back when it
    /// gives an error, which is passed on.
    ///
    /// ```
    /// # use linked_core::{prelude::*, ExecError, LinkedStorage};
    /// # #[derive(Shape)]
    /// # struct Person { #[property(path = "https://example.org/name")] name: String }
    /// # async fn show() -> Result<(), ExecError> {
    /// LinkedStorage::transaction(|tx| async move {
    ///     Person::delete("https://example.org/moa").exec_on(&tx).await?;
    ///     Person::create(|p| p.name().set("Moa")).exec_on(&tx).await?;
    ///     Ok::<_, ExecError>(())
    /// })
    /// .await?;
    /// # Ok(()) }
    /// ```
    ///
    /// The function may commit or roll back itself. When a query failed and it gives `Ok` all the
    /// same, that is an error, as nothing it wrote is there. When a store may have kept something of it, the
    /// error is a [`TransactionError::Unknown`](crate::TransactionError::Unknown) with the text of the
    /// function's own error, so that [`ExecError::outcome_unknown`] tells.
    pub fn transaction<T, E, F, Fut>(work: F) -> impl Future<Output = Result<T, E>>
    where
        E: From<ExecError> + std::fmt::Display + 'static,
        F: FnOnce(Transaction) -> Fut,
        Fut: Future<Output = Result<T, E>>,
    {
        LinkedStorage::global().transaction(work)
    }
}

impl Storage {
    /// Runs a function in a transaction: commits when it gives `Ok`, takes everything back when it
    /// gives an error. See [`LinkedStorage::transaction`].
    pub async fn transaction<T, E, F, Fut>(&self, work: F) -> Result<T, E>
    where
        E: From<ExecError> + std::fmt::Display + 'static,
        F: FnOnce(Transaction) -> Fut,
        Fut: Future<Output = Result<T, E>>,
    {
        let tx = self.begin();
        let mut working = std::pin::pin!(work(tx.clone()));
        let worked = std::future::poll_fn(|cx| {
            let _here = Inside::enter(self);
            working.as_mut().poll(cx)
        });
        let mut block = Block(Some(&tx));
        let result = tx.finish(worked.await).await;
        block.0 = None;
        result
    }
}

/// Takes a transaction back whose function was dropped or panicked.
struct Block<'t>(Option<&'t Transaction>);

impl Drop for Block<'_> {
    fn drop(&mut self) {
        if let Some(tx) = self.0 {
            tx.abandon();
        }
    }
}

impl Storage {
    fn routes(&self) -> std::sync::RwLockReadGuard<'_, Routes> {
        self.0.read().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn write(&self) -> std::sync::RwLockWriteGuard<'_, Routes> {
        self.0.write().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn pin(&self, shapes: &[&'static ShapeMeta], dataset: Shared) {
        let mut routes = self.write();
        for shape in shapes {
            match routes.pins.iter_mut().find(|(known, _)| known.id() == shape.id()) {
                Some(pin) => *pin = (shape, dataset.clone()),
                None => routes.pins.push((shape, dataset.clone())),
            }
        }
    }

    fn dataset_for(&self, shape: &'static ShapeMeta) -> Result<Shared, ExecError> {
        self.get_dataset_for_shape_class(shape).ok_or_else(none)
    }

    /// Where the records of graphs of a class are.
    fn dataset_for_records(&self, class: Option<&str>) -> Result<Shared, ExecError> {
        let shapes = class.map(|class| registry::current().shapes_for_class(class)).unwrap_or_default();
        match shapes.first() {
            Some(shape) => self.dataset_for(shape),
            None => self.get_default_dataset().ok_or_else(none),
        }
    }

    fn every_dataset(&self) -> Result<Vec<Shared>, ExecError> {
        Some(self.get_datasets()).filter(|datasets| !datasets.is_empty()).ok_or_else(none)
    }

    fn only_dataset(&self, refusal: impl FnOnce(usize) -> String) -> Result<Shared, ExecError> {
        let mut datasets = self.every_dataset()?;
        match (datasets.pop(), datasets.len()) {
            (Some(dataset), 0) => Ok(dataset),
            (_, others) => Err(ExecError::Routing(refusal(others + 1))),
        }
    }

    pub(crate) fn dataset_in_transaction(&self, request: &Request) -> Result<Shared, ExecError> {
        match request.shape() {
            Some(shape) => self.dataset_for(shape),
            None => self.only_dataset(|count| {
                format!(
                    "In a transaction a query without a shape needs a storage with one dataset, and this one has \
                     {count}. Ask through a shape, or send the query to a dataset with exec_on(&dataset)."
                )
            }),
        }
    }

    async fn send(&self, request: Request) -> Result<Value, ExecError> {
        if let Some(answer) = request.answered() {
            return Ok(answer.clone());
        }
        if let Some(shape) = request.shape() {
            return resolve(&*self.dataset_for(shape)?, &request).await;
        }
        match request.kind() {
            QueryKind::Ask => {
                for dataset in self.every_dataset()? {
                    if resolve(&*dataset, &request).await? == Value::Bool(true) {
                        return Ok(Value::Bool(true));
                    }
                }
                Ok(Value::Bool(false))
            }
            QueryKind::Triples if request.record_class().is_none() => {
                let limit = request.limit().unwrap_or(usize::MAX);
                let mut triples = Vec::new();
                for dataset in self.all_that_support(&request)? {
                    if let Value::Array(found) = resolve(&*dataset, &request).await? {
                        triples.extend(found);
                    }
                    if triples.len() >= limit {
                        triples.truncate(limit);
                        break;
                    }
                }
                Ok(Value::Array(triples))
            }
            QueryKind::TriplesTerms => {
                let terms = request.terms();
                let mut found: HashSet<String> = HashSet::new();
                for dataset in self.all_that_support(&request)? {
                    if let Value::Array(more) = resolve(&*dataset, &request).await? {
                        found.extend(more.iter().filter_map(Value::as_str).map(str::to_owned));
                    }
                    if found.len() == terms.len() {
                        break;
                    }
                }
                Ok(terms.into_iter().filter(|term| found.contains(*term)).collect())
            }
            QueryKind::Delete => {
                let only = self.only_dataset(|count| {
                    format!(
                        "A delete without a shape deletes in every graph of one dataset. This storage has {count}, so \
                         it is sent to none: name the dataset with exec_on(&dataset)."
                    )
                })?;
                resolve(&*only, &request).await
            }
            _ => resolve(&*self.dataset_for_records(request.record_class())?, &request).await,
        }
    }

    /// Every dataset, after a check that each can answer: the first ones may have all that is asked,
    /// and a missing feature should not show only when they do not.
    fn all_that_support(&self, request: &Request) -> Result<Vec<Shared>, ExecError> {
        let datasets = self.every_dataset()?;
        for dataset in &datasets {
            check_support(&dataset.name(), dataset.supports(), request)?;
        }
        Ok(datasets)
    }
}

thread_local! {
    /// The storage whose transaction function runs on this thread at the moment.
    static INSIDE: Cell<*const RwLock<Routes>> = const { Cell::new(std::ptr::null()) };
}

/// Marks the time that a transaction function runs. The place of the storage is only compared.
struct Inside(*const RwLock<Routes>);

impl Inside {
    fn enter(storage: &Storage) -> Self {
        Inside(INSIDE.replace(Arc::as_ptr(&storage.0)))
    }
}

impl Drop for Inside {
    fn drop(&mut self) {
        INSIDE.set(self.0);
    }
}

impl Target for Storage {
    fn run(&self, request: Request) -> BoxFuture<'_, Result<Value, ExecError>> {
        if INSIDE.get() == Arc::as_ptr(&self.0) && request.kind().is_write() {
            if let Some(shape) = request.shape() {
                warn_loudly(format_args!(
                    "A write of {} in a transaction function goes to the storage and not to the transaction, so it \
                     stays when the transaction fails. Send it with exec_on(&tx).",
                    shape.name()
                ));
            }
        }
        Box::pin(self.send(request))
    }
    fn store_of(&self, shape: &'static ShapeMeta) -> Option<(usize, String)> {
        self.get_dataset_for_shape_class(shape)?.store_of(shape)
    }
}

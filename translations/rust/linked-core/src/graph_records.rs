//! What the syncs of whole graphs share: the records of the graphs of a store, and those of packages
//! that go to another store now.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

use crate::dataset::{Dataset, GraphQueryCode, GraphQueryError, Request, Target};
use crate::meta::ShapeMeta;
use crate::query::ExecError;
use crate::registry::utf16;
use crate::storage::{same, Storage};
use crate::sync::{rows, text};
use crate::Iri;

/// The graph of a package in a store that it does not go to.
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

/// The stores that the data of these shapes goes to, in the order of the storage.
pub(crate) fn stores_of(
    storage: &Storage,
    shapes: impl Iterator<Item = &'static ShapeMeta>,
) -> Vec<Arc<dyn Dataset>> {
    let found: Vec<_> = shapes.filter_map(|shape| storage.get_dataset_for_shape_class(shape)).collect();
    storage.get_datasets().into_iter().filter(|store| has(&found, store)).collect()
}

pub(crate) fn has(stores: &[Arc<dyn Dataset>], store: &Arc<dyn Dataset>) -> bool {
    stores.iter().any(|known| same(known, store))
}

pub(crate) fn refused_with(error: &ExecError, code: GraphQueryCode) -> bool {
    error.dataset_error::<GraphQueryError>().is_some_and(|refused| refused.code() == code)
}

/// What the store says of one of its graphs.
#[derive(Default)]
pub(crate) struct Record {
    pub package: Option<String>,
    pub content_hash: Option<String>,
    pub package_hashes: Vec<String>,
}

impl Record {
    /// Whether the graph holds what belongs to several packages.
    pub fn is_shared(&self) -> bool {
        !self.package_hashes.is_empty()
    }
}

pub(crate) type Records = BTreeMap<String, Record>;

/// In the order of the contract, which is not that of Rust for every text.
pub(crate) fn in_order(records: &Records) -> Vec<(&String, &Record)> {
    let mut records: Vec<_> = records.iter().collect();
    records.sort_by(|(a, _), (b, _)| utf16(a).cmp(utf16(b)));
    records
}

/// The records that a select of `package`, `contentHash` and `packageHashes` finds.
pub(crate) async fn read_records<T: Target + ?Sized>(
    store: &T,
    select: Request,
) -> Result<Records, ExecError> {
    let records = rows(store.run(select).await?)?.into_iter().map(|(id, row)| {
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

/// Where the graphs of a routed sync belong.
pub(crate) struct Places<'a> {
    /// Every package that has a graph, with that graph and the stores it goes to.
    pub packages: Vec<(&'a str, String, &'a [Arc<dyn Dataset>])>,
    /// The packages of this sync, when they are not all.
    pub only: Option<&'a BTreeSet<String>>,
}

impl Places<'_> {
    /// The graphs in this store of packages that do not go there.
    pub fn moved(&self, dataset: &Arc<dyn Dataset>, records: &Records) -> Vec<MovedGraph> {
        let of_package = |(graph, record): (&String, &Record)| {
            let package = record.package.as_ref().filter(|_| !record.is_shared())?;
            let (_, own, stores) = self.packages.iter().find(|(name, ..)| name == package)?;
            let asked = self.only.is_none_or(|only| only.contains(package));
            (asked && graph == own && !has(stores, dataset)).then(|| MovedGraph {
                dataset: dataset.name(),
                package: package.clone(),
                graph: Iri::new(graph.as_str()),
            })
        };
        in_order(records).into_iter().filter_map(of_package).collect()
    }
}

/// Says which graphs a sync found in a store that they do not go to any more, and left there.
pub(crate) fn warn_of_leftovers(what: &str, leftovers: &[MovedGraph]) {
    if leftovers.is_empty() {
        return;
    }
    let graphs: Vec<_> = leftovers
        .iter()
        .map(|left| format!("<{}> ({}) in {}", left.graph, left.package, left.dataset))
        .collect();
    log::warn!(
        "The {what} in these graphs go to another store now, and a sync drops such graphs from the default \
         store alone: {}. Drop them by hand once no other app reads them there.",
        graphs.join("; ")
    );
}

//! Shapes as structs, and typed queries on linked data written as DSL-JSON.
//!
//! ```
//! use linked_core::prelude::*;
//!
//! #[derive(Shape)]
//! #[shape(target_class = "https://example.org/Person")]
//! struct Person {
//!     #[property(path = "https://example.org/name")]
//!     name: Option<String>,
//!     #[property(path = "https://example.org/friends")]
//!     friends: Vec<Person>,
//! }
//!
//! # fn main() -> Result<(), linked_core::Error> {
//! let query = Person::select(|p| (p.name(), p.friends().name()))
//!     .where_(|p| p.friends().some(|f| f.name().equals("Moa")) & p.name().starts_with("S"))
//!     .order_by(|p| p.name())
//!     .limit(20);
//!
//! let json: String = query.to_json()?;
//! # let _ = json;
//! # Ok(())
//! # }
//! ```
//!
//! | To | Look at |
//! | --- | --- |
//! | declare shapes | [`derive@Shape`], [`FieldType`], [`Package`], [`path`] |
//! | read | [`Queries`], [`Select`], [`FieldSet`], [`Triples`] |
//! | write | [`Mutations`], [`GraphShape`] |
//! | compute and compare | [`expr`], [`Prop`], [`Node`] |
//! | send | [`Query`], [`LinkedStorage`], [`Dataset`], [`RemoteDataset`], [`Transaction`] |
//! | name the datasets in a file | [`parse_datasets_config`], [`load_stores`] |
//! | work with shapes as data | [`registry`], [`ShapeMeta`], [`ShapeData`], [`Turtle`] |
//! | read shapes at run time | [`ShapeCatalog`], [`dynamic`] |
//! | keep the shapes and the ontologies of a store up to date | [`ShapeGraphSync`], `OntologyGraphSync` with the feature `ontology-sync`, [`sync`] for each shape by itself |
#![cfg_attr(docsrs, feature(doc_cfg))]

// The derive writes `::linked_core::…`, inside this crate as well.
extern crate self as linked_core;

mod answer;
mod ast;
mod builtin;
mod caller;
mod canonical;
mod catalog;
mod config;
mod dataset;
mod date;
mod depth;
pub mod dynamic;
mod empty_loops;
mod encode;
mod error;
pub mod expr;
mod extension;
mod field_type;
mod fieldset;
pub mod graph;
mod graph_records;
mod group;
mod handle;
mod ignore_case;
mod iri;
mod json;
mod literal;
mod meta;
mod mutation;
pub mod ontologies;
mod ontology;
#[cfg(feature = "ontology-sync")]
mod ontology_graphs;
mod package;
pub mod path;
mod prefix;
mod query;
pub mod registry;
#[cfg(feature = "remote")]
mod remote;
mod seal;
mod select;
mod selection;
mod sha256;
mod shape;
mod shape_data;
mod shape_graphs;
mod shape_json;
pub mod shapes;
mod storage;
pub mod sync;
mod transaction;
#[cfg(feature = "ontology-sync")]
mod triple_text;
mod triples;
mod turtle;
mod validate;
mod warning;

pub use answer::{Misfit, Row, Stored, Written};
pub use builtin::{
    Anything, ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, OntologySync, RdfList, Resource,
    ShapesGraph,
};
pub use catalog::ShapeCatalog;
pub use config::{
    load_stores, parse_datasets_config, DatasetsConfig, GraphTarget, GraphTargets, StoreLoader, Stores,
};
pub use dataset::{
    Answer, BoxFuture, Dataset, DatasetError, GraphQueryCode, GraphQueryError, QueryFeature, QueryKind,
    Request, Target, UnresolvedContextError,
};
pub use date::{Date, DateTime, InvalidDate};
pub use depth::MAX_DEPTH;
pub use dynamic::Dynamic;
pub use error::{Error, ErrorKind};
pub use expr::Expr;
pub use extension::{Definition, Extension, Function};
pub use field_type::{FieldType, List, ListMember, ValueType};
pub use fieldset::{nested, shared, FieldItem, FieldItems, FieldSet, Nested, Shared};
pub use graph::{GraphResult, GraphShape};
pub use graph_records::MovedGraph;
pub use group::GroupedSelect;
pub use handle::{Cardinality, Context, Count, Exists, ListProp, Many, Node, One, Optional, Prop, Single};
pub use iri::{iri, GraphNames, Iri, NodeId, NodeIds};
pub use linked_core_derive::{ontology, Literal, Shape};
pub use literal::{Literal, TypedLiteral};
pub use meta::{Constant, NodeKind, Pattern, PropertyMeta, ShapeMeta};
pub use mutation::{
    rdf_list, rdf_list_at, Change, Changes, Create, Delete, DeleteResponse, Literals, Mutations, NodeData,
    NodeValue, Nodes, OneOrMore, Storable, Update, Upsert, Values,
};
pub use ontology::{
    create_name_space, get_registered_ontologies, register_ontologies, suggested_prefixes, DataFile,
    Ontology, SuggestedPrefix,
};
#[cfg(feature = "ontology-sync")]
pub use ontology_graphs::{sync_ontologies, OntologyGraphSync, OntologyGraphsResult, RoutedOntologyGraphs};
pub use package::Package;
pub use path::Path;
pub use prefix::{Prefix, PrefixMap};
pub use query::{ExecError, Query, ShapeQuery};
pub use registry::{Registry, RuntimeShape, Shapes};
#[cfg(feature = "remote")]
pub use remote::{RemoteDataset, RemoteDatasetError, UserToken, UserTokenRequest};
pub use select::{AskQuery, CountQuery, Exclusion, Paths, Select, SortKeys};
pub use selection::{Card, Field, NodeRow, Selectable, Selection, ShapeRow, SubSelect};
/// The JSON of an answer.
pub use serde_json::Value;
pub use shape::{AsNode, Handle, Queries, Shape};
pub use shape_data::{PropertyData, ShapeData};
pub use shape_graphs::{AppGraph, RoutedShapeGraphs, ShapeGraphRoutes, ShapeGraphSync, ShapeGraphsResult};
pub use storage::{LinkedStorage, Storage};
pub use sync::{Orphans, ShapeSync, SyncTask};
pub use transaction::{Transaction, TransactionError, TransactionState};
pub use triples::{Term, Triple, Triples, TriplesTerms};
pub use turtle::Turtle;

/// The version of the wire that [`Query::to_json`] writes.
pub const WIRE_VERSION: &str = "1.11";

/// What a file with shapes or queries needs: `use linked_core::prelude::*;`.
pub mod prelude {
    pub use crate::graph::GraphShape;
    pub use crate::iri::iri;
    pub use crate::mutation::Mutations;
    pub use crate::query::{Query, ShapeQuery};
    pub use crate::selection::Selectable;
    pub use crate::shape::Queries;
    pub use crate::{fields, Shape};
}

/// What the derive writes calls to. Not for use by hand.
#[doc(hidden)]
pub mod __private {
    pub use crate::ast::Ast;
    pub use crate::canonical::Canonical;
    pub use crate::field_type::FieldType;
    pub use crate::handle::Trail;
    pub use crate::meta::{FieldSpec, PropertyDef, ShapeDef, ShapeMeta, ValueSpec};
    pub use crate::mutation::Data;
    pub use crate::package::Package;
    pub use crate::package::{no_package, package};
    pub use crate::seal::Seal;
    pub use crate::selection::structured;
    pub use std::sync::OnceLock;

    use crate::answer::FromAnswer;
    use crate::handle::{Cardinality, Node, Prop};
    use crate::shape::Handle;
    use crate::{Literal, TypedLiteral};

    /// The name of a field without the `r#` of a word that is a keyword.
    pub fn label(name: &'static str) -> &'static str {
        name.strip_prefix("r#").unwrap_or(name)
    }

    /// A value of a type with its own datatype.
    pub fn literal_ast<T: Literal + std::fmt::Display>(value: &T) -> Ast {
        let datatype = T::datatype().map(String::from).unwrap_or_default();
        Ast::Typed { text: value.to_string(), datatype }
    }

    pub fn literal_data<T: Literal>(value: &T) -> Data {
        Data::Value(value.literal_ast())
    }

    pub fn of_literal<T: Literal + std::str::FromStr>(literal: &TypedLiteral) -> Option<T> {
        let fits = T::datatype().is_some_and(|datatype| datatype == *literal.datatype());
        fits.then(|| literal.text().parse().ok()).flatten()
    }

    pub fn literal_value<T: Literal>() -> ValueSpec {
        ValueSpec::literal(T::datatype())
    }

    pub fn literal_handle<T: Literal, C>(trail: Trail) -> Prop<T, C> {
        Prop::new(trail)
    }

    /// The value of a property in a row that was checked.
    pub fn property<F: FieldType>(row: &crate::Value, label: &str) -> Result<F::Answer, crate::Misfit> {
        let values = crate::answer::inside(row, label).into_iter().map(F::Value::from_answer);
        values.collect::<Result<_, _>>().and_then(F::read).map_err(|misfit| misfit.inside(label))
    }

    /// Whatever stands for a path, as one.
    pub fn to_path(path: impl Into<crate::Path>) -> crate::Path {
        path.into()
    }

    /// The handle on the node at the end of a path.
    pub fn handle<S, C, H: Handle<S, C>>(trail: Trail) -> H {
        H::wrap(Node::new(trail))
    }

    /// The handle of the property that `shape` declares at `index`.
    pub fn step<F: FieldType, S, C: Cardinality>(
        node: &Node<S, C>,
        shape: &'static ShapeMeta,
        index: usize,
    ) -> F::Handle<C> {
        F::handle(node.trail.step(&shape.properties()[index], F::reads_as()))
    }
}

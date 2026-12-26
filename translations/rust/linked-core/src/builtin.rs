//! Shapes the library declares itself: the root every shape extends, lists, and the records of
//! named graphs. Those that describe shapes are in [`shapes`](crate::shapes).

use std::collections::BTreeMap;
use std::sync::{Mutex, OnceLock, PoisonError};

use crate::dynamic::Dynamic;
use crate::expr::kind;
use crate::handle::{Cardinality, Node, Prop};
use crate::iri::Iri;
use crate::iri::{NodeId, NodeIds};
use crate::meta::{FieldSpec, Link, PropertyDef, PropertyMeta, ShapeDef, ShapeMeta, ValueSpec};
use crate::mutation::Delete;
use crate::ontologies::{linked_core, prov, rdf, rdfs, sd, xsd};
use crate::package::Package;
use crate::select::{AskQuery, Select};
use crate::selection::NodeRow;
use crate::shape::Shape;
use crate::shapes::{NodeShape, PathList, PathNode, PropertyGroup, PropertyShape};

pub(crate) const CORE: Package<'static> = Package::new("@_linked/core");
crate::ontology! {
    mod dcterms = "http://purl.org/dc/terms/" { modified, source }
}

pub(crate) const ROOT_ID: &str = "https://linked.cm/shape/core/Shape";

/// Any node, whatever its shape: the type of a property that points to nodes the shape says
/// nothing more about. [`as_`](Node::as_) reads it as a shape.
///
/// ```
/// # use linked_core::{prelude::*, Resource};
/// let known = Resource::exists("https://example.org/moa");
/// let gone = Resource::delete(["https://example.org/moa"]);
/// # known.to_json().unwrap(); gone.to_json().unwrap();
/// ```
#[derive(Clone, Copy, Debug)]
pub enum Resource {}

/// Any node or literal: the type of a property without a declared kind of value.
#[derive(Clone, Copy, Debug)]
pub enum Anything {}

impl<C: Cardinality> Node<Anything, C> {
    /// The values that are literals, to compare them: `note.sources().literal().equals("field notes")`.
    /// A property of [`Anything`] reads as nodes, and compares with nodes, without it.
    pub fn literal(&self) -> Prop<kind::Any, C> {
        Prop::new(self.trail.clone())
    }
}

impl Resource {
    /// Asks whether anything is known about this node.
    pub fn exists(node: impl Into<NodeId>) -> AskQuery {
        Select::<()>::on(root()).for_(node).exists().any_shape()
    }

    /// Deletes these nodes, whatever their shape.
    pub fn delete(nodes: impl NodeIds) -> Delete<Resource> {
        Delete::any_shape(nodes)
    }
}

macro_rules! root_shapes {
    ($($type:ty, $row:ty, $id:ty;)*) => {$(
        impl Shape for $type {
            type Row = $row;
            type Id = $id;
            type Fields<S: Shape, C: Cardinality> = Node<S, C>;
            fn shape() -> &'static ShapeMeta {
                root()
            }
        }
    )*};
}
root_shapes! {
    Resource, NodeRow, Iri;
    Anything, NodeRow, crate::Value;
    Dynamic, crate::Value, Iri;
}

fn many_nodes() -> FieldSpec {
    FieldSpec { value: ValueSpec::shape(root), min_count: None, max_count: None, list: false }
}

/// The shape that every other shape extends.
pub(crate) fn root() -> &'static ShapeMeta {
    static ROOT: OnceLock<ShapeMeta> = OnceLock::new();
    ROOT.get_or_init(|| {
        let text =
            FieldSpec { value: ValueSpec::literal(None), min_count: None, max_count: Some(1), list: false };
        ShapeDef::new("Shape", CORE, root)
            .built_in()
            .property(PropertyDef::new("label", rdfs::label, text))
            .property(PropertyDef::new("type", rdf::type_, many_nodes()))
            .build()
    })
}

/// `label` or `type` of the root.
pub(crate) fn root_property(label: &str) -> &'static PropertyMeta {
    let properties = root().properties();
    properties.iter().find(|property| property.label() == label).unwrap_or(&properties[0])
}

/// The property `$type`, which every shape has for queries only.
pub(crate) fn types_property() -> &'static PropertyMeta {
    static TYPES: OnceLock<PropertyMeta> = OnceLock::new();
    TYPES.get_or_init(|| PropertyMeta {
        id: format!("{ROOT_ID}.$type"),
        label: "$type".to_owned(),
        value_shape: None,
        ..root_property("type").clone()
    })
}

/// The step to all nodes of a shape, which no property leads to.
pub(crate) fn match_step(shape: &'static ShapeMeta) -> &'static PropertyMeta {
    static STEPS: Mutex<BTreeMap<usize, &'static PropertyMeta>> = Mutex::new(BTreeMap::new());
    let mut steps = STEPS.lock().unwrap_or_else(PoisonError::into_inner);
    steps.entry(std::ptr::from_ref(shape) as usize).or_insert_with(|| {
        Box::leak(Box::new(PropertyMeta {
            id: format!("{MATCH}{})", shape.id()),
            label: format!("{MATCH}{})", shape.name()),
            value_shape: Some(Link::Known(shape)),
            ..root_property("type").clone()
        }))
    })
}

const MATCH: &str = "match(";

pub(crate) fn is_match(property: &PropertyMeta) -> bool {
    property.id().starts_with(MATCH)
}

pub(crate) fn list() -> &'static ShapeMeta {
    RdfList::shape()
}

/// In the order that every library of this family registers them.
pub(crate) fn shapes() -> [&'static ShapeMeta; 13] {
    [
        root(),
        NodeShape::shape(),
        PropertyShape::shape(),
        list(),
        PathNode::shape(),
        PathList::shape(),
        PropertyGroup::shape(),
        OntologySync::shape(),
        NamedGraph::shape(),
        OntologyGraph::shape(),
        ShapesGraph::shape(),
        ComponentsGraph::shape(),
        DraftGraph::shape(),
    ]
}

/// One cell of an `rdf:List`. Properties of the type [`List`](crate::List) are the usual way to
/// lists; [`rdf_list`](crate::rdf_list) makes cells by hand.
#[derive(linked_core_derive::Shape)]
#[shape(name = "List", package = CORE, target_class = rdf::List, built_in)]
pub struct RdfList {
    #[property(path = rdf::first)]
    first: Option<Anything>,
    #[property(path = rdf::rest, contains)]
    rest: Option<Box<RdfList>>,
}

/// The hash of the ontology that was last written to the default graph.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = linked_core::OntologySync,
    description = "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    built_in
)]
pub struct OntologySync {
    #[property(path = linked_core::ontologyHash, datatype = xsd::string)]
    ontology_hash: Option<String>,
}

/// The record of a named graph in the graph registry.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = sd::NamedGraph,
    description = "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    built_in,
    graph
)]
pub struct NamedGraph {
    #[property(path = sd::name)]
    name: Option<Resource>,
    #[property(path = linked_core::contentHash, datatype = xsd::string)]
    content_hash: Option<String>,
    #[property(path = linked_core::feedsHierarchy)]
    feeds_hierarchy: Option<bool>,
    #[property(path = dcterms::modified)]
    modified: Option<crate::DateTime>,
    #[property(path = dcterms::source, datatype = xsd::string)]
    sources: Vec<String>,
    #[property(path = prov::wasAttributedTo)]
    attributed_to: Option<Resource>,
}

/// The record of the graph that holds the ontology of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = linked_core::OntologyGraph,
    description = "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    built_in,
    graph
)]
pub struct OntologyGraph {
    #[property(path = linked_core::package, datatype = xsd::string)]
    package: Option<String>,
    #[property(path = linked_core::version, datatype = xsd::string)]
    version: Option<String>,
    #[property(path = linked_core::packageHash, datatype = xsd::string)]
    package_hashes: Vec<String>,
}

/// The record of the graph that holds the shapes of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = linked_core::ShapesGraph,
    description = "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    built_in,
    graph
)]
pub struct ShapesGraph {
    #[property(path = linked_core::package, datatype = xsd::string)]
    package: Option<String>,
    #[property(path = linked_core::version, datatype = xsd::string)]
    version: Option<String>,
    #[property(path = linked_core::packageHash, datatype = xsd::string)]
    package_hashes: Vec<String>,
}

/// The record of the graph that holds the component index of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = linked_core::ComponentsGraph,
    description = "The registry record of a package's component index graph. (graph registry, components graph)",
    built_in,
    graph
)]
pub struct ComponentsGraph {
    #[property(path = linked_core::package, datatype = xsd::string)]
    package: Option<String>,
    #[property(path = linked_core::version, datatype = xsd::string)]
    version: Option<String>,
    #[property(path = linked_core::commit, datatype = xsd::string)]
    commit: Option<String>,
}

/// The record of a draft graph that a dataset owns.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = linked_core::DraftGraph,
    description = "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    built_in,
    graph
)]
pub struct DraftGraph {}

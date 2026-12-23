//! Shapes the library declares itself: the root every shape extends, lists, and the records of
//! named graphs. Those that describe shapes are in [`shacl`](crate::shacl).

use std::sync::OnceLock;

use crate::dynamic::Dynamic;
use crate::expr::kind;
use crate::handle::{Cardinality, Node, Prop};
use crate::iri::{iri, xsd, NodeId, NodeIds};
use crate::meta::{FieldSpec, PropertyDef, PropertyMeta, ShapeDef, ShapeMeta, ValueSpec};
use crate::mutation::Delete;
use crate::package::Package;
use crate::select::{AskQuery, Select};
use crate::shacl::{NodeShape, PathList, PathNode, PropertyGroup, PropertyShape};
use crate::shape::Shape;

pub(crate) const CORE: Package<'static> = Package::new("@_linked/core");
pub(crate) const ROOT_ID: &str = "https://linked.cm/shape/core/Shape";

/// Any node, whatever its shape: the type of a property that points to nodes the shape says
/// nothing more about. [`cast`](Node::cast) reads it as a shape.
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
    /// The values that are literals, to compare them: `note.sources().literal().eq("field notes")`.
    /// A property of [`Anything`] reads as nodes, and compares with nodes, without it.
    pub fn literal(&self) -> Prop<kind::Any, C> {
        Prop::new(self.trail.clone())
    }
}

impl Resource {
    /// Asks whether anything is known about this node.
    pub fn exists(node: impl Into<NodeId>) -> AskQuery {
        Select::<()>::on(root()).for_node(node).exists().any_shape()
    }

    /// Deletes these nodes, whatever their shape.
    pub fn delete(nodes: impl NodeIds) -> Delete<Resource> {
        Delete::any_shape(nodes)
    }
}

macro_rules! root_shapes {
    ($($type:ty)*) => {$(
        impl Shape for $type {
            type Fields<S: Shape, C: Cardinality> = Node<S, C>;
            fn shape() -> &'static ShapeMeta {
                root()
            }
        }
    )*};
}
root_shapes!(Resource Anything Dynamic);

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
            .property(PropertyDef::new("label", iri("http://www.w3.org/2000/01/rdf-schema#label"), text))
            .property(PropertyDef::new("type", iri(TYPE), many_nodes()))
            .build()
    })
}

const TYPE: &str = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";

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
#[shape(name = "List", package = CORE, target_class = "rdf:List", built_in)]
pub struct RdfList {
    #[property(path = iri("http://www.w3.org/1999/02/22-rdf-syntax-ns#first"))]
    first: Option<Anything>,
    #[property(path = iri("http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"), contains)]
    rest: Option<Box<RdfList>>,
}

/// The hash of the ontology that was last written to the default graph.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = "https://linked.cm/ont/core/OntologySync",
    description = "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    built_in
)]
pub struct OntologySync {
    #[property(path = iri("https://linked.cm/ont/core/ontologyHash"), datatype = xsd::STRING)]
    ontology_hash: Option<String>,
}

/// The record of a named graph in the graph registry.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = "http://www.w3.org/ns/sparql-service-description#NamedGraph",
    description = "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    built_in,
    graph
)]
pub struct NamedGraph {
    #[property(path = iri("http://www.w3.org/ns/sparql-service-description#name"))]
    name: Option<Resource>,
    #[property(path = iri("https://linked.cm/ont/core/contentHash"), datatype = xsd::STRING)]
    content_hash: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/feedsHierarchy"))]
    feeds_hierarchy: Option<bool>,
    #[property(path = iri("http://purl.org/dc/terms/modified"))]
    modified: Option<crate::DateTime>,
    #[property(path = iri("http://purl.org/dc/terms/source"), datatype = xsd::STRING)]
    sources: Vec<String>,
    #[property(path = iri("http://www.w3.org/ns/prov#wasAttributedTo"))]
    attributed_to: Option<Resource>,
}

/// The record of the graph that holds the ontology of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = "https://linked.cm/ont/core/OntologyGraph",
    description = "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    built_in,
    graph
)]
pub struct OntologyGraph {
    #[property(path = iri("https://linked.cm/ont/core/package"), datatype = xsd::STRING)]
    package: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/version"), datatype = xsd::STRING)]
    version: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/packageHash"), datatype = xsd::STRING)]
    package_hashes: Vec<String>,
}

/// The record of the graph that holds the shapes of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = "https://linked.cm/ont/core/ShapesGraph",
    description = "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    built_in,
    graph
)]
pub struct ShapesGraph {
    #[property(path = iri("https://linked.cm/ont/core/package"), datatype = xsd::STRING)]
    package: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/version"), datatype = xsd::STRING)]
    version: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/packageHash"), datatype = xsd::STRING)]
    package_hashes: Vec<String>,
}

/// The record of the graph that holds the component index of a package.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = "https://linked.cm/ont/core/ComponentsGraph",
    description = "The registry record of a package's component index graph. (graph registry, components graph)",
    built_in,
    graph
)]
pub struct ComponentsGraph {
    #[property(path = iri("https://linked.cm/ont/core/package"), datatype = xsd::STRING)]
    package: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/version"), datatype = xsd::STRING)]
    version: Option<String>,
    #[property(path = iri("https://linked.cm/ont/core/commit"), datatype = xsd::STRING)]
    commit: Option<String>,
}

/// The record of a draft graph that a dataset owns.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    extends = NamedGraph,
    target_class = "https://linked.cm/ont/core/DraftGraph",
    description = "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    built_in,
    graph
)]
pub struct DraftGraph {}

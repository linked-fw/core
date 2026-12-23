//! The shapes that shapes are stored as: SHACL, with a few terms of this library.
//!
//! [Syncing](crate::sync) writes them. They are shapes like any other, so what is stored can be
//! read with a query:
//!
//! ```
//! use linked_core::{prelude::*, shacl::NodeShape};
//!
//! let stored = NodeShape::select(|s| (s.target_class(), s.properties().select(|p| (p.label(), p.path()))));
//! # stored.to_json().unwrap();
//! ```

use crate::builtin::{Anything, RdfList, Resource, CORE};
use crate::expr::kind;
use crate::field_type::{List, ValueType};
use crate::handle::{Cardinality, Node, Prop, Trail};
use crate::iri::{iri, xsd, Iri};
use crate::meta::ValueSpec;
use crate::mutation::{Literals, Nodes};

fn sh(name: &str) -> Iri {
    iri(format!("http://www.w3.org/ns/shacl#{name}"))
}

fn core(name: &str) -> Iri {
    iri(format!("https://linked.cm/ont/core/{name}"))
}

fn rdf(name: &str) -> Iri {
    iri(format!("http://www.w3.org/1999/02/22-rdf-syntax-ns#{name}"))
}

fn rdfs(name: &str) -> Iri {
    iri(format!("http://www.w3.org/2000/01/rdf-schema#{name}"))
}

/// Any node, declared as a node of the root shape.
#[doc(hidden)]
#[derive(Clone, Copy, Debug)]
pub enum AnyNode {}

impl ValueType for AnyNode {
    type Handle<C: Cardinality> = Node<Resource, C>;
    type Slot = Nodes<Resource>;
    fn value() -> ValueSpec {
        ValueSpec::shape(crate::builtin::root)
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        Node::new(trail)
    }
}

/// A literal of any datatype.
#[doc(hidden)]
#[derive(Clone, Copy, Debug)]
pub enum AnyLiteral {}

impl ValueType for AnyLiteral {
    type Handle<C: Cardinality> = Prop<kind::Any, C>;
    type Slot = Literals<kind::Any>;
    fn value() -> ValueSpec {
        ValueSpec::literal(None)
    }
    fn handle<C: Cardinality>(trail: Trail) -> Self::Handle<C> {
        Prop::new(trail)
    }
}

/// A stored shape.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = sh("NodeShape"),
    description = "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    built_in
)]
pub struct NodeShape {
    #[property(path = sh("property"), contains)]
    properties: Vec<PropertyShape>,
    #[property(path = rdfs("comment"))]
    description: Option<String>,
    #[property(path = rdf("type"))]
    r#type: Option<AnyNode>,
    #[property(path = sh("targetClass"))]
    target_class: Option<AnyNode>,
    #[property(path = sh("targetNode"))]
    target_node: Vec<AnyNode>,
    #[property(path = core("isExtending"))]
    extends: Vec<NodeShape>,
    #[property(path = sh("closed"))]
    closed: Option<bool>,
    #[property(path = sh("ignoredProperties"))]
    ignored_properties: List<Resource>,
    #[property(path = core("dependent"))]
    dependent: Option<bool>,
    #[property(path = core("sharedTargetClass"))]
    shared_target_class: Option<bool>,
    #[property(path = sh("targetObjectsOf"))]
    target_objects_of: Vec<AnyNode>,
    #[property(path = core("generated"))]
    generated: Option<bool>,
    #[property(path = core("generatedShape"), contains)]
    generated_shapes: Vec<NodeShape>,
    #[property(path = core("shapeHash"), datatype = xsd::STRING)]
    shape_hash: Option<String>,
    #[property(path = sh("class"))]
    class: Option<AnyNode>,
    #[property(path = sh("or"), node_kind = BlankNodeOrIri)]
    or_shapes: Option<Resource>,
    #[property(path = sh("name"))]
    name: Option<String>,
    #[property(path = sh("targetSubjectsOf"))]
    target_subjects_of: Vec<AnyNode>,
    #[property(path = sh("deactivated"))]
    deactivated: Option<bool>,
    #[property(path = sh("message"))]
    message: Vec<String>,
    #[property(path = sh("severity"))]
    severity: Option<AnyNode>,
    #[property(path = sh("and"), node_kind = BlankNodeOrIri)]
    and_shapes: Option<Resource>,
    #[property(path = sh("xone"), node_kind = BlankNodeOrIri)]
    xone_shapes: Option<Resource>,
    #[property(path = sh("not"))]
    not_shape: Option<Box<NodeShape>>,
}

/// A property of a stored shape.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = sh("PropertyShape"),
    description = "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    built_in
)]
pub struct PropertyShape {
    #[property(path = sh("path"), node_kind = BlankNodeOrIri)]
    path: Option<Resource>,
    #[property(path = sh("node"))]
    value_shape: Option<NodeShape>,
    #[property(path = sh("nodeKind"))]
    node_kind: Option<AnyNode>,
    #[property(path = sh("datatype"))]
    datatype: Option<AnyNode>,
    #[property(path = sh("maxCount"))]
    max_count: Option<i32>,
    #[property(path = sh("minCount"))]
    min_count: Option<i32>,
    #[property(path = sh("name"))]
    name: Option<String>,
    #[property(path = sh("description"))]
    description: Option<String>,
    #[property(path = sh("class"))]
    class: Option<AnyNode>,
    #[property(path = sh("in"))]
    r#in: List<Anything>,
    #[property(path = sh("equals"))]
    equals_constraint: Option<AnyNode>,
    #[property(path = sh("disjoint"))]
    disjoint: Option<AnyNode>,
    #[property(path = sh("lessThan"))]
    less_than: Option<AnyNode>,
    #[property(path = sh("lessThanOrEquals"))]
    less_than_or_equals: Option<AnyNode>,
    #[property(path = sh("hasValue"))]
    has_value: Option<Anything>,
    #[property(path = sh("defaultValue"))]
    default_value: Option<Anything>,
    #[property(path = sh("minInclusive"))]
    min_inclusive: Option<AnyLiteral>,
    #[property(path = sh("maxInclusive"))]
    max_inclusive: Option<AnyLiteral>,
    #[property(path = sh("minExclusive"))]
    min_exclusive: Option<AnyLiteral>,
    #[property(path = sh("maxExclusive"))]
    max_exclusive: Option<AnyLiteral>,
    #[property(path = sh("minLength"))]
    min_length: Option<i32>,
    #[property(path = sh("maxLength"))]
    max_length: Option<i32>,
    #[property(path = sh("pattern"), datatype = xsd::STRING)]
    pattern: Option<String>,
    #[property(path = sh("order"))]
    order: Option<i32>,
    #[property(path = sh("group"))]
    group: Option<PropertyGroup>,
    #[property(path = core("displayRank"))]
    display_rank: Option<i32>,
    #[property(path = core("displayHidden"))]
    display_hidden: Option<bool>,
    #[property(path = core("contains"))]
    contains: Option<bool>,
    #[property(path = sh("qualifiedValueShape"), node_kind = BlankNodeOrIri)]
    qualified_value_shape: Option<NodeShape>,
    #[property(path = sh("qualifiedMaxCount"))]
    qualified_max_count: Option<i32>,
    #[property(path = sh("deactivated"))]
    deactivated: Option<bool>,
    #[property(path = sh("message"))]
    message: Vec<String>,
    #[property(path = sh("severity"))]
    severity: Option<AnyNode>,
    #[property(path = sh("flags"), datatype = xsd::STRING)]
    flags: Option<String>,
    #[property(path = sh("languageIn"), contains)]
    language_in: Option<RdfList>,
    #[property(path = sh("uniqueLang"))]
    unique_lang: Option<bool>,
    #[property(path = sh("qualifiedMinCount"))]
    qualified_min_count: Option<i32>,
    #[property(path = sh("property"), contains)]
    properties: Vec<PropertyShape>,
}

/// One step of a stored path that is more than a predicate.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = core("PathNode"),
    built_in
)]
pub struct PathNode {
    #[property(path = sh("inversePath"), node_kind = BlankNodeOrIri)]
    inverse_path: Option<Resource>,
    #[property(path = sh("alternativePath"), node_kind = BlankNodeOrIri, contains)]
    alternative_path: Option<PathList>,
    #[property(path = sh("zeroOrMorePath"), node_kind = BlankNodeOrIri)]
    zero_or_more_path: Option<Resource>,
    #[property(path = sh("oneOrMorePath"), node_kind = BlankNodeOrIri)]
    one_or_more_path: Option<Resource>,
    #[property(path = sh("zeroOrOnePath"), node_kind = BlankNodeOrIri)]
    zero_or_one_path: Option<Resource>,
}

/// One cell of a stored path: a sequence, or the choices of an alternative.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = rdf("List"),
    shared_target_class,
    built_in
)]
pub struct PathList {
    #[property(path = rdf("first"), node_kind = BlankNodeOrIri)]
    first: Option<Resource>,
    #[property(path = rdf("rest"), node_kind = BlankNodeOrIri, contains)]
    rest: Option<Box<PathList>>,
}

/// A named group of properties, such as a section of a form.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = sh("PropertyGroup"),
    description = "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    built_in
)]
pub struct PropertyGroup {
    #[property(path = rdfs("comment"))]
    description: Option<String>,
    #[property(path = sh("order"), datatype = xsd::DECIMAL)]
    order: Option<f64>,
}

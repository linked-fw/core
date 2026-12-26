//! The shapes that shapes are stored as: SHACL, with a few terms of this library.
//!
//! [Syncing](crate::sync) writes them. They are shapes like any other, so what is stored can be
//! read with a query:
//!
//! ```
//! use linked_core::{prelude::*, shapes::NodeShape};
//!
//! let stored = NodeShape::select(|s| (s.target_class(), s.properties().select(|p| (p.label(), p.path()))));
//! # stored.to_json().unwrap();
//! ```

use crate::builtin::{Anything, RdfList, Resource, CORE};
use crate::expr::kind;
use crate::field_type::{List, ValueType};
use crate::handle::{Cardinality, Node, Prop, Trail};
use crate::meta::ValueSpec;
use crate::mutation::{Literals, Nodes};
use crate::ontologies::{linked_core, rdf, rdfs, shacl, xsd};

/// Any node, declared as a node of the root shape.
#[doc(hidden)]
#[derive(Clone, Copy, Debug)]
pub enum AnyNode {}

impl ValueType for AnyNode {
    type Handle<C: Cardinality> = Node<Resource, C>;
    type Slot = Nodes<Resource>;
    type Value = crate::Iri;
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
    type Value = crate::Value;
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
    target_class = shacl::NodeShape,
    description = "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    built_in
)]
pub struct NodeShape {
    #[property(path = shacl::property, contains)]
    properties: Vec<PropertyShape>,
    #[property(path = rdfs::comment)]
    description: Option<String>,
    #[property(path = rdf::type_)]
    r#type: Option<AnyNode>,
    #[property(path = shacl::targetClass)]
    target_class: Option<AnyNode>,
    #[property(path = shacl::targetNode)]
    target_node: Vec<AnyNode>,
    #[property(path = linked_core::isExtending)]
    extends: Vec<NodeShape>,
    #[property(path = shacl::closed)]
    closed: Option<bool>,
    #[property(path = shacl::ignoredProperties)]
    ignored_properties: List<Resource>,
    #[property(path = linked_core::dependent)]
    dependent: Option<bool>,
    #[property(path = linked_core::sharedTargetClass)]
    shared_target_class: Option<bool>,
    #[property(path = shacl::targetObjectsOf)]
    target_objects_of: Vec<AnyNode>,
    #[property(path = linked_core::generated)]
    generated: Option<bool>,
    #[property(path = linked_core::generatedShape, contains)]
    generated_shapes: Vec<NodeShape>,
    #[property(path = linked_core::shapeHash, datatype = xsd::string)]
    shape_hash: Option<String>,
    #[property(path = shacl::class)]
    class: Option<AnyNode>,
    #[property(path = shacl::or, node_kind = shacl::BlankNodeOrIRI)]
    or_shapes: Option<Resource>,
    #[property(path = shacl::name)]
    name: Option<String>,
    #[property(path = shacl::targetSubjectsOf)]
    target_subjects_of: Vec<AnyNode>,
    #[property(path = shacl::deactivated)]
    deactivated: Option<bool>,
    #[property(path = shacl::message)]
    message: Vec<String>,
    #[property(path = shacl::severity)]
    severity: Option<AnyNode>,
    #[property(path = shacl::and, node_kind = shacl::BlankNodeOrIRI)]
    and_shapes: Option<Resource>,
    #[property(path = shacl::xone, node_kind = shacl::BlankNodeOrIRI)]
    xone_shapes: Option<Resource>,
    #[property(path = shacl::not)]
    not_shape: Option<Box<NodeShape>>,
}

/// A property of a stored shape.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = shacl::PropertyShape,
    description = "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    built_in
)]
pub struct PropertyShape {
    #[property(path = shacl::path, node_kind = shacl::BlankNodeOrIRI)]
    path: Option<Resource>,
    #[property(path = shacl::node)]
    value_shape: Option<NodeShape>,
    #[property(path = shacl::nodeKind)]
    node_kind: Option<AnyNode>,
    #[property(path = shacl::datatype)]
    datatype: Option<AnyNode>,
    #[property(path = shacl::maxCount)]
    max_count: Option<i32>,
    #[property(path = shacl::minCount)]
    min_count: Option<i32>,
    #[property(path = shacl::name)]
    name: Option<String>,
    #[property(path = shacl::description)]
    description: Option<String>,
    #[property(path = shacl::class)]
    class: Option<AnyNode>,
    #[property(path = shacl::in_)]
    r#in: List<Anything>,
    #[property(path = shacl::equals)]
    equals_constraint: Option<AnyNode>,
    #[property(path = shacl::disjoint)]
    disjoint: Option<AnyNode>,
    #[property(path = shacl::lessThan)]
    less_than: Option<AnyNode>,
    #[property(path = shacl::lessThanOrEquals)]
    less_than_or_equals: Option<AnyNode>,
    #[property(path = shacl::hasValue)]
    has_value: Option<Anything>,
    #[property(path = shacl::defaultValue)]
    default_value: Option<Anything>,
    #[property(path = shacl::minInclusive)]
    min_inclusive: Option<AnyLiteral>,
    #[property(path = shacl::maxInclusive)]
    max_inclusive: Option<AnyLiteral>,
    #[property(path = shacl::minExclusive)]
    min_exclusive: Option<AnyLiteral>,
    #[property(path = shacl::maxExclusive)]
    max_exclusive: Option<AnyLiteral>,
    #[property(path = shacl::minLength)]
    min_length: Option<i32>,
    #[property(path = shacl::maxLength)]
    max_length: Option<i32>,
    #[property(path = shacl::pattern, datatype = xsd::string)]
    pattern: Option<String>,
    #[property(path = shacl::order)]
    order: Option<i32>,
    #[property(path = shacl::group)]
    group: Option<PropertyGroup>,
    #[property(path = linked_core::displayRank)]
    display_rank: Option<i32>,
    #[property(path = linked_core::displayHidden)]
    display_hidden: Option<bool>,
    #[property(path = linked_core::contains)]
    contains: Option<bool>,
    #[property(path = shacl::qualifiedValueShape, node_kind = shacl::BlankNodeOrIRI)]
    qualified_value_shape: Option<NodeShape>,
    #[property(path = shacl::qualifiedMaxCount)]
    qualified_max_count: Option<i32>,
    #[property(path = shacl::deactivated)]
    deactivated: Option<bool>,
    #[property(path = shacl::message)]
    message: Vec<String>,
    #[property(path = shacl::severity)]
    severity: Option<AnyNode>,
    #[property(path = shacl::flags, datatype = xsd::string)]
    flags: Option<String>,
    #[property(path = shacl::languageIn, contains)]
    language_in: Option<RdfList>,
    #[property(path = shacl::uniqueLang)]
    unique_lang: Option<bool>,
    #[property(path = shacl::qualifiedMinCount)]
    qualified_min_count: Option<i32>,
    #[property(path = shacl::property, contains)]
    properties: Vec<PropertyShape>,
}

/// One step of a stored path that is more than a predicate.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = linked_core::PathNode,
    built_in
)]
pub struct PathNode {
    #[property(path = shacl::inversePath, node_kind = shacl::BlankNodeOrIRI)]
    inverse_path: Option<Resource>,
    #[property(path = shacl::alternativePath, node_kind = shacl::BlankNodeOrIRI, contains)]
    alternative_path: Option<PathList>,
    #[property(path = shacl::zeroOrMorePath, node_kind = shacl::BlankNodeOrIRI)]
    zero_or_more_path: Option<Resource>,
    #[property(path = shacl::oneOrMorePath, node_kind = shacl::BlankNodeOrIRI)]
    one_or_more_path: Option<Resource>,
    #[property(path = shacl::zeroOrOnePath, node_kind = shacl::BlankNodeOrIRI)]
    zero_or_one_path: Option<Resource>,
}

/// One cell of a stored path: a sequence, or the choices of an alternative.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = rdf::List,
    shared_target_class,
    built_in
)]
pub struct PathList {
    #[property(path = rdf::first, node_kind = shacl::BlankNodeOrIRI)]
    first: Option<Resource>,
    #[property(path = rdf::rest, node_kind = shacl::BlankNodeOrIRI, contains)]
    rest: Option<Box<PathList>>,
}

/// A named group of properties, such as a section of a form.
#[derive(linked_core_derive::Shape)]
#[shape(
    package = CORE,
    target_class = shacl::PropertyGroup,
    description = "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    built_in
)]
pub struct PropertyGroup {
    #[property(path = rdfs::comment)]
    description: Option<String>,
    #[property(path = shacl::order, datatype = xsd::decimal)]
    order: Option<f64>,
}

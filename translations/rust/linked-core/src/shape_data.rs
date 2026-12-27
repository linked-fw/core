use std::collections::BTreeSet;

use crate::ast::Ast;
use crate::canonical::Canonical;
use crate::error::{Error, ErrorKind, Result};
use crate::iri::expand_term;
use crate::meta::{escape_pattern, Constant, NodeKind, PropertyMeta, ShapeMeta};
use crate::mutation::{cells, Action, Change, Data, NodeData};
use crate::ontologies::rdf;
use crate::path::{Path, Step};
use crate::shape::Shape;
use crate::shapes::{NodeShape, PathList, PathNode, PropertyShape};

/// A shape as plain data, for a shape that is not declared as a struct: it can be written as
/// [Turtle](crate::Turtle) and [hashed](ShapeData::hash). IRIs are written as they are given, and the
/// prefixed names of paths in full: load the prefixes first.
///
/// `ShapeData::from(Person::shape())` gives that of a declared shape. It holds what is stored of
/// a shape, also what a struct cannot declare, such as `severity`.
///
/// ```
/// use linked_core::{NodeKind, PropertyData, ShapeData};
///
/// let mut text = PropertyData::new("text", "https://example.org/text");
/// text.max_count = Some(1);
/// text.node_kind = Some(NodeKind::Literal);
///
/// let mut note = ShapeData::new("https://example.org/shapes/Note");
/// note.target_class = Some("https://example.org/Note".into());
/// note.severity = Some("http://www.w3.org/ns/shacl#Warning".into());
/// note.properties.push(text);
/// # note.hash().unwrap();
/// ```
#[derive(Clone, Debug)]
#[non_exhaustive]
#[allow(missing_docs)] // The names are those of SHACL, or of `#[shape(…)]`.
pub struct ShapeData {
    pub id: String,
    /// What messages call the shape. Without it, the last part of its IRI. It is not stored.
    pub label: Option<String>,
    pub target_class: Option<String>,
    pub description: Option<String>,
    pub extends: Option<String>,
    pub dependent: bool,
    pub shared_target_class: bool,
    pub closed: Option<bool>,
    pub ignored_properties: Vec<String>,
    pub name: Option<String>,
    pub target_subjects_of: Vec<String>,
    pub deactivated: Option<bool>,
    pub messages: Vec<String>,
    pub severity: Option<String>,
    pub and_shapes: Vec<String>,
    pub xone_shapes: Vec<String>,
    pub not_shape: Option<String>,
    /// The properties of the shape itself, without inherited ones.
    pub properties: Vec<PropertyData>,
    /// The Rust type it comes from, for messages.
    declared_by: Option<&'static str>,
    /// What is wrong with the declaration it comes from: it is not written then.
    problems: Vec<String>,
}

/// A property of a [`ShapeData`]. Its IRI is that of the shape, a dot, and the label.
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
#[allow(missing_docs)] // The names are those of SHACL, or of `#[property(…)]`.
pub struct PropertyData {
    pub label: String,
    pub path: Path,
    pub node_kind: Option<NodeKind>,
    pub datatype: Option<String>,
    pub min_count: Option<u32>,
    pub max_count: Option<u32>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub order: Option<f64>,
    pub group: Option<String>,
    pub display_rank: Option<f64>,
    pub display_hidden: Option<bool>,
    pub class: Option<String>,
    pub one_of: Option<Vec<Constant>>,
    pub equals: Option<String>,
    pub disjoint: Option<String>,
    pub less_than: Option<String>,
    pub less_than_or_equals: Option<String>,
    pub min_inclusive: Option<f64>,
    pub max_inclusive: Option<f64>,
    pub min_exclusive: Option<f64>,
    pub max_exclusive: Option<f64>,
    pub min_length: Option<u32>,
    pub max_length: Option<u32>,
    pub pattern: Option<String>,
    /// How the pattern is matched, such as `i`. Without `flags`, those of `i`, `m` and `s` are stored.
    pub pattern_flags: Option<String>,
    pub has_value: Option<Constant>,
    pub default_value: Option<Constant>,
    pub value_shape: Option<String>,
    pub contains: bool,
    /// Whether the value is one ordered `rdf:List`. It is not stored.
    pub list: bool,
    /// What the members of the list are. It is not stored.
    pub list_member_kind: Option<NodeKind>,
    /// It is not stored.
    pub sort_by: Option<Path>,
    pub flags: Option<String>,
    pub language_in: Option<Vec<String>>,
    pub unique_lang: Option<bool>,
    pub qualified_min_count: Option<u32>,
    pub deactivated: Option<bool>,
    pub messages: Vec<String>,
    pub severity: Option<String>,
    /// The IRIs of properties of the values.
    pub properties: Vec<String>,
}

/// Where a shape was declared does not matter.
impl PartialEq for ShapeData {
    fn eq(&self, other: &Self) -> bool {
        self.id == other.id
            && self.target_class == other.target_class
            && self.description == other.description
            && self.extends == other.extends
            && self.dependent == other.dependent
            && self.shared_target_class == other.shared_target_class
            && self.closed == other.closed
            && self.ignored_properties == other.ignored_properties
            && self.name == other.name
            && self.target_subjects_of == other.target_subjects_of
            && self.deactivated == other.deactivated
            && self.messages == other.messages
            && self.severity == other.severity
            && self.and_shapes == other.and_shapes
            && self.xone_shapes == other.xone_shapes
            && self.not_shape == other.not_shape
            && self.properties == other.properties
    }
}

impl ShapeData {
    /// A shape with this IRI that says nothing yet.
    pub fn new(id: impl Into<String>) -> Self {
        ShapeData {
            id: id.into(),
            label: None,
            target_class: None,
            description: None,
            extends: None,
            dependent: false,
            shared_target_class: false,
            closed: None,
            ignored_properties: Vec::new(),
            name: None,
            target_subjects_of: Vec::new(),
            deactivated: None,
            messages: Vec::new(),
            severity: None,
            and_shapes: Vec::new(),
            xone_shapes: Vec::new(),
            not_shape: None,
            properties: Vec::new(),
            declared_by: None,
            problems: Vec::new(),
        }
    }

    /// What declares the shape, for a message.
    pub(crate) fn origin(&self) -> &str {
        self.declared_by.unwrap_or("a ShapeData")
    }

    /// Whether it comes from a declaration that nothing is wrong with, or from none.
    pub(crate) fn sound(&self) -> Result<()> {
        Error::many(ErrorKind::Shape, self.problems.clone())
    }

    /// The hash that a [sync](crate::ShapeSync) stores with the shape and compares, to write only
    /// what changed: a SHA-256 in hexadecimal, equal in every library of this family.
    pub fn hash(&self) -> Result<String, Error> {
        self.canonical().map(|data| data.hash(&self.id))
    }

    #[doc(hidden)]
    pub fn canonical(&self) -> Result<Canonical, Error> {
        let data = self.to_node(Generated::Included)?;
        data.check()?;
        Ok(Canonical::Object(Canonical::of_changes(&data)))
    }
}

impl PropertyData {
    /// A property that says nothing but how it is reached.
    pub fn new(label: impl Into<String>, path: impl Into<Path>) -> Self {
        PropertyData {
            label: label.into(),
            path: path.into(),
            node_kind: None,
            datatype: None,
            min_count: None,
            max_count: None,
            name: None,
            description: None,
            order: None,
            group: None,
            display_rank: None,
            display_hidden: None,
            class: None,
            one_of: None,
            equals: None,
            disjoint: None,
            less_than: None,
            less_than_or_equals: None,
            min_inclusive: None,
            max_inclusive: None,
            min_exclusive: None,
            max_exclusive: None,
            min_length: None,
            max_length: None,
            pattern: None,
            pattern_flags: None,
            has_value: None,
            default_value: None,
            value_shape: None,
            contains: false,
            list: false,
            list_member_kind: None,
            sort_by: None,
            flags: None,
            language_in: None,
            unique_lang: None,
            qualified_min_count: None,
            deactivated: None,
            messages: Vec::new(),
            severity: None,
            properties: Vec::new(),
        }
    }
}

impl From<&'static ShapeMeta> for ShapeData {
    fn from(shape: &'static ShapeMeta) -> Self {
        ShapeData {
            target_class: shape.target_class.clone(),
            description: shape.description.clone(),
            extends: shape.extends_id().map(str::to_owned),
            dependent: shape.dependent,
            shared_target_class: shape.shared_target_class,
            closed: shape.closed,
            ignored_properties: shape.ignored_properties.clone(),
            properties: shape.properties.iter().map(PropertyData::from).collect(),
            declared_by: Some(shape.declared_by),
            problems: shape.problems(),
            ..ShapeData::new(shape.id())
        }
    }
}

impl From<&PropertyMeta> for PropertyData {
    fn from(property: &PropertyMeta) -> Self {
        let details = property.details.clone();
        PropertyData {
            node_kind: property.node_kind,
            datatype: property.datatype.clone(),
            min_count: property.min_count,
            max_count: property.max_count,
            name: details.name,
            description: details.description,
            order: details.order,
            group: details.group,
            display_rank: details.display_rank,
            display_hidden: details.display_hidden,
            class: property.class.clone(),
            one_of: Some(details.one_of).filter(|values| !values.is_empty()),
            equals: details.equals,
            disjoint: details.disjoint,
            less_than: details.less_than,
            less_than_or_equals: details.less_than_or_equals,
            min_inclusive: details.min_inclusive,
            max_inclusive: details.max_inclusive,
            min_exclusive: details.min_exclusive,
            max_exclusive: details.max_exclusive,
            min_length: details.min_length,
            max_length: details.max_length,
            pattern: details.pattern.as_ref().map(|pattern| pattern.source.clone()),
            pattern_flags: details.pattern.map(|pattern| pattern.flags).filter(|flags| !flags.is_empty()),
            has_value: details.has_value,
            default_value: details.default_value,
            value_shape: property.value_shape().map(|shape| shape.id().to_owned()),
            contains: property.contains,
            list: property.list,
            list_member_kind: property.list_member_kind,
            sort_by: details.sort_by,
            language_in: details.language_in,
            unique_lang: details.unique_lang,
            deactivated: property.deactivated.then_some(true).or(details.deactivated),
            ..PropertyData::new(property.label.as_str(), property.path.clone())
        }
    }
}

// ---------------------------------------------------------------------------------------------
// As nodes to store
// ---------------------------------------------------------------------------------------------

/// Whether the constraints that `contains` properties lead to are written with the shape.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum Generated {
    Included,
    LeftOut,
}

/// A node to store, whose keys are the labels of its shape, in the order of the contract.
struct Description(NodeData);

impl Description {
    fn new<S: Shape>(id: Option<String>) -> Self {
        Description(NodeData::empty(S::shape(), id))
    }

    fn put(&mut self, label: &str, data: Data) {
        let change = Change::of_label(self.0.shape, label, Action::Set(data));
        change.into_iter().for_each(|change| self.0.add(change));
    }

    fn put_all(&mut self, label: &str, values: impl IntoIterator<Item = Data>) {
        self.put(label, Data::List(values.into_iter().collect()));
    }

    fn put_some(&mut self, label: &str, data: Option<Data>) {
        if let Some(data) = data {
            self.put(label, data);
        }
    }

    /// Nothing is written for a list without members.
    fn put_any(&mut self, label: &str, values: impl IntoIterator<Item = Data>) {
        let values: Vec<_> = values.into_iter().collect();
        if !values.is_empty() {
            self.put(label, Data::List(values));
        }
    }
}

fn node(iri: &str) -> Data {
    Data::Value(Ast::Node(iri.to_owned()))
}

fn text(text: &str) -> Data {
    Data::Value(Ast::Text(text.to_owned()))
}

fn number(number: impl Into<f64>) -> Data {
    Data::Value(Ast::Number(number.into()))
}

fn flag(value: bool) -> Data {
    Data::Value(Ast::Bool(value))
}

fn constant(value: &Constant) -> Data {
    Data::Value(match value {
        Constant::Text(text) => Ast::Text(text.clone()),
        Constant::Number(number) => Ast::Number(*number),
        Constant::Bool(value) => Ast::Bool(*value),
        Constant::Date(moment) => Ast::Date(*moment),
        Constant::Node(iri) => Ast::Node(iri.to_string()),
    })
}

fn filled(value: &Option<String>) -> Option<&str> {
    value.as_deref().filter(|value| !value.is_empty())
}

fn list(base: String, members: impl IntoIterator<Item = Data>) -> Data {
    Data::Node(cells(members.into_iter().collect(), Some(base)))
}

impl ShapeData {
    /// The description of the shape that a store holds.
    pub(crate) fn to_node(&self, generated: Generated) -> Result<NodeData> {
        self.sound()?;
        let mut out = Description::new::<NodeShape>(Some(self.id.clone()));
        out.put_some("targetClass", self.target_class.as_deref().map(node));
        out.put_some("description", filled(&self.description).map(text));
        out.put_some("extends", self.extends.as_deref().map(node));
        out.put_some("dependent", self.dependent.then(|| flag(true)));
        out.put_some("sharedTargetClass", self.shared_target_class.then(|| flag(true)));
        out.put_some("closed", self.closed.map(flag));
        out.put_any("ignoredProperties", self.ignored_properties.iter().map(|id| node(id)));
        out.put_some("name", filled(&self.name).map(text));
        out.put_any("targetSubjectsOf", self.target_subjects_of.iter().map(|id| node(id)));
        out.put_some("deactivated", self.deactivated.map(flag));
        out.put_any("message", self.messages.iter().map(|message| text(message)));
        out.put_some("severity", self.severity.as_deref().map(node));
        for (label, key, shapes) in
            [("andShapes", "and", &self.and_shapes), ("xoneShapes", "xone", &self.xone_shapes)]
        {
            if !shapes.is_empty() {
                out.put(label, list(format!("{}.{key}", self.id), shapes.iter().map(|id| node(id))));
            }
        }
        out.put_some("notShape", self.not_shape.as_deref().map(node));
        // Of two properties with one label the first counts.
        let mut labels = BTreeSet::new();
        let properties = self.properties.iter().filter(|property| labels.insert(property.label.as_str()));
        let properties = properties.map(|property| property.to_node(&self.id).map(Data::Node));
        let named = |error: Error| Error::shape(format!("The shape {} cannot be stored: {error}", self.id));
        let properties: Vec<_> = properties.collect::<Result<_>>().map_err(named)?;
        out.put_all("properties", properties);
        if generated == Generated::Included {
            let generated = self.generated().map(|shape| shape.map(Data::Node));
            out.put_any("generatedShapes", generated.collect::<Result<Vec<_>>>().map_err(named)?);
        }
        Ok(out.0)
    }

    /// The constraints that follow from `contains`: a node that is owned has one owner.
    pub(crate) fn generated(&self) -> impl Iterator<Item = Result<NodeData>> + '_ {
        self.owned().map(|(id, class, predicate)| {
            let predicate = node(&predicate.map_err(Error::shape)?);
            let mut owners = Description::new::<PropertyShape>(Some(format!("{id}.owners")));
            owners.put("label", text("owners"));
            owners.put("path", operator("inversePath", predicate.clone()));
            let mut owner = Description::new::<NodeShape>(None);
            owner.put("class", node(class));
            owners.put("qualifiedValueShape", Data::Node(owner.0));
            owners.put("qualifiedMaxCount", number(1));

            let mut out = Description::new::<NodeShape>(Some(id));
            out.put("generated", flag(true));
            out.put_all("targetObjectsOf", [predicate]);
            out.put_all("properties", [Data::Node(owners.0)]);
            Ok(out.0)
        })
    }

    /// The IRIs of the generated constraints.
    pub(crate) fn generated_ids(&self) -> impl Iterator<Item = String> + '_ {
        self.owned().map(|(id, ..)| id)
    }

    /// For each owning property: the IRI of its constraint, the class of the owners, and the
    /// predicate. A path of several steps has no constraint, and neither has a shape without a
    /// class, because its owners have no name.
    fn owned(&self) -> impl Iterator<Item = (String, &str, Result<String, String>)> {
        let class = filled(&self.target_class);
        self.properties
            .iter()
            .filter(|property| property.contains && property.value_shape.is_some())
            .filter_map(move |property| {
                let id = format!("{}.{}.singleOwner", self.id, property.label);
                let predicate = property.path.as_iri()?;
                Some((id, class?, predicate))
            })
    }
}

impl PropertyData {
    fn to_node(&self, shape: &str) -> Result<NodeData> {
        let id = format!("{shape}.{}", self.label);
        let mut out = Description::new::<PropertyShape>(Some(id.clone()));
        out.put("path", step(self.path.step())?);
        out.put_some("label", Some(self.label.as_str()).filter(|label| !label.is_empty()).map(text));
        out.put_some("nodeKind", self.node_kind.map(|kind| node(kind.iri().as_str())));
        out.put_some("datatype", self.datatype.as_deref().map(node));
        out.put_some("minCount", self.min_count.map(number));
        out.put_some("maxCount", self.max_count.map(number));
        out.put_some("name", filled(&self.name).map(text));
        out.put_some("description", filled(&self.description).map(text));
        out.put_some("order", self.order.map(number));
        out.put_some("group", self.group.as_deref().map(node));
        out.put_some("displayRank", self.display_rank.map(number));
        out.put_some("displayHidden", self.display_hidden.map(flag));
        out.put_some("class", self.class.as_deref().map(node));
        out.put_some(
            "in",
            self.one_of.as_ref().map(|values| Data::List(values.iter().map(constant).collect())),
        );
        out.put_some("equalsConstraint", self.equals.as_deref().map(node));
        out.put_some("disjoint", self.disjoint.as_deref().map(node));
        out.put_some("lessThan", self.less_than.as_deref().map(node));
        out.put_some("lessThanOrEquals", self.less_than_or_equals.as_deref().map(node));
        out.put_some("minInclusive", self.min_inclusive.map(number));
        out.put_some("maxInclusive", self.max_inclusive.map(number));
        out.put_some("minExclusive", self.min_exclusive.map(number));
        out.put_some("maxExclusive", self.max_exclusive.map(number));
        out.put_some("minLength", self.min_length.map(number));
        out.put_some("maxLength", self.max_length.map(number));
        out.put_some("pattern", self.pattern.as_deref().map(|pattern| text(&escape_pattern(pattern))));
        out.put_some("hasValue", self.has_value.as_ref().map(constant));
        out.put_some("defaultValue", self.default_value.as_ref().map(constant));
        out.put_some("valueShape", self.value_shape.as_deref().map(node));
        out.put_some("contains", self.contains.then(|| flag(true)));
        let flags = self.flags.clone().or_else(|| {
            let flags = self.pattern_flags.as_deref()?;
            Some("ims".chars().filter(|flag| flags.contains(*flag)).collect())
        });
        out.put_some("flags", filled(&flags).map(text));
        let languages =
            |tags: &Vec<String>| list(format!("{id}.languageIn"), tags.iter().map(|tag| text(tag)));
        out.put_some("languageIn", self.language_in.as_ref().map(languages));
        out.put_some("uniqueLang", self.unique_lang.map(flag));
        out.put_some("qualifiedMinCount", self.qualified_min_count.map(number));
        out.put_some("deactivated", self.deactivated.map(flag));
        out.put_any("message", self.messages.iter().map(|message| text(message)));
        out.put_some("severity", self.severity.as_deref().map(node));
        out.put_any("properties", self.properties.iter().map(|id| node(id)));
        Ok(out.0)
    }
}

fn operator(name: &str, operand: Data) -> Data {
    let mut out = Description::new::<PathNode>(None);
    out.put(name, operand);
    Data::Node(out.0)
}

/// A path as SHACL writes it: an IRI, or nodes without a name.
fn step(path: &Step) -> Result<Data> {
    if let (Step::TooDeep, Some(problem)) = (path, path.problem()) {
        return Err(Error::shape(problem));
    }
    Ok(match path {
        Step::Name(name) => node(&expand_term(name).map_err(Error::shape)?),
        Step::Iri(iri) => node(iri),
        Step::Sequence(steps) => path_list(steps, |list| list)?,
        Step::Alternative(steps) => path_list(steps, |list| operator("alternativePath", list))?,
        Step::Inverse(inner) => operator("inversePath", step(inner)?),
        Step::ZeroOrMore(inner) => operator("zeroOrMorePath", step(inner)?),
        Step::OneOrMore(inner) => operator("oneOrMorePath", step(inner)?),
        Step::ZeroOrOne(inner) => operator("zeroOrOnePath", step(inner)?),
        Step::Negated(_) | Step::TooDeep => {
            return Err(Error::shape(
                "A path that excludes properties (`none_of`) cannot be stored: SHACL has no form for it.",
            ))
        }
    })
}

/// The cells of a list of steps, inside of what holds the list. One step needs no list.
fn path_list(steps: &[Step], holder: fn(Data) -> Data) -> Result<Data> {
    if let [only] = steps {
        return step(only);
    }
    if steps.is_empty() {
        return Err(Error::shape("A path without steps cannot be stored."));
    }
    let end = node(rdf::nil.as_str());
    let cells = steps.iter().rev().try_fold(end, |rest, first| -> Result<Data> {
        let mut cell = Description::new::<PathList>(None);
        cell.put("first", step(first)?);
        cell.put("rest", rest);
        Ok(Data::Node(cell.0))
    })?;
    Ok(holder(cells))
}

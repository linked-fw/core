use std::sync::OnceLock;

use crate::builtin;
use crate::catalog::{Catalog, Linker};
use crate::date::{Date, DateTime};
use crate::empty_loops::{never_ends, too_large};
use crate::error::{Error, ErrorKind};
use crate::ignore_case::{with_folded_words, written_out};
use crate::iri::{expand_term, Iri};
use crate::json::Json;
use crate::ontologies::{shacl, xsd};
use crate::package::Package;
use crate::path::Path;
use crate::shape_data::{PropertyData, ShapeData};

/// Finds the metadata of a shape. A function, because shapes refer to each other in circles.
pub type ShapeRef = fn() -> &'static ShapeMeta;

/// How one shape refers to another.
#[derive(Clone, Copy)]
pub(crate) enum Link {
    /// A struct of the program.
    Declared(ShapeRef),
    /// The shape at an index of a [catalog](crate::ShapeCatalog).
    Catalog(&'static Catalog, usize),
    /// A shape that is at hand.
    Known(&'static ShapeMeta),
}

impl Link {
    pub fn get(self) -> &'static ShapeMeta {
        match self {
            Link::Declared(shape) => shape(),
            Link::Catalog(catalog, index) => catalog.shape(index),
            Link::Known(shape) => shape,
        }
    }
}

/// Without what it refers to, as shapes refer to each other in circles.
impl std::fmt::Debug for Link {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Link::Declared(_) => f.write_str("Declared"),
            Link::Catalog(catalog, index) => write!(f, "{catalog:?}[{index}]"),
            Link::Known(shape) => f.write_str(shape.id()),
        }
    }
}

/// What a property's values are, as `sh:nodeKind` says it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum NodeKind {
    /// A named node.
    Iri,
    /// A node without a name.
    BlankNode,
    /// A string, number, boolean or date.
    Literal,
    /// Any node.
    BlankNodeOrIri,
    /// A named node or a literal.
    IriOrLiteral,
    /// A node without a name or a literal.
    BlankNodeOrLiteral,
}

impl NodeKind {
    /// The IRI of the kind in SHACL.
    pub const fn iri(self) -> Iri {
        match self {
            NodeKind::Iri => shacl::IRI,
            NodeKind::BlankNode => shacl::BlankNode,
            NodeKind::Literal => shacl::Literal,
            NodeKind::BlankNodeOrIri => shacl::BlankNodeOrIRI,
            NodeKind::IriOrLiteral => shacl::IRIOrLiteral,
            NodeKind::BlankNodeOrLiteral => shacl::BlankNodeOrLiteral,
        }
    }

    /// Whether it allows named nodes, blank nodes and literals.
    fn allows(self) -> [bool; 3] {
        match self {
            NodeKind::Iri => [true, false, false],
            NodeKind::BlankNode => [false, true, false],
            NodeKind::Literal => [false, false, true],
            NodeKind::BlankNodeOrIri => [true, true, false],
            NodeKind::IriOrLiteral => [true, false, true],
            NodeKind::BlankNodeOrLiteral => [false, true, true],
        }
    }

    /// Every kind.
    pub(crate) const ALL: [NodeKind; 6] = [
        NodeKind::Iri,
        NodeKind::BlankNode,
        NodeKind::Literal,
        NodeKind::BlankNodeOrIri,
        NodeKind::IriOrLiteral,
        NodeKind::BlankNodeOrLiteral,
    ];

    /// The one kind that allows what these terms of SHACL allow together.
    fn of(terms: &[Iri]) -> Result<NodeKind, String> {
        let mut allowed = [false; 3];
        for term in terms {
            let kind = NodeKind::ALL.into_iter().find(|kind| kind.iri() == *term).ok_or_else(|| {
                format!("node_kind takes a node kind of SHACL such as `shacl::IRI`; got <{term}>.")
            })?;
            for (allowed, more) in allowed.iter_mut().zip(kind.allows()) {
                *allowed |= more;
            }
        }
        NodeKind::ALL.into_iter().find(|kind| kind.allows() == allowed).ok_or_else(|| {
            "node_kind lists no kind, or all of them: leave it out to allow every value.".to_owned()
        })
    }

    fn within(self, wider: NodeKind) -> bool {
        self.allows().iter().zip(wider.allows()).all(|(mine, theirs)| !mine || theirs)
    }
}

/// A constant in a declaration: a value of `in`, `has_value` or `default_value`.
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub enum Constant {
    /// A text.
    Text(String),
    /// A number.
    Number(f64),
    /// True or false.
    Bool(bool),
    /// A moment.
    Date(DateTime),
    /// A node.
    Node(Iri),
}

macro_rules! constants {
    ($($from:ty => |$value:ident| $made:expr;)*) => {$(
        impl From<$from> for Constant {
            fn from($value: $from) -> Self {
                $made
            }
        }
    )*};
}
constants! {
    &str => |text| Constant::Text(text.to_owned());
    String => |text| Constant::Text(text);
    i32 => |number| Constant::Number(f64::from(number));
    f64 => |number| Constant::Number(number);
    bool => |value| Constant::Bool(value);
    DateTime => |moment| Constant::Date(moment);
    Date => |day| Constant::Date(day.into());
    Iri => |iri| Constant::Node(iri);
    &Iri => |iri| Constant::Node(iri.clone());
}

impl Constant {
    fn to_json(&self) -> Json {
        match self {
            Constant::Text(text) => Json::string(text),
            Constant::Number(number) => Json::Number(*number),
            Constant::Bool(value) => Json::Bool(*value),
            Constant::Date(moment) => Json::single("@date", Json::string(moment.to_string())),
            Constant::Node(iri) => id_json(iri.as_str()),
        }
    }
}

/// The regular expression the values of a property must match, in ECMAScript syntax.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Pattern {
    pub(crate) source: String,
    pub(crate) flags: String,
}

/// A pattern as JavaScript gives it back, `RegExp.source`: the text of the contract. `/` and line
/// ends become escapes, and a text that is one already stays as it is.
pub(crate) fn escape_pattern(pattern: &str) -> String {
    if pattern.is_empty() {
        return "(?:)".to_owned();
    }
    let line_end = |c| match c {
        '\n' => Some("\\n"),
        '\r' => Some("\\r"),
        '\u{2028}' => Some("\\u2028"),
        '\u{2029}' => Some("\\u2029"),
        _ => None,
    };
    let mut out = String::new();
    let mut in_class = false;
    let mut chars = pattern.chars();
    while let Some(c) = chars.next() {
        match c {
            '\\' => match chars.next() {
                Some(next) => match line_end(next) {
                    Some(escape) => out.push_str(escape),
                    None => out.extend(['\\', next]),
                },
                None => out.push('\\'),
            },
            '/' if !in_class => out.push_str("\\/"),
            c => {
                in_class = c == '[' || (in_class && c != ']');
                match line_end(c) {
                    Some(escape) => out.push_str(escape),
                    None => out.push(c),
                }
            }
        }
    }
    out
}

/// Flags in the order in which JavaScript gives them back.
fn sorted_flags(flags: &str) -> String {
    let mut flags: Vec<char> = flags.chars().collect();
    flags.sort_unstable();
    flags.into_iter().collect()
}

impl Pattern {
    /// The expression, with `/` and line ends escaped as JavaScript writes them.
    pub fn source(&self) -> &str {
        &self.source
    }

    /// Its flags, such as `i`; empty when there are none.
    pub fn flags(&self) -> &str {
        &self.flags
    }

    /// Whether a text matches somewhere, as in JavaScript: without the flag `u`, a character
    /// outside of the first 65,536 counts as two.
    pub(crate) fn matches(&self, regex: &regress::Regex, text: &str) -> bool {
        if self.flags.contains(['u', 'v']) {
            return regex.find(text).is_some();
        }
        let units: Vec<u16> = text.encode_utf16().collect();
        let found = regex.find_from_ucs2(&units, 0).next().is_some();
        found
    }

    pub(crate) fn compile(&self) -> Result<regress::Regex, String> {
        if let Some(unknown) = self.flags.chars().find(|flag| !"dgimsuvy".contains(*flag)) {
            return Err(format!("the pattern flag '{unknown}' is not one of JavaScript"));
        }
        if let Some(problem) = too_large(&self.source) {
            let start: String = self.source.chars().take(40).collect();
            return Err(format!("the pattern /{start}…/ {problem}, which is more than is safe to match"));
        }
        if never_ends(&self.source) {
            return Err(format!(
                "the pattern /{}/ repeats a part that can be empty inside another repeat, and could be \
                 matched without end: write the inner repeat so that its part is never empty, `a*` for \
                 `(?:a|)*`",
                self.source
            ));
        }
        // These say how to search and what to report, not what matches.
        let flags: String = self.flags.chars().filter(|flag| !"dgy".contains(*flag)).collect();
        let compile = |source: &str, flags: &str| {
            regress::Regex::with_flags(source, flags).map_err(|error| {
                format!("the pattern /{}/ is not a regular expression: {error}", self.source)
            })
        };
        let as_given = || compile(&self.source, &flags);
        if !flags.contains('i') {
            as_given()
        } else if flags.contains(['u', 'v']) {
            as_given()?;
            // The engine folds beyond ASCII only when it is told `u`, also with `v`.
            compile(&with_folded_words(&self.source, flags.contains('v')), &format!("{flags}u"))
        } else {
            written_out(&self.source)
                .map_or_else(as_given, |source| compile(&source, &flags.replace('i', "")))
        }
    }
}

/// A shape as data: what the declaration of a struct says.
///
/// You get one with `Person::shape()` or from the [registry](crate::registry).
#[derive(Debug)]
pub struct ShapeMeta {
    /// Finds this shape itself.
    this: Link,
    /// The Rust type that declares it.
    pub(crate) declared_by: &'static str,
    pub(crate) id: String,
    pub(crate) name: String,
    pub(crate) package: String,
    pub(crate) package_iri: String,
    pub(crate) description: Option<String>,
    pub(crate) dependent: bool,
    pub(crate) shared_target_class: bool,
    pub(crate) closed: Option<bool>,
    pub(crate) ignored_properties: Vec<String>,
    pub(crate) extends: Option<Link>,
    /// The IRI of a parent that the catalog of the shape does not hold.
    pub(crate) absent_parent: Option<String>,
    pub(crate) target_class: Option<String>,
    pub(crate) properties: Vec<PropertyMeta>,
    pub(crate) built_in: bool,
    problems: Vec<String>,
    checked: OnceLock<Vec<String>>,
}

/// A property of a shape as data.
#[derive(Clone, Debug)]
pub struct PropertyMeta {
    pub(crate) owner: Link,
    pub(crate) id: String,
    pub(crate) label: String,
    pub(crate) path: Path,
    pub(crate) min_count: Option<u32>,
    pub(crate) max_count: Option<u32>,
    pub(crate) node_kind: Option<NodeKind>,
    pub(crate) datatype: Option<String>,
    /// The Rust type of the field is a text.
    pub(crate) text: bool,
    pub(crate) class: Option<String>,
    pub(crate) value_shape: Option<Link>,
    pub(crate) contains: bool,
    pub(crate) list: bool,
    pub(crate) list_member_kind: Option<NodeKind>,
    pub(crate) deactivated: bool,
    pub(crate) details: Details,
    pub(crate) regex: Option<regress::Regex>,
}

/// The parts of a declaration that an override does not take over from the property it narrows.
#[derive(Clone, Debug, Default)]
pub(crate) struct Details {
    pub name: Option<String>,
    pub description: Option<String>,
    pub order: Option<f64>,
    pub group: Option<String>,
    pub display_rank: Option<f64>,
    pub display_hidden: Option<bool>,
    pub deactivated: Option<bool>,
    pub min_length: Option<u32>,
    pub max_length: Option<u32>,
    pub min_inclusive: Option<f64>,
    pub max_inclusive: Option<f64>,
    pub min_exclusive: Option<f64>,
    pub max_exclusive: Option<f64>,
    pub pattern: Option<Pattern>,
    pub one_of: Vec<Constant>,
    pub has_value: Option<Constant>,
    pub default_value: Option<Constant>,
    pub equals: Option<String>,
    pub disjoint: Option<String>,
    pub less_than: Option<String>,
    pub less_than_or_equals: Option<String>,
    pub sort_by: Option<Path>,
    pub language_in: Option<Vec<String>>,
    pub unique_lang: Option<bool>,
}

fn id_json(id: &str) -> Json {
    Json::single("id", Json::string(id))
}

impl ShapeMeta {
    /// The IRI of the shape.
    pub fn id(&self) -> &str {
        &self.id
    }

    /// The name of the shape, the last part of its IRI.
    pub fn name(&self) -> &str {
        &self.name
    }

    /// The name of the package the shape belongs to.
    pub fn package(&self) -> &str {
        &self.package
    }

    /// What the shape is about.
    pub fn description(&self) -> Option<&str> {
        self.description.as_deref()
    }

    /// The shape this one extends; the root shape when it names none, and `None` for the root.
    pub fn parent(&self) -> Option<&'static ShapeMeta> {
        match self.extends {
            Some(parent) => Some(parent.get()),
            None if self.is_root() => None,
            None => Some(builtin::root()),
        }
    }

    /// The class whose instances the shape describes, its own or the nearest ancestor's.
    pub fn target_class(&self) -> Option<&str> {
        self.target_class.as_deref()
    }

    /// The shapes this one extends: its parent first, the root shape last.
    pub fn super_shapes(&'static self) -> impl Iterator<Item = &'static ShapeMeta> {
        self.lineage().skip(1)
    }

    /// The IRI of the parent, when the declaration names one.
    pub(crate) fn extends_id(&self) -> Option<&'static str> {
        self.extends.map(|parent| parent.get().id())
    }

    /// The properties the shape declares itself, in order.
    pub fn properties(&self) -> &[PropertyMeta] {
        &self.properties
    }

    /// Every property by its label, once: the shape's own first, then its ancestors'. For every
    /// declaration, overridden ones too, read the [`properties`](Self::properties) of the shape and of its
    /// [`super_shapes`](Self::super_shapes).
    pub fn all_properties(&'static self) -> Vec<&'static PropertyMeta> {
        let mut found: Vec<&'static PropertyMeta> = Vec::new();
        for shape in self.lineage() {
            for property in &shape.properties {
                if !found.iter().any(|known| known.label == property.label) {
                    found.push(property);
                }
            }
        }
        found
    }

    /// The property with this label, the shape's own or an inherited one.
    pub fn property(&'static self, label: &str) -> Option<&'static PropertyMeta> {
        self.lineage().find_map(|shape| shape.properties.iter().find(|property| property.label == label))
    }

    /// Whether this is `other` or extends it, however far.
    pub fn is_a(&'static self, other: &ShapeMeta) -> bool {
        self.lineage().any(|shape| shape.id == other.id)
    }

    /// Whether this extends `other`, however far. No shape extends itself.
    pub fn is_sub_shape_of(&'static self, other: &ShapeMeta) -> bool {
        self.id != other.id && self.is_a(other)
    }

    /// The package that publishes the shape. The package of the library publishes its built-in
    /// shapes only; another shape that claims its name belongs to none.
    pub(crate) fn published_in(&'static self) -> Option<&'static str> {
        (self.built_in || self.package != builtin::CORE.name()).then_some(self.package.as_str())
    }

    /// Whether the library itself declares the shape.
    pub fn is_built_in(&self) -> bool {
        self.built_in
    }

    pub(crate) fn is_root(&self) -> bool {
        self.id == builtin::ROOT_ID
    }

    pub(crate) fn link(&'static self) -> Link {
        self.this
    }

    /// The catalog the shape is of, if it was read at run time.
    pub(crate) fn catalog(&self) -> Option<&'static Catalog> {
        match self.this {
            Link::Declared(_) | Link::Known(_) => None,
            Link::Catalog(catalog, _) => Some(catalog),
        }
    }

    /// The shape itself, its parent, and so on up to the root.
    pub(crate) fn lineage(&'static self) -> impl Iterator<Item = &'static ShapeMeta> {
        std::iter::successors(Some(self), |shape| shape.parent())
    }

    /// As [`property`](Self::property), and `$type` on every shape.
    pub(crate) fn query_property(&'static self, label: &str) -> Option<&'static PropertyMeta> {
        if label == "$type" {
            Some(builtin::types_property())
        } else {
            self.property(label)
        }
    }

    /// What is wrong with the declaration of the shape or of one it extends.
    pub fn check(&'static self) -> Result<(), Error> {
        Error::many(ErrorKind::Shape, self.problems())
    }

    pub(crate) fn problems(&'static self) -> Vec<String> {
        self.lineage().flat_map(|shape| shape.own_problems().iter().cloned()).collect()
    }

    /// Overrides are compared here and not in the declaration, because a property may have the very
    /// shape that is being declared.
    fn own_problems(&'static self) -> &'static [String] {
        self.checked.get_or_init(|| {
            let mut problems = self.problems.clone();
            // A catalog warns of these where it is made: its shapes are used all the same.
            if self.catalog().is_none() {
                problems.extend(self.override_problems());
            }
            problems
        })
    }

    pub(crate) fn override_problems(&'static self) -> impl Iterator<Item = String> {
        let parent = self.parent().into_iter();
        parent.flat_map(move |parent| {
            self.properties.iter().filter_map(move |property| override_problem(self, property, parent))
        })
    }
}

fn override_problem(
    shape: &'static ShapeMeta,
    property: &'static PropertyMeta,
    parent: &'static ShapeMeta,
) -> Option<String> {
    let refused =
        |reason: String| Some(format!("Invalid override for {}.{}: {reason}", shape.name, property.label));
    let Some(base) = parent.property(&property.label) else {
        let path = property.path.canonical();
        let same = parent
            .lineage()
            .flat_map(|ancestor| &ancestor.properties)
            .find(|inherited| inherited.path.canonical() == path)?;
        return refused(format!(
            "the path {path} is already declared as the inherited property '{}'; redeclare it under that label.",
            same.label
        ));
    };
    if let (Some(low), Some(own)) = (base.min_count, property.min_count) {
        if own < low {
            return refused(format!("min_count cannot be lowered ({low} -> {own})."));
        }
    }
    if let (Some(high), Some(own)) = (base.max_count, property.max_count) {
        if own > high {
            return refused(format!("max_count cannot be increased ({high} -> {own})."));
        }
    }
    // The furthest shape that conflicts: those below it may only have inherited the count.
    let conflicting = |conflicts: &dyn Fn(&PropertyMeta) -> bool| {
        let own = parent.lineage().filter_map(|above| {
            above.properties.iter().find(|own| own.label == property.label).map(|own| (above, own))
        });
        own.filter(|(_, own)| !own.deactivated && conflicts(own)).last()
    };
    if let Some(max) = property.max_count {
        if let Some((above, own)) = conflicting(&|own| own.min_count.is_some_and(|min| min > max)) {
            let advice = if max == 0 { "Make it optional" } else { "Lower its min_count" };
            return refused(format!(
                "max_count {max} is below the min_count {} of {above}, which requires the property. \
                 {advice} in {above}, or do not extend {above}.",
                own.min_count.unwrap_or_default(),
                above = above.name,
            ));
        }
    }
    if let Some(min) = property.min_count {
        if let Some((above, own)) = conflicting(&|own| own.max_count.is_some_and(|max| max < min)) {
            let max = own.max_count.unwrap_or_default();
            let advice = if max == 0 {
                "disallows the property. Allow it"
            } else {
                "allows no more. Raise its max_count"
            };
            return refused(format!(
                "min_count {min} is above the max_count {max} of {above}, which {advice} in {above}, \
                 or do not extend {above}.",
                above = above.name,
            ));
        }
    }
    if let (Some(wide), Some(own)) = (base.node_kind, property.node_kind) {
        if !own.within(wide) {
            return refused(format!("node_kind cannot be widened ({} -> {}).", wide.iri(), own.iri()));
        }
    }
    if let (Some(datatype), Some(own)) = (&base.datatype, &property.datatype) {
        if own != datatype {
            return refused(format!("datatype cannot change ({datatype} -> {own})."));
        }
    }
    if let (Some(wide), Some(own)) = (base.value_shape, property.value_shape) {
        if !own.get().is_a(wide.get()) {
            return refused(format!(
                "value shape {} is not {} or a sub-shape of it.",
                own.get().id,
                wide.get().id
            ));
        }
    }
    if base.contains && !property.contains {
        return refused("contains cannot be dropped (the inherited property owns its values).".to_owned());
    }
    if base.list != property.list {
        return refused(if base.list {
            "a list property stays a list (its value is one rdf:List).".to_owned()
        } else {
            "a property that is not a list cannot become one.".to_owned()
        });
    }
    if base.list_member_kind.is_some() && base.list_member_kind != property.list_member_kind {
        return refused("the members of a list cannot change kind.".to_owned());
    }
    if !base.deactivated && property.deactivated {
        return refused(
            "an inherited active property cannot be deactivated (its constraints still apply to the sub-shape)."
                .to_owned(),
        );
    }
    let (inherited, own) = (base.path.canonical(), property.path.canonical());
    if inherited != own {
        return refused(format!("path cannot change ({inherited} -> {own})."));
    }
    None
}

impl Details {
    /// A limit that no value of a field of this type is ever checked against.
    fn unfit(&self, value: &ValueSpec) -> Option<&'static str> {
        let of_text = self.min_length.is_some()
            || self.max_length.is_some()
            || self.pattern.is_some()
            || self.language_in.is_some()
            || self.unique_lang.is_some();
        let bounds = [self.min_inclusive, self.max_inclusive, self.min_exclusive, self.max_exclusive];
        let of_number = bounds.iter().any(Option::is_some);
        let is_literal = value.node_kind == Some(NodeKind::Literal);
        match (value.text, is_literal && value.datatype.is_some()) {
            (false, true) if of_text => Some(
                "min_length, max_length, pattern, language_in and unique_lang are about texts, and this field holds none: say \
                 min_inclusive or max_inclusive, or make it a `String`.",
            ),
            (true, _) if of_number => Some(
                "min_inclusive, max_inclusive and their like are about numbers, and this field holds texts: say \
                 min_length or max_length, or give it a number type.",
            ),
            _ => None,
        }
    }
}

impl PropertyMeta {
    /// The IRI of the property: the shape that declares it, a dot, the label.
    pub fn id(&self) -> &str {
        &self.id
    }

    /// The name of the property on the wire.
    pub fn label(&self) -> &str {
        &self.label
    }

    /// How the property is reached in the data.
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// The least number of values, when declared.
    pub fn min_count(&self) -> Option<u32> {
        self.min_count
    }

    /// The highest number of values, when declared.
    pub fn max_count(&self) -> Option<u32> {
        self.max_count
    }

    /// Whether the values are nodes, literals or either.
    pub fn node_kind(&self) -> Option<NodeKind> {
        self.node_kind
    }

    /// The IRI of the datatype of literal values.
    pub fn datatype(&self) -> Option<&str> {
        self.datatype.as_deref()
    }

    /// The class that the values are instances of.
    pub fn class(&self) -> Option<&str> {
        self.class.as_deref()
    }

    /// The shape of the values.
    pub fn value_shape(&self) -> Option<&'static ShapeMeta> {
        self.value_shape.map(Link::get)
    }

    /// Whether the node owns the values: they are deleted with it.
    pub fn contains(&self) -> bool {
        self.contains
    }

    /// Whether the value is one ordered `rdf:List`.
    pub fn is_list(&self) -> bool {
        self.list
    }

    /// Whether a node has at most one value.
    pub(crate) fn is_single(&self) -> bool {
        self.max_count == Some(1)
    }

    /// The shape that declares the property.
    pub fn owner(&self) -> &'static ShapeMeta {
        self.owner.get()
    }

    /// The property as the contract writes it. For tools and tests; queries never carry it.
    pub fn to_json(&self) -> String {
        let details = &self.details;
        let number = |value: Option<f64>| value.map(Json::Number);
        let count = |value: Option<u32>| value.map(|value| Json::Number(f64::from(value)));
        let text = |value: &Option<String>| value.as_ref().map(Json::string);
        let node = |value: &Option<String>| value.as_deref().map(id_json);
        let flag = |value: bool| value.then_some(Json::Bool(true));
        let mut out = crate::json::Object::new();
        out.put("id", Json::string(&self.id));
        out.put("label", Json::string(&self.label));
        out.put("path", self.path.to_json());
        out.put_some("name", text(&details.name));
        out.put_some("description", text(&details.description));
        out.put_some("minCount", count(self.min_count));
        out.put_some("maxCount", count(self.max_count));
        out.put_some("datatype", node(&self.datatype));
        out.put_some("class", node(&self.class));
        out.put_some("contains", flag(self.contains));
        out.put_some("equalsConstraint", node(&details.equals));
        out.put_some("disjoint", node(&details.disjoint));
        out.put_some("lessThan", node(&details.less_than));
        out.put_some("lessThanOrEquals", node(&details.less_than_or_equals));
        out.put_some("minInclusive", number(details.min_inclusive));
        out.put_some("maxInclusive", number(details.max_inclusive));
        out.put_some("minExclusive", number(details.min_exclusive));
        out.put_some("maxExclusive", number(details.max_exclusive));
        out.put_some("minLength", count(details.min_length));
        out.put_some("maxLength", count(details.max_length));
        out.put_some("pattern", details.pattern.as_ref().map(|pattern| Json::string(&pattern.source)));
        out.put_some(
            "patternFlags",
            details.pattern.as_ref().filter(|p| !p.flags.is_empty()).map(|p| Json::string(&p.flags)),
        );
        out.put_some(
            "languageIn",
            details.language_in.as_ref().map(|tags| Json::Array(tags.iter().map(Json::string).collect())),
        );
        out.put_some("uniqueLang", details.unique_lang.map(Json::Bool));
        out.put_some("hasValueConstraint", details.has_value.as_ref().map(Constant::to_json));
        out.put_some("defaultValue", details.default_value.as_ref().map(Constant::to_json));
        if !details.one_of.is_empty() {
            out.put("in", Json::Array(details.one_of.iter().map(Constant::to_json).collect()));
        }
        out.put_some("sortBy", details.sort_by.as_ref().map(Path::to_json));
        out.put_some("list", flag(self.list));
        out.put_some("listMemberKind", self.list_member_kind.map(|kind| id_json(kind.iri().as_str())));
        out.put_some("order", number(details.order));
        out.put_some("group", node(&details.group));
        out.put_some("displayRank", number(details.display_rank));
        out.put_some("displayHidden", details.display_hidden.map(Json::Bool));
        out.put_some("deactivated", flag(self.deactivated).or(details.deactivated.map(Json::Bool)));
        out.put_some("nodeKind", self.node_kind.map(|kind| id_json(kind.iri().as_str())));
        out.put_some("valueShape", self.value_shape().map(|shape| id_json(&shape.id)));
        out.into_json().to_text()
    }
}

impl ShapeMeta {
    /// The shape as the contract writes it, without its properties. For tools and tests.
    pub fn to_json(&self) -> String {
        let flag = |value: bool| value.then_some(Json::Bool(true));
        let mut out = crate::json::Object::new();
        out.put("name", Json::string(&self.name));
        out.put("package", Json::string(&self.package));
        out.put_some("builtIn", flag(self.built_in));
        out.put("id", Json::string(&self.id));
        out.put_some("description", self.description.as_ref().map(Json::string));
        out.put_some("dependent", flag(self.dependent));
        out.put_some("sharedTargetClass", flag(self.shared_target_class));
        out.put_some("closed", self.closed.map(Json::Bool));
        if !self.ignored_properties.is_empty() {
            out.put(
                "ignoredProperties",
                Json::Array(self.ignored_properties.iter().map(|id| id_json(id)).collect()),
            );
        }
        out.put_some("extends", self.extends.map(|parent| id_json(&parent.get().id)));
        out.put_some("targetClass", self.target_class.as_deref().map(id_json));
        out.into_json().to_text()
    }
}

impl ShapeMeta {
    /// A shape of a catalog.
    pub(crate) fn of_data(data: &ShapeData, this: Link, find: &Linker, problems: &mut Vec<String>) -> Self {
        let name = data.id.rsplit(['/', '#']).next().unwrap_or_default();
        let extends = data.extends.as_deref().filter(|parent| *parent != builtin::ROOT_ID);
        ShapeMeta {
            this,
            declared_by: "a shape of a catalog",
            id: data.id.clone(),
            name: data.label.clone().unwrap_or_else(|| name.to_owned()),
            package: String::new(),
            package_iri: String::new(),
            description: data.description.clone(),
            dependent: data.dependent,
            shared_target_class: data.shared_target_class,
            closed: data.closed,
            ignored_properties: data.ignored_properties.clone(),
            extends: extends.and_then(|parent| find.find(parent)),
            absent_parent: extends.filter(|parent| find.find(parent).is_none()).map(str::to_owned),
            target_class: data.target_class.clone(),
            properties: data
                .properties
                .iter()
                .map(|property| PropertyMeta::of_data(property, &data.id, this, find, problems))
                .collect(),
            built_in: false,
            problems: Vec::new(),
            checked: OnceLock::new(),
        }
    }
}

impl PropertyMeta {
    fn of_data(
        data: &PropertyData,
        shape: &str,
        owner: Link,
        find: &Linker,
        problems: &mut Vec<String>,
    ) -> Self {
        let id = format!("{shape}.{}", data.label);
        problems.extend(data.path.problem().map(|problem| format!("{id}: {problem}")));
        let pattern = data.pattern.as_deref().map(|source| Pattern {
            source: escape_pattern(source),
            flags: sorted_flags(data.pattern_flags.as_deref().unwrap_or_default()),
        });
        let regex = pattern.as_ref().and_then(|pattern| {
            pattern.compile().map_err(|problem| problems.push(format!("{id}: {problem}."))).ok()
        });
        PropertyMeta {
            owner,
            id,
            label: data.label.clone(),
            path: data.path.clone(),
            min_count: data.min_count,
            max_count: data.max_count,
            node_kind: data.node_kind,
            datatype: data.datatype.clone(),
            text: false,
            class: data.class.clone(),
            value_shape: data.value_shape.as_deref().and_then(|shape| find.find(shape)),
            contains: data.contains,
            list: data.list,
            list_member_kind: data.list_member_kind,
            deactivated: data.deactivated.unwrap_or(false),
            details: Details {
                name: data.name.clone(),
                description: data.description.clone(),
                order: data.order,
                group: data.group.clone(),
                display_rank: data.display_rank,
                display_hidden: data.display_hidden,
                deactivated: data.deactivated,
                min_length: data.min_length,
                max_length: data.max_length,
                min_inclusive: data.min_inclusive,
                max_inclusive: data.max_inclusive,
                min_exclusive: data.min_exclusive,
                max_exclusive: data.max_exclusive,
                pattern,
                one_of: data.one_of.clone().unwrap_or_default(),
                has_value: data.has_value.clone(),
                default_value: data.default_value.clone(),
                equals: data.equals.clone(),
                disjoint: data.disjoint.clone(),
                less_than: data.less_than.clone(),
                less_than_or_equals: data.less_than_or_equals.clone(),
                sort_by: data.sort_by.clone(),
                language_in: data.language_in.clone(),
                unique_lang: data.unique_lang,
            },
            regex,
        }
    }
}

/// What the Rust type of a field says about a property.
#[derive(Clone, Debug)]
pub struct ValueSpec {
    pub(crate) node_kind: Option<NodeKind>,
    /// The datatype a number, a boolean or a date has unless the declaration names another.
    pub(crate) datatype: Option<Iri>,
    pub(crate) value_shape: Option<ShapeRef>,
    /// Texts and nothing else, whatever the datatype.
    pub(crate) text: bool,
}

impl ValueSpec {
    /// Values of another shape.
    pub fn shape(shape: ShapeRef) -> Self {
        ValueSpec { node_kind: Some(NodeKind::Iri), datatype: None, value_shape: Some(shape), text: false }
    }

    pub(crate) fn node() -> Self {
        ValueSpec { node_kind: Some(NodeKind::Iri), datatype: None, value_shape: None, text: false }
    }

    pub(crate) fn anything() -> Self {
        ValueSpec { node_kind: None, datatype: None, value_shape: None, text: false }
    }

    pub(crate) fn literal(datatype: Option<Iri>) -> Self {
        ValueSpec { node_kind: Some(NodeKind::Literal), datatype, value_shape: None, text: false }
    }

    pub(crate) fn text() -> Self {
        ValueSpec { text: true, ..ValueSpec::literal(None) }
    }
}

/// What the whole type of a field says: its values and how many there are.
#[derive(Clone, Debug)]
pub struct FieldSpec {
    pub(crate) value: ValueSpec,
    pub(crate) min_count: Option<u32>,
    pub(crate) max_count: Option<u32>,
    pub(crate) list: bool,
}

/// A shape being declared. The derive writes these calls; [`PropertyDef`] is its counterpart.
#[derive(Debug)]
pub struct ShapeDef(ShapeMeta);

#[allow(missing_docs)]
impl ShapeDef {
    pub fn new<'a>(name: &str, package: impl Into<Package<'a>>, this: ShapeRef) -> Self {
        let package = package.into();
        ShapeDef(ShapeMeta {
            this: Link::Declared(this),
            declared_by: "linked_core",
            id: package.shape_iri(name),
            name: name.to_owned(),
            package: package.name().to_owned(),
            package_iri: package.iri(),
            description: None,
            dependent: false,
            shared_target_class: false,
            closed: None,
            ignored_properties: Vec::new(),
            extends: None,
            absent_parent: None,
            target_class: None,
            properties: Vec::new(),
            built_in: false,
            problems: Vec::new(),
            checked: OnceLock::new(),
        })
    }

    pub fn declared_by(mut self, name: &'static str) -> Self {
        self.0.declared_by = name;
        self
    }

    fn term(&mut self, what: &str, iri: impl Into<Term>) -> String {
        let name = self.0.name.clone();
        iri.into().resolve(&mut self.0.problems, || format!("{what} of {name}"))
    }

    pub fn extends(mut self, parent: ShapeRef) -> Self {
        // Extending the root is what every shape does; the contract leaves it out.
        self.0.extends = (!parent().is_root()).then_some(Link::Declared(parent));
        self
    }

    pub fn target_class(mut self, class: impl Into<Term>) -> Self {
        self.0.target_class = Some(self.term("the target class", class));
        self
    }

    pub fn description(mut self, text: impl Into<String>) -> Self {
        self.0.description = Some(text.into()).filter(|text| !text.is_empty());
        self
    }

    pub fn dependent(mut self) -> Self {
        self.0.dependent = true;
        self
    }

    pub fn shared_target_class(mut self) -> Self {
        self.0.shared_target_class = true;
        self
    }

    pub fn closed(mut self, closed: bool) -> Self {
        self.0.closed = Some(closed);
        self
    }

    pub fn ignored_property(mut self, property: impl Into<Term>) -> Self {
        let property = self.term("an ignored property", property);
        self.0.ignored_properties.push(property);
        self
    }

    pub(crate) fn built_in(mut self) -> Self {
        self.0.built_in = true;
        self
    }

    pub fn property(mut self, property: PropertyDef) -> Self {
        let inherited = self.0.parent().and_then(|parent| parent.property(&property.label));
        let shape = &self.0;
        let (property, problems) = property.finish(shape, inherited);
        self.0.problems.extend(problems);
        self.0.properties.push(property);
        self
    }

    pub fn build(mut self) -> ShapeMeta {
        if self.0.target_class.is_none() {
            self.0.target_class = self.0.parent().and_then(|parent| parent.target_class.clone());
        }
        self.0
    }
}

/// An IRI in a declaration: a string, which may use a prefix, or an [`Iri`].
#[derive(Clone, Debug)]
pub struct Term {
    text: String,
    exact: bool,
}

/// The terms of SHACL for what a property's values are: one, `shacl::IRI`, or a list.
#[derive(Clone, Debug)]
pub struct NodeKinds(Vec<Iri>);

impl From<Iri> for NodeKinds {
    fn from(kind: Iri) -> Self {
        NodeKinds(vec![kind])
    }
}

impl<const N: usize> From<[Iri; N]> for NodeKinds {
    fn from(kinds: [Iri; N]) -> Self {
        NodeKinds(kinds.into())
    }
}

impl From<&str> for Term {
    fn from(text: &str) -> Self {
        Term { text: text.to_owned(), exact: false }
    }
}

impl From<Iri> for Term {
    fn from(iri: Iri) -> Self {
        Term { text: iri.into(), exact: true }
    }
}

impl From<&Iri> for Term {
    fn from(iri: &Iri) -> Self {
        iri.clone().into()
    }
}

impl Term {
    fn resolve(self, problems: &mut Vec<String>, place: impl Fn() -> String) -> String {
        if self.exact {
            return self.text;
        }
        expand_term(&self.text).unwrap_or_else(|problem| {
            problems.push(format!("{}: {problem}", place()));
            self.text
        })
    }
}

/// A property being declared.
#[derive(Debug)]
pub struct PropertyDef {
    label: String,
    path: Path,
    spec: FieldSpec,
    min_count: Option<u32>,
    max_count: Option<u32>,
    node_kind: Option<NodeKinds>,
    datatype: Option<Term>,
    class: Option<Term>,
    contains: Option<bool>,
    disallow: bool,
    details: Details,
    terms: Vec<(&'static str, Term)>,
}

macro_rules! setters {
    ($($name:ident: $type:ty;)*) => {$(
        pub fn $name(mut self, value: impl Into<$type>) -> Self {
            self.details.$name = Some(value.into());
            self
        }
    )*};
}

macro_rules! term_setters {
    ($($name:ident)*) => {$(
        pub fn $name(mut self, iri: impl Into<Term>) -> Self {
            self.terms.push((stringify!($name), iri.into()));
            self
        }
    )*};
}

#[allow(missing_docs)]
impl PropertyDef {
    pub fn new(label: &str, path: impl Into<Path>, spec: FieldSpec) -> Self {
        PropertyDef {
            label: label.to_owned(),
            path: path.into(),
            spec,
            min_count: None,
            max_count: None,
            node_kind: None,
            datatype: None,
            class: None,
            contains: None,
            disallow: false,
            details: Details::default(),
            terms: Vec::new(),
        }
    }

    pub fn min_count(mut self, count: u32) -> Self {
        self.min_count = Some(count);
        self
    }

    pub fn max_count(mut self, count: u32) -> Self {
        self.max_count = Some(count);
        self
    }

    pub fn node_kind(mut self, kind: impl Into<NodeKinds>) -> Self {
        self.node_kind = Some(kind.into());
        self
    }

    pub fn datatype(mut self, datatype: impl Into<Term>) -> Self {
        self.datatype = Some(datatype.into());
        self
    }

    pub fn class(mut self, class: impl Into<Term>) -> Self {
        self.class = Some(class.into());
        self
    }

    pub fn name(mut self, name: impl Into<String>) -> Self {
        self.details.name = Some(name.into()).filter(|name| !name.is_empty());
        self
    }

    pub fn description(mut self, text: impl Into<String>) -> Self {
        self.details.description = Some(text.into()).filter(|text| !text.is_empty());
        self
    }

    pub fn contains(mut self, contains: bool) -> Self {
        self.contains = Some(contains);
        self
    }

    pub fn disallow(mut self) -> Self {
        self.disallow = true;
        self
    }

    setters! {
        order: f64; display_rank: f64; display_hidden: bool;
        deactivated: bool; min_length: u32; max_length: u32; min_inclusive: f64; max_inclusive: f64;
        min_exclusive: f64; max_exclusive: f64; has_value: Constant; default_value: Constant;
        sort_by: Path; unique_lang: bool;
    }

    term_setters!(group equals disjoint less_than less_than_or_equals);

    pub fn pattern(mut self, source: &str, flags: &str) -> Self {
        self.details.pattern = Some(Pattern { source: escape_pattern(source), flags: sorted_flags(flags) });
        self
    }

    pub fn language_in<T: Into<String>>(mut self, tags: impl IntoIterator<Item = T>) -> Self {
        self.details.language_in = Some(tags.into_iter().map(Into::into).collect());
        self
    }

    pub fn one_of(mut self, value: impl Into<Constant>) -> Self {
        self.details.one_of.push(value.into());
        self
    }

    fn finish(mut self, shape: &ShapeMeta, inherited: Option<&PropertyMeta>) -> (PropertyMeta, Vec<String>) {
        let mut problems = Vec::new();
        let label = self.label;
        let id = format!("{}.{label}", shape.id);
        let place = format!("{}.{label}", shape.name);

        if self.disallow {
            return match inherited {
                Some(inherited) => {
                    let mut copy =
                        PropertyMeta { id, owner: shape.this, max_count: Some(0), ..inherited.clone() };
                    if copy.deactivated {
                        // The prohibition is active. What the inactive property asks for would need a value.
                        copy.deactivated = false;
                        copy.details.deactivated = Some(false);
                        copy.min_count = None;
                        copy.details.has_value = None;
                        copy.details.equals = None;
                    }
                    (copy, problems)
                }
                None => {
                    problems.push(format!("{place} is disallowed, but no shape it extends declares it."));
                    let nothing = PropertyDef::new(&label, "urn:nothing", self.spec).max_count(0);
                    (nothing.finish(shape, None).0, problems)
                }
            };
        }
        if label.starts_with('$') {
            problems.push(format!(
                "Property label '{label}' is reserved: names that start with `$` are facts about the node."
            ));
        }
        problems.extend(name_problem(&label).map(|problem| format!("{place}: {problem}")));
        if ["and", "or", "not"].contains(&label.as_str()) {
            problems.push(format!(
                "Property label '{label}' is reserved: `and`, `or` and `not` combine conditions on the wire. \
                 Give the property another label with `label = \"…\"`."
            ));
        }
        problems.extend(self.path.problem().map(|problem| format!("{place}: {problem}")));

        for (name, term) in std::mem::take(&mut self.terms) {
            let iri = Some(term.resolve(&mut problems, || format!("{name} of {place}")));
            match name {
                "group" => self.details.group = iri,
                "equals" => self.details.equals = iri,
                "disjoint" => self.details.disjoint = iri,
                "less_than" => self.details.less_than = iri,
                _ => self.details.less_than_or_equals = iri,
            }
        }
        let regex = self.details.pattern.as_ref().and_then(|pattern| match pattern.compile() {
            Ok(regex) => Some(regex),
            Err(problem) => {
                problems.push(format!("{place}: {problem}."));
                None
            }
        });

        let node_kind = self.node_kind.and_then(|kinds| match NodeKind::of(&kinds.0) {
            Ok(kind) => Some(kind),
            Err(problem) => {
                problems.push(format!("{place}: {problem}"));
                None
            }
        });

        let spec = self.spec;
        let own_datatype =
            self.datatype.map(|term| term.resolve(&mut problems, || format!("datatype of {place}")));
        let own_class = self.class.map(|term| term.resolve(&mut problems, || format!("class of {place}")));
        let base = |of: fn(&PropertyMeta) -> Option<String>| inherited.and_then(of);
        let datatype = own_datatype.clone().or_else(|| {
            if own_class.is_some() || spec.value.value_shape.is_some() {
                return None;
            }
            // The type of the field only suggests a datatype, so an inherited one goes first.
            base(|inherited| inherited.datatype.clone())
                .or_else(|| spec.value.datatype.clone().map(String::from))
        });
        if let Some(datatype) = &datatype {
            if spec.value.node_kind == Some(NodeKind::Literal)
                && !holds(spec.value.datatype.as_ref(), datatype)
            {
                problems.push(format!(
                    "{place}: a field of this type cannot hold values of the datatype {datatype}."
                ));
            }
        }
        problems.extend(self.details.unfit(&spec.value).map(|problem| format!("{place}: {problem}")));
        let class = own_class
            .or_else(|| own_datatype.is_none().then(|| base(|inherited| inherited.class.clone())).flatten());
        let value_shape = spec.value.value_shape.map(Link::Declared).or_else(|| {
            let nodes = own_datatype.is_none() && spec.value.node_kind != Some(NodeKind::Literal);
            nodes.then(|| inherited.and_then(|inherited| inherited.value_shape)).flatten()
        });
        let contains = self.contains.unwrap_or_else(|| inherited.is_some_and(|inherited| inherited.contains));
        if self.contains == Some(true) && value_shape.is_none() {
            problems.push(format!(
                "The contains property \"{label}\" needs a shape for its values: ownership follows the value shape \
                 to what it owns in turn."
            ));
        }
        let property = PropertyMeta {
            owner: shape.this,
            id,
            path: self.path,
            min_count: self.min_count.or(spec.min_count).or_else(|| inherited.and_then(|p| p.min_count)),
            max_count: self.max_count.or(spec.max_count).or_else(|| inherited.and_then(|p| p.max_count)),
            node_kind: if spec.list {
                None
            } else {
                node_kind.or(spec.value.node_kind).or_else(|| inherited.and_then(|p| p.node_kind))
            },
            datatype: if spec.list { None } else { datatype },
            text: spec.value.text,
            class: if spec.list { None } else { class },
            value_shape: if spec.list { Some(Link::Declared(builtin::list)) } else { value_shape },
            contains: spec.list || contains,
            list: spec.list,
            list_member_kind: spec.list.then_some(spec.value.node_kind).flatten(),
            deactivated: self
                .details
                .deactivated
                .unwrap_or_else(|| inherited.is_some_and(|inherited| inherited.deactivated)),
            details: self.details,
            regex,
            label,
        };
        if let Some(problem) = count_problem(&property, spec.max_count) {
            problems.push(format!("{place}: {problem}"));
        }
        (property, problems)
    }
}

/// The JSON of the TypeScript library has names that are whole numbers in another order than they
/// are written.
pub(crate) fn name_problem(name: &str) -> Option<String> {
    let is_index = !name.is_empty() && name.bytes().all(|byte| byte.is_ascii_digit());
    is_index
        .then(|| format!("\"{name}\" cannot be a name, because it is a number: use \"n{name}\" or a word."))
}

/// A field that reads one value must have at most one, and a field that reads several must be able
/// to have them: how a query treats the property follows from the type.
fn count_problem(property: &PropertyMeta, of_type: Option<u32>) -> Option<&'static str> {
    match (of_type, property.max_count) {
        (Some(1), Some(0 | 1)) | (None, None) => None,
        (Some(1), _) => Some("a field for one value cannot have a higher max_count; make it a `Vec`."),
        (_, Some(1)) => Some("a `Vec` with max_count 1 holds one value; make it an `Option`."),
        _ => None,
    }
}

/// Whether a field whose type suggests one datatype can hold values of another.
fn holds(suggested: Option<&Iri>, datatype: &str) -> bool {
    let is = |terms: &[Iri]| terms.iter().any(|term| term == datatype);
    let numeric = is(&[xsd::integer, xsd::long, xsd::decimal, xsd::float, xsd::double]);
    let moment = is(&[xsd::date, xsd::dateTime]);
    let known = numeric || moment || is(&[xsd::boolean]);
    match suggested {
        Some(suggested) if *suggested == xsd::boolean => is(&[xsd::boolean]),
        Some(suggested) if [xsd::date, xsd::dateTime].contains(suggested) => moment,
        Some(_) => numeric || !(known || is(&[xsd::string])),
        None => !known,
    }
}

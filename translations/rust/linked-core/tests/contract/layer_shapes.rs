//! The shapes of `shapes-layer.json`, as a developer would declare them.
#![allow(dead_code)]

use linked_core::ontologies::{shacl, xsd};
use linked_core::path::{alt, inv, seq, zero_or_one};
use linked_core::prelude::*;
use linked_core::{Date, DateTime, List, NodeKind, PropertyData, Registry, Resource, ShapeData};

use crate::cases::day;
use crate::shapes::*;

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Topic)]
pub struct SubTopic {
    #[property(path = field("scope"))]
    scope: Option<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Trail"))]
pub struct IndexCard {
    #[property(path = field("heading"))]
    heading: Option<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Trail"))]
pub struct Trail {
    #[property(path = "https://example.org/field/iri")]
    iri: Option<String>,
    #[property(path = "field:prefixed")]
    prefixed: Option<String>,
    #[property(path = "field:a/field:b")]
    sequence: Vec<String>,
    #[property(path = [field("a"), field("b"), field("c")])]
    sequence_list: Vec<String>,
    #[property(path = "field:a|field:b/field:c")]
    alternative: Vec<String>,
    #[property(path = "^field:next")]
    previous: Vec<Trail>,
    #[property(path = "field:next*")]
    zero_or_more: Vec<Trail>,
    #[property(path = "field:next+")]
    one_or_more: Vec<Trail>,
    #[property(path = "field:next?")]
    zero_or_one: Vec<Trail>,
    #[property(path = "(field:a|^field:b)/<https://example.org/field/c>+")]
    grouped: Vec<String>,
    #[property(path = alt([inv(field("a")), zero_or_one([field("b"), field("c")])]))]
    structured: Vec<String>,
    /// One item is the item itself.
    #[property(path = seq([field("single")]), equals = field("iri"))]
    single: Vec<String>,
    /// Owned through a path of more than one step: no single-owner constraint.
    #[property(path = [field("stage"), field("stop")], contains)]
    stops: Vec<Trail>,
}

#[derive(Shape)]
#[shape(
    package = FIELD_NOTES,
    target_class = field("Specimen"),
    description = "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉"
)]
pub struct Specimen {
    #[property(
        path = field("amount"),
        datatype = xsd::decimal,
        min_inclusive = -0.5,
        max_exclusive = 1e21,
        default_value = 1e-7
    )]
    amount: Vec<f64>,
    #[property(path = field("level"), datatype = xsd::integer, in = [3, 1, 2.5], has_value = 3)]
    levels: Vec<f64>,
    #[property(path = field("active"), default_value = false, has_value = true)]
    active: Option<bool>,
    #[property(path = field("seenOn"), default_value = day("2024-02-29"))]
    seen_on: Option<Date>,
    #[property(path = field("opensAt"), datatype = xsd::time, default_value = "09:30:00")]
    opens_at: Option<String>,
    /// Repeated and mixed members, kept in order.
    #[property(path = field("mark"), in = ["b", "a", "b", "", field("Mark"), true])]
    marks: Vec<String>,
    #[property(
        path = field("code"),
        pattern = r#"^\d+/"[\\w]"$"#,
        order = 0,
        display_rank = 2,
        display_hidden = false
    )]
    code: Vec<String>,
    #[property(path = field("habitat"), node_kind = shacl::BlankNode, class = field("Habitat"), min_count = 0)]
    habitats: Vec<Resource>,
    /// Local names Turtle cannot write behind a prefix.
    #[property(path = field("a/b"), has_value = field("ends-with."), default_value = field(""))]
    awkward: Vec<Resource>,
}

#[derive(Shape)]
#[shape(package = ACME)]
pub struct Crate {
    #[property(path = field("lid"), contains)]
    lids: Vec<Crate>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, name = "Section.subsections.singleOwner", target_class = field("Clash"))]
pub struct Clash {}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Patterns"))]
pub struct Patterns {
    #[property(path = field("slash"), pattern = "^a/b$")]
    slash: Vec<String>,
    #[property(path = field("slashEscaped"), pattern = r"^a\/b$")]
    slash_escaped: Vec<String>,
    /// Not escaped inside a class, whatever the class holds.
    #[property(path = field("slashInClass"), pattern = r"[[/\]/]/\[/")]
    slash_in_class: Vec<String>,
    #[property(path = field("lineEnds"), pattern = "a\nb\r[\n]\u{2028}\u{2029}\t")]
    line_ends: Vec<String>,
    /// A line end that has a backslash already keeps one.
    #[property(path = field("lineEndEscaped"), pattern = "a\\\nb\\\\\n")]
    line_end_escaped: Vec<String>,
    #[property(path = field("empty"), pattern = "")]
    empty: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Unsealed"))]
pub struct Unsealed {
    #[property(path = field("stated"), max_count = 3)]
    stated: Vec<String>,
    #[property(path = field("unlimited"))]
    unlimited: Vec<String>,
    #[property(path = field("listed"))]
    listed: List<String>,
    #[property(path = field("narrowed"), max_count = 2)]
    narrowed: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Unsealed, target_class = field("HalfSealed"))]
pub struct HalfSealed {
    #[property(path = field("narrowed"), max_length = 9)]
    narrowed: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = HalfSealed, target_class = field("Sealed"))]
pub struct Sealed {
    #[property(disallow)]
    stated: Vec<String>,
    #[property(disallow)]
    unlimited: Vec<String>,
    #[property(disallow)]
    listed: List<String>,
    #[property(disallow)]
    narrowed: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Unsealed, target_class = field("Restated"))]
pub struct Restated {
    #[property(path = field("unlimited"), max_count = 5)]
    unlimited: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Restated, target_class = field("Resealed"))]
pub struct Resealed {
    #[property(disallow)]
    unlimited: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Sealed, target_class = field("Reopened"))]
pub struct Reopened {
    #[property(path = field("stated"), max_length = 4)]
    stated: Vec<String>,
}

/// A required property that is switched off.
#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Dormant"))]
pub struct Dormant {
    #[property(
        path = field("idle"),
        min_count = 1,
        has_value = "x",
        equals = field("note"),
        max_length = 9,
        deactivated
    )]
    idle: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, extends = Dormant, target_class = field("Awake"))]
pub struct Awake {
    #[property(disallow)]
    idle: Vec<String>,
}

/// Empty texts, which count as values and not as descriptions.
#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Blank"), description = "")]
pub struct Blank {
    #[property(path = field("defaults"), default_value = "")]
    defaults: Vec<String>,
    #[property(path = field("has"), has_value = "")]
    has: Vec<String>,
    #[property(path = field("texts"), name = "", description = "")]
    texts: Vec<String>,
}

/// Texts with a language.
#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Translated"))]
pub struct Translated {
    #[property(path = field("title"), language_in = ["nl", "en-GB"], unique_lang)]
    title: Vec<String>,
    #[property(path = field("code"), pattern = "^a.b$", pattern_flags = "sgmi")]
    code: Vec<String>,
}

fn shape(local: &str) -> String {
    format!("https://linked.cm/shape/field-notes/{local}")
}

/// The shape that is given as data, with everything that a declaration has no word for.
fn extended() -> ShapeData {
    let mut summary = PropertyData::new("summary", field("summary"));
    summary.node_kind = Some(NodeKind::Literal);
    summary.min_count = Some(0);
    summary.language_in = Some(vec!["nl".into(), "en-GB".into()]);
    summary.unique_lang = Some(true);
    summary.flags = Some("i".into());
    summary.pattern = Some(r"^\S".into());
    summary.deactivated = Some(true);
    summary.messages = vec!["No summary".into()];
    summary.severity = Some("http://www.w3.org/ns/shacl#Info".into());
    summary.qualified_min_count = Some(1);
    summary.properties = vec![shape("Entry.code")];
    let mut nothing = PropertyData::new("nothing", field("nothing"));
    nothing.language_in = Some(Vec::new());
    nothing.one_of = Some(Vec::new());

    let mut data = ShapeData::new(shape("Extended"));
    data.target_class = Some(field("Extended").to_string());
    data.extends = Some(shape("Entry"));
    data.dependent = true;
    data.shared_target_class = true;
    data.closed = Some(false);
    data.name = Some("Extended entry".into());
    data.target_subjects_of = vec![field("extends").to_string(), field("code").to_string()];
    data.deactivated = Some(false);
    data.messages = vec!["Not an extended entry".into(), "Zie de \"regels\"".into()];
    data.severity = Some("http://www.w3.org/ns/shacl#Warning".into());
    data.and_shapes = vec![shape("Topic"), shape("Entry")];
    data.xone_shapes = vec![shape("Section")];
    data.not_shape = Some(shape("Route"));
    data.properties = vec![summary, nothing];
    data
}

/// The shapes that the contract gives as data, by the name that the cases have for them.
pub fn data() -> Vec<(String, ShapeData)> {
    let shapes = crate::contract::json("shapes-layer.json")["data"].take();
    let shapes = shapes.as_array().expect("a list").iter();
    let shapes = shapes.map(|shape| ShapeData::from_json(shape).expect("a shape"));
    shapes.map(|shape| (shape.label.clone().expect("a label"), shape)).collect()
}

/// The shapes that every case has registered, unless it names others.
pub fn registry() -> Registry {
    Registry::new()
        .with::<(Person, Employee, Pet, Dog, Metric, Topic, Section, Entry, Article, PressReleaseShape)>()
        .with::<(Route, Part, SubTopic, IndexCard, Trail, Specimen, Crate)>()
}

/// The datatypes follow from the types. Only a decimal has no type of its own here.
#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("NativeTypes"))]
pub struct NativeTypes {
    #[property(path = field("whole"))]
    whole: Option<i32>,
    #[property(path = field("wholes"))]
    wholes: Vec<u64>,
    #[property(path = field("binary"))]
    binary: Option<f32>,
    #[property(path = field("exact"), datatype = xsd::decimal)]
    exact: Option<f64>,
    #[property(path = field("flag"))]
    flag: Option<bool>,
    #[property(path = field("day"))]
    day: Option<Date>,
    #[property(path = field("moment"))]
    moment: Option<DateTime>,
    #[property(path = field("text"))]
    text: Option<String>,
    #[property(path = field("named"), label = "named", datatype = xsd::long)]
    named_long: Option<i64>,
}

/// Those, and the shapes that only a few cases have.
pub fn every_shape() -> Registry {
    registry()
        .with::<(Clash, Patterns, Unsealed, HalfSealed, Sealed, Restated, Resealed, Reopened, Blank)>()
        .with::<(Translated, NativeTypes, Dormant, Awake)>()
}

#[test]
fn shapes_are_read_from_json() {
    let mut made = extended();
    made.label = Some("Extended".into());
    made.properties[0].pattern_flags = Some("i".into());
    assert_eq!(data()[0], ("Extended".to_owned(), made));
}

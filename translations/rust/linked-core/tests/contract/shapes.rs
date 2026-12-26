//! The shapes of the contract, `shapes.json`, as a developer would declare them.
#![allow(dead_code)]

use linked_core::ontologies::{shacl, xsd};
use linked_core::path::{alt, inv, one_or_more, zero_or_more, zero_or_one};
use linked_core::prelude::*;
use linked_core::{iri, Anything, Date, DateTime, Iri, List, Package, Resource, TypedLiteral};

#[path = "../support/span.rs"]
mod span;
pub use span::*;

pub const CORE: Package = Package::new("@_linked/core");
pub const FIELD_NOTES: Package = Package::new("@example/Field_Notes");
pub const ACME: Package = Package::new("acme.inventory").base_uri("https://acme.example.org/");

fn prop(local: &str) -> Iri {
    iri(format!("https://example.org/props/{local}"))
}

fn class(local: &str) -> Iri {
    iri(format!("https://example.org/types/{local}"))
}

fn pp(local: &str) -> Iri {
    iri(format!("linked://pp/{local}"))
}

pub fn field(local: &str) -> Iri {
    iri(format!("https://example.org/field/{local}"))
}

#[derive(Shape)]
#[shape(package = CORE, target_class = class("Person"))]
pub struct Person {
    #[property(path = prop("name"))]
    name: Option<String>,
    #[property(path = prop("hobby"))]
    hobby: Option<String>,
    #[property(path = prop("nickName"))]
    nick_names: Vec<String>,
    #[property(path = prop("birthDate"))]
    birth_date: Option<DateTime>,
    #[property(path = prop("isRealPerson"))]
    is_real_person: Option<bool>,
    #[property(path = prop("bestFriend"))]
    best_friend: Option<Box<Person>>,
    #[property(path = prop("hasFriend"))]
    friends: Vec<Person>,
    #[property(path = prop("hasPet"))]
    pets: Vec<Pet>,
    #[property(path = prop("hasPet"))]
    first_pet: Option<Pet>,
    #[property(path = prop("pluralTestProp"))]
    plural_test_prop: Vec<Person>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person, target_class = class("Employee"))]
pub struct Employee {
    #[property(path = prop("name"))]
    name: Option<String>,
    #[property(path = prop("bestFriend"))]
    best_friend: Option<Box<Employee>>,
    #[property(path = prop("employeeDepartment"))]
    department: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, target_class = class("Pet"))]
pub struct Pet {
    #[property(path = prop("bestFriend"))]
    best_friend: Option<Box<Pet>>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Pet, target_class = class("Dog"))]
pub struct Dog {
    #[property(path = prop("guardDogLevel"))]
    guard_dog_level: Option<i32>,
}

#[derive(Shape)]
#[shape(package = CORE, target_class = class("Metric"))]
pub struct Metric {
    #[property(path = prop("metricScore"), datatype = xsd::decimal)]
    score: Option<f64>,
    #[property(path = prop("metricRating"))]
    rating: Option<f64>,
    #[property(path = prop("metricViews"), datatype = xsd::long)]
    views: Option<i64>,
    #[property(path = prop("metricCount"), label = "count")]
    counted: Option<i32>,
    #[property(path = prop("metricJoinedOn"))]
    joined_on: Option<Date>,
    #[property(path = prop("metricScores"), datatype = xsd::decimal)]
    scores: Vec<f64>,
}

#[derive(Shape)]
#[shape(package = CORE, target_class = pp("Node"))]
pub struct PathNode {
    /// The name of who this node knows.
    #[property(path = [pp("knows"), pp("name")])]
    friend_name: Option<String>,
    #[property(path = alt([pp("email"), pp("phone")]))]
    contact: Vec<String>,
    /// The name of who knows this node.
    #[property(path = [inv(pp("knows")), pp("name").into()])]
    known_by_name: Option<String>,
    #[property(path = [one_or_more(pp("manages")), pp("name").into()])]
    report_names: Vec<String>,
    #[property(path = [zero_or_more(pp("knows")), pp("name").into()])]
    knows_chain_names: Vec<String>,
    #[property(path = [zero_or_one(pp("knows")), pp("name").into()])]
    maybe_known_names: Vec<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Topic"), description = "A subject a note is about.")]
pub struct Topic {
    #[property(path = field("topicName"))]
    name: Option<String>,
    #[property(path = field("broader"))]
    broader: Vec<Topic>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Section"), dependent)]
pub struct Section {
    #[property(path = field("heading"), datatype = xsd::string)]
    heading: String,
    #[property(path = field("position"))]
    position: Option<i32>,
    #[property(path = field("subsection"), contains)]
    subsections: Vec<Section>,
}

#[derive(Shape)]
#[shape(
    package = FIELD_NOTES,
    target_class = field("Entry"),
    description = "Anything with a code.",
    shared_target_class
)]
pub struct Entry {
    #[property(
        path = "field:code",
        datatype = xsd::string,
        name = "Code",
        description = "The code printed on the label.",
        pattern = r"^[a-z]{2}-\d+$",
        pattern_flags = "i",
        min_length = 4,
        max_length = 12,
        order = 1,
        group = field("IdentityGroup"),
        display_rank = 1
    )]
    code: String,
    #[property(path = field("createdAt"), display_hidden)]
    created_at: Option<DateTime>,
    #[property(path = field("remark"), deactivated)]
    remarks: Vec<String>,
    #[property(path = field("legacyId"))]
    legacy_id: Option<String>,
}

#[derive(Shape)]
#[shape(
    package = FIELD_NOTES,
    extends = Entry,
    target_class = field("Article"),
    closed,
    ignored_properties = [field("importedFrom")]
)]
pub struct Article {
    #[property(path = field("title"), datatype = xsd::string, min_length = 1)]
    title: String,
    #[property(path = field("status"), in = ["draft", "published", "archived"], default_value = "draft")]
    status: Option<String>,
    #[property(path = field("rating"), datatype = xsd::decimal, min_inclusive = 0, max_inclusive = 5)]
    rating: Option<f64>,
    #[property(path = field("wordCount"), min_exclusive = 0, max_exclusive = 1_000_000)]
    word_count: Option<i32>,
    #[property(path = field("tag"), disjoint = field("title"))]
    tags: Vec<String>,
    #[property(path = field("published"))]
    published: Option<bool>,
    #[property(
        path = field("publishedOn"),
        less_than_or_equals = field("updatedAt"),
        less_than = field("expiresAt")
    )]
    published_on: Option<Date>,
    #[property(path = field("updatedAt"))]
    updated_at: Option<DateTime>,
    #[property(path = field("embargo"), datatype = xsd::time)]
    embargo: Option<String>,
    #[property(path = field("author"))]
    author: Option<Person>,
    #[property(path = field("section"), contains, sort_by = field("position"))]
    sections: Vec<Section>,
    #[property(path = field("related"))]
    related: Vec<Article>,
    #[property(path = field("topic"), class = field("Topic"))]
    topics: Vec<Resource>,
    #[property(path = field("mainTopic"), class = field("Topic"))]
    main_topic: Option<Resource>,
    #[property(path = field("license"), in = [field("CC0"), field("CC-BY")])]
    license: Option<Resource>,
    #[property(path = field("publisher"), has_value = field("FieldPress"))]
    publisher: Option<Resource>,
    #[property(path = field("source"), node_kind = shacl::IRIOrLiteral)]
    sources: Vec<Anything>,
    #[property(path = field("location"), node_kind = shacl::BlankNodeOrIRI)]
    location: Option<Resource>,
    #[property(path = field("extra"))]
    extra: Vec<Anything>,
    #[property(path = field("keyword"))]
    keywords: List<String>,
    #[property(path = field("contributor"))]
    contributors: List<Resource>,
    #[property(path = field("reference"))]
    references: List<Anything>,
}

#[derive(Shape)]
#[shape(name = "PressRelease", package = FIELD_NOTES, extends = Article, target_class = field("PressRelease"))]
pub struct PressReleaseShape {
    #[property(path = field("title"), max_length = 80)]
    title: String,
    #[property(path = field("contact"), datatype = xsd::string, min_count = 1, max_count = 3)]
    contacts: Vec<String>,
    #[property(disallow)]
    legacy_id: Option<String>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Route"))]
pub struct Route {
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
    previous: Vec<Route>,
    #[property(path = "field:next*")]
    zero_or_more: Vec<Route>,
    #[property(path = "field:next+")]
    one_or_more: Vec<Route>,
    #[property(path = "field:next?")]
    zero_or_one: Vec<Route>,
    #[property(path = "!(field:next|^field:next)")]
    negated: Vec<Route>,
    #[property(path = "(field:a|^field:b)/<https://example.org/field/c>+")]
    grouped: Vec<String>,
    #[property(path = "<urn:field:d>")]
    bracketed: Option<String>,
    #[property(path = alt([inv(field("a")), zero_or_one([field("b"), field("c")])]))]
    structured: Vec<String>,
    #[property(path = field("alias"), equals = field("iri"))]
    aliases: Vec<String>,
}

#[derive(Shape)]
#[shape(package = ACME)]
pub struct Part {
    #[property(path = field("sku"))]
    sku: Option<String>,
}

/// Has values of datatypes that the library does not know.
#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Booking"))]
pub struct Booking {
    #[property(path = field("name"), node_kind = shacl::Literal)]
    name: Option<Anything>,
    #[property(path = field("during"), datatype = field("span"))]
    during: Option<Span>,
    #[property(path = field("break"), datatype = field("span"))]
    breaks: Vec<Span>,
    #[property(path = field("bookingCode"), datatype = field("code"))]
    code: Option<TypedLiteral>,
}

#[derive(Shape)]
#[shape(package = FIELD_NOTES, target_class = field("Notice"))]
pub struct Notice {
    /// White space as JavaScript has it.
    #[property(path = field("blank"), pattern = r"^\s$")]
    blank: Option<String>,
    #[property(path = field("digits"), pattern = r"^\d+$")]
    digits: Option<String>,
    #[property(path = field("word"), pattern = r"^\w+$")]
    word: Option<String>,
    /// One UTF-16 unit, no line end.
    #[property(path = field("unit"), pattern = "^.$")]
    unit: Option<String>,
    /// One code point.
    #[property(path = field("point"), pattern = "^.$", pattern_flags = "u")]
    point: Option<String>,
    /// `\d`, `-` and `x`: no range.
    #[property(path = field("dashed"), pattern = r"^[\d-x]+$")]
    dashed: Option<String>,
    #[property(path = field("letter"), pattern = "^[ks]$", pattern_flags = "i")]
    letter: Option<String>,
    /// Has the long s and the Kelvin sign.
    #[property(path = field("folded"), pattern = r"^\w$", pattern_flags = "iu")]
    folded: Option<String>,
    #[property(path = field("edge"), pattern = r"\bx", pattern_flags = "iu")]
    edge: Option<String>,
    #[property(path = field("line"), pattern = "^ok$", pattern_flags = "m")]
    line: Option<String>,
    #[property(path = field("entry"))]
    entries: Vec<Entry>,
    #[property(path = field("about"), node_kind = shacl::IRIOrLiteral)]
    about: Option<Anything>,
    #[property(path = field("remarks"), node_kind = shacl::Literal)]
    remarks: Vec<Anything>,
    #[property(path = field("subtitle"), node_kind = shacl::Literal)]
    subtitle: Option<Anything>,
}

/// Registers what the queries need: prefixes, and the shapes that are found by class or by IRI.
/// `PathNode` stays out: the library has a shape with its IRI, and two cannot be registered.
pub fn set_up() {
    linked_core::Prefix::add("field", "https://example.org/field/");
    linked_core::Prefix::add("ex", "https://data.example.org/");
    linked_core::registry::register::<(
        Employee,
        Dog,
        Metric,
        Topic,
        PressReleaseShape,
        Route,
        Part,
        Notice,
        Booking,
    )>()
    .expect("shapes with an IRI of their own");
}

use linked_core::ontologies::{shacl, xsd};
use linked_core::{prelude::*, Anything, List};

use crate::shapes::*;
use crate::suite::Feature;

const COMPILER: &str = "the declaration does not compile";

pub fn shape_iri(t: &mut Feature) {
    t.case("package", Article::query());
    t.case("own-root", Part::query());
    t.case("explicit-name", PressReleaseShape::query());
}

pub fn shape_lists(t: &mut Feature) {
    t.no_compile("with-shape", "a list names one type, of its members: `List<Person>`");
    t.no_compile("with-datatype", COMPILER);
    t.no_compile("with-max-count", COMPILER);
    t.no_compile("with-node-kind", COMPILER);
}

#[derive(Shape)]
#[shape(package = CORE)]
struct RelativePath {
    #[property(path = iri("not an iri"))]
    bad: Option<String>,
}

pub fn shape_paths(t: &mut Feature) {
    t.no_compile("empty-step", COMPILER);
    t.shape::<RelativePath>("no-iri");
    t.no_compile("unclosed", COMPILER);
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct LowerMin {
    #[property(path = field("heading"), min_count = 0)]
    heading: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct HigherMax {
    #[property(path = iri("https://example.org/props/name"), max_count = 2)]
    name: Vec<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct OtherDatatype {
    #[property(path = field("position"), datatype = xsd::decimal)]
    position: Option<f64>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct OtherPath {
    #[property(path = field("otherHeading"))]
    heading: String,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct OtherShape {
    #[property(path = iri("https://example.org/props/bestFriend"))]
    best_friend: Option<Pet>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct WiderKind {
    #[property(path = iri("https://example.org/props/name"), node_kind = shacl::IRIOrLiteral)]
    name: Option<Anything>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct NotOwned {
    #[property(path = field("subsection"), contains = false)]
    subsections: Vec<Section>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct NowAList {
    #[property(path = iri("https://example.org/props/nickName"))]
    nick_names: List<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct Deactivates {
    #[property(path = iri("https://example.org/props/hobby"), deactivated)]
    hobby: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Person)]
struct SamePath {
    #[property(path = iri("https://example.org/props/hobby"))]
    pastime: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct DisallowRequired {
    #[property(disallow)]
    heading: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct PlainSection {}

#[derive(Shape)]
#[shape(package = CORE, extends = PlainSection)]
struct DisallowRequiredAbove {
    #[property(disallow)]
    heading: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct MaxBelowMin {
    #[property(path = field("heading"), max_count = 0)]
    heading: Option<String>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct MinAboveMax {
    #[property(path = field("position"), min_count = 2)]
    position: Option<i64>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = Section)]
struct WithoutPosition {
    #[property(disallow)]
    position: Option<i64>,
}

#[derive(Shape)]
#[shape(package = CORE, extends = WithoutPosition)]
struct RequireDisallowed {
    #[property(path = field("position"))]
    position: i64,
}

pub fn shape_inheritance(t: &mut Feature) {
    t.shape::<DisallowRequired>("disallow-required");
    t.shape::<DisallowRequiredAbove>("disallow-required-above");
    t.shape::<MaxBelowMin>("max-below-min");
    t.shape::<MinAboveMax>("min-above-max");
    t.shape::<RequireDisallowed>("require-disallowed");
    t.shape::<LowerMin>("lower-min");
    t.shape::<HigherMax>("higher-max");
    t.shape::<OtherDatatype>("other-datatype");
    t.shape::<OtherPath>("other-path");
    t.shape::<OtherShape>("other-shape");
    t.shape::<WiderKind>("wider-kind");
    t.shape::<NotOwned>("not-owned");
    t.shape::<NowAList>("list");
    t.shape::<Deactivates>("deactivate");
    t.shape::<SamePath>("same-path");
}

pub fn shape_labels(t: &mut Feature) {
    t.no_compile("dollar", COMPILER);
    t.no_compile("and", COMPILER);
}

pub fn shape_owned_refusals(t: &mut Feature) {
    t.no_compile("without-shape", COMPILER);
}

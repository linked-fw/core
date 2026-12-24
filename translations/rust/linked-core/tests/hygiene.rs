//! What the macros write does not touch the names of the program around them.
#![allow(dead_code)]

use linked_core::{fields, Iri, Mutations, Queries, Query, Shape};

/// Names that the macros could use themselves, with another meaning.
mod names {
    use super::Iri;

    pub fn iri(local: &str) -> Iri {
        linked_core::iri(format!("https://mine.example/{local}"))
    }
    pub fn seq(local: &str) -> Iri {
        iri(&format!("seq/{local}"))
    }
    pub fn alt(local: &str) -> Iri {
        iri(&format!("alt/{local}"))
    }
    pub fn inv(local: &str) -> Iri {
        iri(&format!("inv/{local}"))
    }
    pub fn to_path(local: &str) -> Iri {
        iri(&format!("path/{local}"))
    }
    pub const SHAPE: &str = "https://mine.example/SHAPE";
    pub const LIMIT: u16 = 7;
}
use names::{alt, inv, iri, seq, to_path, LIMIT, SHAPE};

// The words of the language that a program can give another meaning.
#[allow(non_camel_case_types)]
type f64 = String;
#[allow(non_camel_case_types)]
type u32 = String;
enum NodeKind {}
struct Path;
#[allow(unused_macros)] // Unused is what it must stay.
macro_rules! stringify {
    ($($any:tt)*) => {
        "mine"
    };
}

// Terms with the names that the macro could use itself.
linked_core::ontology! {
    mod terms = "https://mine.example/" { term, name, Iri, Ontology, Some, None, Option, str, String, core, linked_core }
}

/// Shapes with the names that type parameters usually have.
#[derive(Shape)]
#[shape(package = "hygiene", target_class = SHAPE)]
struct S {
    #[property(path = iri("name"))]
    name: Option<String>,
    #[property(path = seq("c"))]
    c: Vec<C>,
}

#[derive(Shape)]
#[shape(package = "hygiene", target_class = iri("C"))]
struct C {
    #[property(path = alt("s"))]
    s: Option<Box<S>>,
    #[property(path = inv("text"), min_length = LIMIT.into(), max_length = 9, order = 1)]
    text: Option<String>,
    #[property(path = to_path("kind"), node_kind = linked_core::ontologies::shacl::Literal)]
    kind: Option<String>,
    #[property(path = "<urn:a>/^<urn:b>|<urn:c>+")]
    parsed: Vec<String>,
}

#[test]
fn expressions_mean_what_they_mean_around_the_struct() {
    let paths = |shape: &linked_core::ShapeMeta| -> Vec<String> {
        shape.properties().iter().map(linked_core::PropertyMeta::to_json).collect()
    };
    assert_eq!(S::shape().target_class(), Some("https://mine.example/SHAPE"));
    let of_s = paths(S::shape());
    assert!(of_s[0].contains(r#""https://mine.example/name""#), "{}", of_s[0]);
    assert!(of_s[1].contains(r#""https://mine.example/seq/c""#), "{}", of_s[1]);
    let of_c = paths(C::shape());
    for (json, path) in of_c.iter().zip(["alt/s", "inv/text", "path/kind"]) {
        assert!(json.contains(&format!(r#""https://mine.example/{path}""#)), "{json}");
    }
    assert!(of_c[1].contains(r#""minLength":7"#), "{}", of_c[1]);
    assert!(of_c[3].contains(r#"{"inv":{"id":"urn:b"}}"#), "{}", of_c[3]);
}

#[test]
fn a_term_may_have_any_name() {
    assert_eq!(terms::ONTOLOGY.terms().len(), 11);
    assert_eq!(terms::term, terms::ns("term"));
    assert_eq!(terms::None, "https://mine.example/None");
    assert_eq!(terms::linked_core.as_str(), "https://mine.example/linked_core");
}

#[test]
fn types_mean_what_they_mean_around_the_struct() {
    let query = S::select(|s| fields! { who: s.name(), text: s.c().s().c().text() });
    let fields = r#""fields":[{"name":{"customKey":"who"}},{"c.s.c.text":{"customKey":"text"}}]"#;
    assert!(query.to_json().expect("a query").contains(fields), "{query:?}");
    assert!(S::update(|s| s.name().set("Moa")).for_all().to_json().is_ok());
}

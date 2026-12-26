//! Literals of datatypes that Rust has no type for, the types that an application makes for them, and
//! the functions of an extension.

#[path = "support/span.rs"]
mod span;
#[path = "support/mod.rs"]
mod support;

use linked_core::{expr, prelude::*, Extension, Literal, QueryFeature, TypedLiteral, Value};
use serde_json::json;
use span::*;
use support::{block_on, Fake};

const CODE: &str = "https://example.org/field/code";
const OF_SPAN: &str = "https://example.org/field/span";

#[derive(Shape)]
#[allow(dead_code)]
struct Hall {
    #[property(path = "https://example.org/field/name")]
    name: Option<String>,
    #[property(path = "https://example.org/field/during")]
    during: Option<Span>,
    #[property(path = "https://example.org/field/break")]
    breaks: Vec<Span>,
    #[property(path = "https://example.org/field/bookingCode", datatype = "https://example.org/field/code")]
    code: Option<TypedLiteral>,
    #[property(path = "https://example.org/field/note", datatype = "https://example.org/field/code")]
    note: Option<String>,
    #[property(path = "https://example.org/field/any")]
    any: Option<linked_core::Anything>,
}

fn span(text: &str) -> Value {
    json!({"@value": text, "@type": OF_SPAN})
}

fn where_of(query: impl Query) -> Value {
    serde_json::from_str::<Value>(&query.to_json().unwrap()).unwrap()["where"].take()
}

#[test]
fn a_type_of_the_application_is_read_and_one_malformed_value_does_not_fail_the_rest() {
    let store = Fake::new(|_, _| {
        Ok(json!([{
            "id": "ex:a",
            "during": {"lexical": "1..5", "datatype": OF_SPAN},
            "breaks": [span("2..3"), span("lunch"), {"@value": "4..5", "@type": CODE}],
        }]))
    });
    let rows = block_on(Hall::select(|h| (h.during(), h.breaks())).exec_on(&store)).unwrap();
    let (during, breaks) = &rows[0].fields;
    assert_eq!(*during, Some(Ok(Span(1, 5))));
    let kept =
        [Ok(Span(2, 3)), Err(TypedLiteral::new("lunch", OF_SPAN)), Err(TypedLiteral::new("4..5", CODE))];
    assert_eq!(breaks[..], kept);
}

#[test]
fn a_literal_has_one_form_in_answers() {
    let answer = json!([{
        "id": "ex:a",
        "code": {"lexical": "A-1", "datatype": CODE},
        "note": {"lexical": "B", "datatype": CODE},
        "any": {"@value": "C", "@type": CODE},
    }]);
    let store = Fake::new(|_, _| Ok(answer.clone()));
    let query = Hall::select(|h| (h.code(), h.note(), h.any()));
    let rows = block_on(query.clone().exec_on(&store)).unwrap();
    let (code, note, any) = rows[0].fields.clone();
    assert_eq!(code, Some(TypedLiteral::new("A-1", CODE)));
    assert_eq!(note.as_deref(), Some("B"));
    assert_eq!(any, Some(json!({"@value": "C", "@type": CODE})));
    let checked = query.check_answer(answer.clone()).unwrap();
    assert_eq!(checked[0]["code"], json!({"@value": "A-1", "@type": CODE}));

    // What is no literal at all does not fit.
    let store = Fake::new(|_, _| Ok(json!([{"id": "ex:a", "code": {"@value": 1, "@type": CODE}}])));
    let error = block_on(Hall::select(|h| h.code()).exec_on(&store)).unwrap_err();
    assert!(error.to_string().contains("[0].code"), "{error}");
}

#[test]
fn a_computed_value_has_its_type_too() {
    let store = |answer: Value| {
        let mut store = Fake::new(move |_, _| Ok(json!([{"id": "ex:a", "wide": answer, "long": 7}])));
        store.supports.push(QueryFeature::Extension("span"));
        store
    };
    let query = || {
        Hall::select(|h| {
            linked_core::fields! { wide: h.breaks().hull().widen(1), long: h.during().measure() }
        })
    };
    let rows = block_on(query().exec_on(&store(span("0..6")))).unwrap();
    assert_eq!((rows[0].wide.clone(), rows[0].long), (Some(Ok(Span(0, 6))), Some(7.0)));
    let rows = block_on(query().exec_on(&store(Value::Null))).unwrap();
    assert_eq!(rows[0].wide, None);
}

#[test]
fn a_query_that_calls_an_extension_goes_only_to_a_store_that_has_it() {
    let store = Fake::new(|_, text| panic!("sent {text}"));
    for error in [
        block_on(Hall::select(|h| h.during().measure().named("long")).exec_on(&store)).unwrap_err(),
        block_on(Hall::query().where_(|h| h.during().equals(Span(1, 2))).count().exec_on(&store))
            .unwrap_err(),
        block_on(Hall::delete_where(|h| h.during().measure().gt(1)).exec_on(&store)).unwrap_err(),
    ] {
        assert!(error.to_string().contains("needs 'span'"), "{error}");
    }
}

#[test]
fn an_extension_is_named_wherever_it_is_called() {
    let deep = [
        Hall::select(|h| h.breaks().where_(|b| b.overlaps(Span(1, 2)))).to_json(),
        Hall::query().minus(|h| h.during().measure().gt(1)).to_json(),
        Hall::select(|h| h.name())
            .where_(|h| Hall::match_(|o| o.during().equals(h.during())).some_exist())
            .to_json(),
        Hall::select(|h| expr::if_then(h.during().measure().gt(1), "long", "short").named("x")).to_json(),
        Hall::select(|h| {
            Hall::match_(|o| o.name().equals(h.name())).select(|o| o.during().measure().named("x")).named("y")
        })
        .to_json(),
    ];
    for json in deep {
        let json = json.unwrap();
        assert!(json.contains(r#""op":"select","requires":["span"],"#), "{json}");
    }
}

#[test]
fn a_replaced_equals_leaves_no_other_way_to_compare_texts() {
    let during = |h: &HallFields<Hall, linked_core::One>| h.during();
    assert_eq!(
        where_of(Hall::query().where_(|h| !during(&h).equals(Span(1, 2)))),
        json!({"not": ["span.same", {"@path": "during"}, span("1..2")]})
    );
    let refused = [
        Hall::query().where_(|h| during(&h).not_equals(Span(1, 2))).to_json(),
        Hall::query().where_(|h| during(&h).one_of([Span(1, 2)])).to_json(),
        Hall::query().where_(|h| h.breaks().equals(Span(1, 2))).to_json(),
    ];
    for refused in refused {
        assert!(refused.unwrap_err().to_string().contains("'span.same'"));
    }
    // A plain literal has them all.
    let code = || TypedLiteral::new("A", CODE);
    assert_eq!(
        where_of(Hall::query().where_(|h| h.code().not_one_of([code(), code()]))),
        json!({"code": {"notOneOf": [{"@value": "A", "@type": CODE}, {"@value": "A", "@type": CODE}]}})
    );
}

#[test]
fn an_extension_has_only_the_functions_it_names() {
    let wrong = SPAN.call::<expr::kind::Number>("measured", [expr::arg::<Span>(Span(1, 2))]);
    let error = Hall::select(|_| wrong.named("x")).to_json().unwrap_err();
    assert_eq!(error.to_string(), "The query extension 'span' has no function 'measured'.");
    let functions: Vec<_> = SPAN.functions().iter().map(|f| (f.name(), f.trailing().len())).collect();
    assert_eq!(functions[..2], [("overlaps", 0), ("measure", 1)]);
}

#[test]
fn registering_again_replaces_an_extension() {
    #[derive(Clone, Literal)]
    #[literal(datatype = "https://example.org/field/replaced")]
    struct Replaced(String);
    impl std::fmt::Display for Replaced {
        fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
            f.write_str(&self.0)
        }
    }
    impl std::str::FromStr for Replaced {
        type Err = std::convert::Infallible;
        fn from_str(text: &str) -> Result<Self, Self::Err> {
            Ok(Replaced(text.to_owned()))
        }
    }
    let first = Extension::define("replaced").datatype::<Replaced>();
    first.clone().register().unwrap();
    first.register().unwrap();
    let error = Extension::define("another").datatype::<Replaced>().register().unwrap_err();
    assert!(error.to_string().contains("belongs to the extension 'replaced'"));
    Extension::define("replaced").register().unwrap();
    Extension::define("another").datatype::<Replaced>().register().unwrap();
}

#[test]
fn a_property_by_name_takes_the_methods_of_an_extension() {
    let query = linked_core::Select::from_shape(Hall::shape()).where_(|h| {
        h.value("during").overlaps(Span(1, 2)) & h.value("code").equals(TypedLiteral::new("A", CODE))
    });
    let json = query.to_json().unwrap();
    assert!(json.contains(r#""requires":["span"]"#), "{json}");
}

#[test]
fn a_literal_keeps_its_text_as_it_is() {
    #[derive(Shape)]
    #[allow(dead_code)]
    struct Coded {
        #[property(path = "https://example.org/field/list")]
        codes: linked_core::List<TypedLiteral>,
        #[property(path = "https://example.org/field/span")]
        spans: linked_core::List<Span>,
    }
    let create = Coded::create(|c| {
        (c.codes().set([TypedLiteral::new("ex:a \"b\"", "ex:code")]), c.spans().set([Span(1, 2)]))
    });
    let json: Value = serde_json::from_str(&create.to_json().unwrap()).unwrap();
    assert_eq!(json["data"]["codes"], json!({"@list": [{"@value": "ex:a \"b\"", "@type": "ex:code"}]}));
    assert_eq!(json["data"]["spans"], json!({"@list": [span("1..2")]}));
    assert_eq!(json.get("requires"), None);
}

#[test]
fn a_create_calls_no_extension() {
    let error = Hall::create(|h| h.during().set(h.during().widen(1))).to_json().unwrap_err();
    assert!(error.to_string().contains("cannot call the query extension 'span'"), "{error}");
}

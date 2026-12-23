//! What the contract does not cover: what the library adds around it, and what it says when
//! something is wrong.

use std::future::Future;
use std::pin::pin;
use std::sync::Mutex;
use std::task::{Context as TaskContext, Poll, Waker};

use linked_core::{expr, prelude::*, registry};
use linked_core::{nested, Context, Dataset, Date, DateTime, FieldSet, QueryKind, Request, Select};

#[derive(Shape)]
#[shape(target_class = "https://example.org/Person")]
struct Person {
    #[property(path = "https://example.org/name", min_length = 1)]
    name: String,
    #[property(path = "https://example.org/born")]
    born: Option<DateTime>,
    #[property(path = "https://example.org/retired")]
    retired: Option<bool>,
    #[property(path = "https://example.org/friend")]
    friends: Vec<Person>,
    #[property(path = "https://example.org/partner")]
    partner: Option<Box<Person>>,
    #[property(path = "https://example.org/height")]
    height: Option<f64>,
}

#[derive(Shape)]
#[shape(extends = Person, target_class = "https://example.org/Employee")]
struct Employee {
    #[property(path = "https://example.org/salary")]
    salary: Option<i32>,
    #[property(path = "https://example.org/bonus")]
    bonuses: Vec<i32>,
}

fn json(query: impl Query) -> String {
    query.to_json().expect("a valid query")
}

fn condition(query: Select<Person>) -> String {
    let json = json(query);
    json.split_once(r#""where":"#).expect("a condition").1.trim_end_matches('}').to_owned()
}

fn refusal(query: impl Query) -> String {
    query.to_json().expect_err("a refusal").to_string()
}

fn block_on<F: Future>(future: F) -> F::Output {
    match pin!(future).poll(&mut TaskContext::from_waker(Waker::noop())) {
        Poll::Ready(output) => output,
        Poll::Pending => panic!("the datasets of these tests answer at once"),
    }
}

#[derive(Default)]
struct Recorder(Mutex<Vec<Request>>);

impl Dataset for Recorder {
    type Error = std::io::Error;

    async fn send(&self, request: Request) -> Result<String, Self::Error> {
        self.0.lock().expect("the requests").push(request);
        Ok("[]".to_owned())
    }
}

#[test]
fn a_dataset_gets_the_query_and_its_kind() {
    let dataset = Recorder::default();
    let answer = block_on(Person::select(|p| p.name()).send(&dataset)).expect("an answer");
    assert_eq!(answer, "[]");
    block_on(Person::delete("urn:moa").send(&dataset)).expect("an answer");

    let requests = dataset.0.into_inner().expect("the requests");
    assert_eq!(requests[0].kind, QueryKind::Select);
    assert!(!requests[0].kind.is_write());
    assert_eq!(requests[0].json, json(Person::select(|p| p.name())));
    assert_eq!(requests[1].kind, QueryKind::Delete);
    assert!(requests[1].kind.is_write());
}

#[test]
fn an_invalid_query_is_not_sent() {
    let dataset = Recorder::default();
    let sent = block_on(Person::create(|p| p.name().set("")).send(&dataset));
    assert!(sent.is_err());
    assert!(dataset.0.into_inner().expect("the requests").is_empty());
}

#[test]
fn queries_are_values() {
    let tall = Person::query().filter(|p| p.height().gt(1.5));
    assert_ne!(json(tall.clone()), json(tall.clone().limit(3)));
    assert_eq!(json(tall.clone()), json(tall));

    fn crosses_threads<T: Send + Sync + 'static>(_: &T) {}
    crosses_threads(&Person::query());
    crosses_threads(&Person::context("user"));
    crosses_threads(&Person::create(|p| p.name().set("Moa")));
}

#[test]
fn parts_of_queries_can_be_functions() {
    fn known(p: &PersonFields) -> expr::Expr<expr::kind::Bool> {
        p.name().is_defined() & p.born().is_defined()
    }
    fn page(query: Select<Person>, number: u64) -> Select<Person> {
        query.limit(10).offset(number * 10)
    }
    let whole =
        Person::query().filter(|p| p.name().is_defined() & p.born().is_defined()).limit(10).offset(20);
    assert_eq!(json(page(Person::query().filter(|p| known(&p)), 2)), json(whole));
}

#[test]
fn inherited_properties_read_like_own_ones() {
    let query = json(Employee::select(|e| (e.name(), e.salary(), e.partner().name())));
    assert!(query.contains(r#""fields":["name","salary","partner.name"]"#), "{query}");
}

#[test]
fn a_condition_and_a_quantifier_go_in_either_order() {
    let some = |p: &PersonFields| p.friends().any(|f| f.name().eq("Moa"));
    let every = |p: &PersonFields| p.friends().all(|f| f.name().eq("Kim"));
    let all = Person::query;
    assert_eq!(
        condition(all().filter(|p| p.name().eq("Jinx") & (some(&p) | every(&p)))),
        condition(all().filter(|p| (some(&p) | every(&p)) & p.name().eq("Jinx"))),
    );
    assert_eq!(
        condition(all().filter(|p| !(p.name().eq("Jinx") | some(&p)))),
        condition(all().filter(|p| !(some(&p) | p.name().eq("Jinx")))),
    );
    assert_eq!(
        condition(all().filter(|p| p.retired() & some(&p))),
        condition(all().filter(|p| some(&p) & p.retired())),
    );
}

#[test]
fn a_boolean_property_is_a_condition() {
    let of = |query| condition(query);
    assert_eq!(
        of(Person::query().filter(|p| p.retired())),
        of(Person::query().filter(|p| p.retired().eq(true)))
    );
    assert_eq!(
        of(Person::query().filter(|p| p.name().eq("Moa") & p.retired())),
        of(Person::query().filter(|p| p.name().eq("Moa") & p.retired().eq(true))),
    );
}

#[test]
fn paths_stand_where_values_do() {
    let query = Person::query().filter(|p| p.partner().is_in((p.friends(), iri("urn:moa"))));
    let paths = r#"{"partner":{"oneOf":[{"@path":"friends"},{"@id":"urn:moa"}]"#;
    assert_eq!(condition(query), paths);
    let name = json(Person::select(|p| p.name().to_lowercase().concat("!")));
    assert_eq!(name, json(Person::select(|p| p.name().to_lowercase().concat(["!"]))));
}

#[test]
fn a_filter_that_would_be_lost_is_refused() {
    let moas = |p: &PersonFields| p.friends().filter(|f| f.name().eq("Moa"));
    for query in [
        Person::query().filter(|p| moas(&p).any(|f| f.height().gt(1))),
        Person::query().filter(|p| moas(&p).name().eq("Kim")),
        Person::query().filter(|p| moas(&p).count().gt(1)),
        Person::select(|p| moas(&p).height().max()),
    ] {
        let text = refusal(query);
        assert!(text.contains("friends") && text.contains("filter"), "{text}");
    }
}

#[test]
fn what_a_nested_field_set_would_lose_is_refused() {
    let under = |set: FieldSet| FieldSet::labels::<Person>([nested("friends", set)]).to_json();
    assert!(under(Person::fields(|p| (p.name(), p.friends().filter(|f| f.retired()))))
        .expect("paths")
        .contains(r#""whereIndex":1"#));
    for set in [
        Person::fields(|p| p.name().len()),
        Person::fields(|p| p.friends().count()),
        Person::fields(|p| p.friends().select(|f| f.name())),
        Person::fields(|p| p.name().named("who")),
        Person::fields(|p| p.friends().filter(|f| f.retired()).name()),
    ] {
        assert!(under(set).expect_err("a refusal").to_string().contains("would lose"));
    }
}

#[test]
fn what_a_merge_would_lose_is_refused() {
    let length = || Person::fields(|p| p.name().len());
    let upper = || Person::fields(|p| p.name().to_uppercase());
    let friends = |name: bool| match name {
        true => Person::fields(|p| p.friends().select(|f| f.name())),
        false => Person::fields(|p| p.friends().select(|f| f.height())),
    };
    assert!(FieldSet::merge(&[length(), length()]).to_json().is_ok());
    assert!(friends(true).add(friends(true)).to_json().is_ok());
    for set in [
        FieldSet::merge(&[length(), upper()]),
        FieldSet::merge(&[friends(true), friends(false)]),
        length().add(upper()),
        friends(true).add(friends(false)),
    ] {
        assert!(set.to_json().expect_err("a refusal").to_string().contains("would be lost"));
    }
}

#[test]
fn a_mutation_says_all_that_is_wrong() {
    let text = refusal(Person::create(|p| {
        (p.name().set(""), p.friends().set([Person::node(|f| f.height().set(1.7))]))
    }));
    assert_eq!(text.lines().count(), 2, "{text}");
}

#[test]
fn a_property_is_replaced_or_edited() {
    let both = Person::update(|p| (p.friends().set([iri("urn:a")]), p.friends().add(iri("urn:b"))));
    let text = refusal(both.for_node("urn:moa"));
    assert!(text.contains("'friends' is replaced and also added to"), "{text}");
}

#[test]
fn an_update_does_not_count() {
    let raise = Employee::update(|e| e.salary().set(e.salary() + e.bonuses().count())).for_all();
    assert!(refusal(raise).contains("'salary' cannot be set to something computed from a count"));
}

#[test]
fn a_prefix_works_in_a_target_and_not_in_data() {
    linked_core::register_prefix("dsl", "https://data.example.org/");
    let query = json(Person::create(|p| p.name().set("Moa")).with_id("dsl:moa"));
    assert!(query.contains(r#""__id":"dsl:moa""#), "{query}");
    assert!(json(Person::get("dsl:moa")).contains("https://data.example.org/moa"));
}

#[test]
fn an_unknown_prefix_says_how_to_register_it() {
    let text = refusal(Person::get("nowhere:moa"));
    assert!(text.contains("register_prefix(\"nowhere\""), "{text}");
    assert_eq!(refusal(Person::get("")), "An IRI cannot be empty.");
}

#[test]
fn an_unregistered_shape_is_named() {
    let text = refusal(Select::from_iri("https://example.org/shape/Unknown"));
    assert!(text.contains("https://example.org/shape/Unknown"), "{text}");
}

#[test]
fn numbers_that_json_cannot_hold_are_refused() {
    for height in [f64::NAN, f64::INFINITY] {
        assert!(Person::query().filter(|p| p.height().eq(height)).to_json().is_err());
    }
}

#[test]
fn debug_shows_the_query_or_what_is_wrong_with_it() {
    assert!(format!("{:?}", Person::query()).contains("shape"));
    assert!(format!("{:?}", Person::get("nowhere:moa")).contains("Unknown prefix"));
}

#[test]
fn registering_a_shape_registers_what_it_needs() {
    registry::register::<Employee>();
    registry::register::<Employee>();
    let ids: Vec<_> = registry::shapes().iter().map(|shape| shape.id().to_owned()).collect();
    for shape in [Person::shape(), Employee::shape()] {
        assert_eq!(ids.iter().filter(|id| *id == shape.id()).count(), 1, "{}", shape.id());
    }
}

#[test]
fn a_context_is_a_name_in_conditions() {
    let user: Context<Person> = Person::context("user");
    let about = |user: &Context<Person>| condition(Person::query().filter(|p| p.partner().eq(user)));
    assert!(about(&user).contains(r#""@ctx":"user""#));
    assert_eq!(about(&user), about(&user.clone().with_value("urn:moa")));
}

#[test]
fn days_that_do_not_exist_are_errors() {
    assert!(Date::new(2023, 2, 29).is_err());
    assert!("2024-13-01".parse::<Date>().is_err());
    assert!("yesterday".parse::<DateTime>().is_err());
}

#[cfg(feature = "chrono")]
#[test]
fn chrono_converts() {
    let time = chrono::DateTime::from_timestamp_millis(1_700_000_000_123).expect("a moment");
    let same = DateTime::from_unix_millis(1_700_000_000_123).expect("a moment");
    assert_eq!(DateTime::try_from(time).expect("a moment"), same);
    let day = chrono::NaiveDate::from_ymd_opt(2024, 2, 29).expect("a day");
    assert_eq!(Date::try_from(day).expect("a day"), Date::new(2024, 2, 29).expect("a day"));
}

#[cfg(feature = "time")]
#[test]
fn time_converts() {
    let time = time::OffsetDateTime::from_unix_timestamp(1_700_000_000).expect("a moment");
    let same = DateTime::from_unix_millis(1_700_000_000_000).expect("a moment");
    assert_eq!(DateTime::try_from(time).expect("a moment"), same);
    let day = time::Date::from_ordinal_date(2024, 60).expect("a day");
    assert_eq!(Date::try_from(day).expect("a day"), Date::new(2024, 2, 29).expect("a day"));
}

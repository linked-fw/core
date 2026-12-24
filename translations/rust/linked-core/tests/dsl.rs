//! What the contract does not cover: what the library adds around it, and what it says when
//! something is wrong.

use std::future::Future;
use std::pin::pin;
use std::sync::Mutex;
use std::task::{Context as TaskContext, Poll, Waker};

use linked_core::{expr, prelude::*, registry};
use linked_core::{
    fields, nested, Anything, Context, Dataset, Date, DateTime, Delete, FieldSet, One, QueryKind, Request,
    Resource, Select,
};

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

fn condition(query: impl Query) -> String {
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
        condition(all().filter(|p| p.retired().eq(true) & some(&p))),
        condition(all().filter(|p| some(&p) & p.retired().eq(true))),
    );
}

#[test]
fn a_boolean_property_is_compared() {
    // By itself it is no condition (see tests/refused); core writes it bare on the left of `&` and
    // `|`, and behind `!`.
    let compared = Person::query().filter(|p| p.name().eq("Moa") & p.retired().eq(true));
    assert_eq!(condition(compared), r#"{"name":"Moa","retired":true"#);
    let bare = Person::query().filter(|p| !p.retired());
    assert_eq!(condition(bare), r#"{"not":{"@path":"retired""#);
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
fn a_filter_before_a_count_is_refused_where_core_has_no_case() {
    let ada = |e: &EmployeeFields| e.friends().filter(|f| f.name().eq("Ada"));
    // The one form of the contract: core counts all friends.
    let counted = json(Employee::select(|e| ada(&e).count()));
    assert!(counted.contains(r#""fields":[{"friends":{"aggregation":"count"}}]"#), "{counted}");
    for query in [
        Employee::select(|e| e.bonuses().filter(|b| b.gt(10)).count()),
        Employee::select(|e| fields! { n: e.bonuses().filter(|b| b.gt(10)).count() }),
        Employee::select(|e| ada(&e).friends().count()),
        Employee::select(|e| ada(&e).partner().friends().count()),
        Employee::select(|e| {
            e.friends().select(|f| f.friends().filter(|g| g.height().gt(1)).friends().count())
        }),
        Employee::query().filter(|e| ada(&e).count().gt(1)),
    ] {
        let text = refusal(query);
        assert!(text.contains("filter()") && text.contains("would be lost"), "{text}");
    }
}

#[test]
fn a_filter_before_a_preload_or_an_inner_sort_is_refused() {
    let card = Person::fields(|p| p.name());
    let moas = |p: &PersonFields| p.friends().filter(|f| f.name().eq("Moa"));
    let sorted = Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| moas(&f).name()));
    for query in
        [Person::select(|p| moas(&p).preload(&card)), Person::query().preload(|p| moas(&p), &card), sorted]
    {
        let text = refusal(query);
        assert!(text.contains("filter()") && text.contains("would be lost"), "{text}");
    }
    // The wire has one label for the order of a sub-select.
    let far = Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| f.partner().name()));
    assert!(refusal(far).contains("not by 'partner.name'"));
}

#[test]
fn a_count_behind_a_property_is_refused() {
    let of = Employee::query;
    let query = Employee::select(|e| (e.height() * e.friends().count(), e.salary() - e.bonuses().count()));
    let text = refusal(query);
    assert!(text.contains("'height'") && text.contains("'salary'"), "{text}");
    for query in [
        of().filter(|e| e.salary().gt(e.friends().count())),
        of().filter(|e| e.salary().ne(e.friends().count())),
        of().filter(|e| e.bonuses().eq(e.friends().count())),
        Employee::select(|e| e.salary().default_to(e.friends().count())),
        of().order_by(|e| e.salary() / e.friends().count()),
    ] {
        assert!(refusal(query).contains("Put the count first"));
    }

    let sum = json(Employee::select(|e| e.friends().count() + e.salary()));
    assert!(sum.contains(r#"["+",["count",{"@path":"friends"}],{"@path":"salary"}]"#), "{sum}");
    // A count behind something computed keeps its form, and so does one of different values.
    let sum = json(Employee::select(|e| e.salary().abs() + e.friends().count()));
    assert!(sum.contains(r#"["+",["ABS",{"@path":"salary"}],["count",{"@path":"friends"}]]"#), "{sum}");
    let sum = json(Employee::select(|e| e.salary() + e.height().count_distinct()));
    assert!(sum.contains(r#"["+",{"@path":"salary"},["count",{"@path":"height"}]]"#), "{sum}");
}

#[test]
fn a_cast_below_several_nodes_is_not_computed_with() {
    let best = Person::select(|p| p.partner().cast::<Employee>().salary() + 1);
    assert!(json(best).contains(r#"["+",{"@path":"partner.salary"},1]"#));
    let direct = Person::select(|p| p.friends().cast::<Employee>().salary().max());
    assert!(json(direct).contains(r#"["max",{"@path":"friends.salary"}]"#));
    for query in [
        Person::select(|p| p.friends().friends().cast::<Employee>().salary().max()),
        Person::select(|p| p.friends().partner().cast::<Employee>().bonuses().max()),
        Person::query().order_by(|p| p.friends().partner().cast::<Employee>().salary().max() + 1),
    ] {
        let text = refusal(query);
        assert!(text.contains("through a cast to Employee"), "{text}");
    }
}

#[test]
fn a_result_has_a_name() {
    for query in [
        Person::select(|p| p.name().named("")),
        Person::select(|p| fields! { "": p.friends().count() }),
        Person::select(|p| p.friends().select(|f| f.name().named(""))),
    ] {
        assert!(refusal(query).contains("cannot be empty"));
    }
}

#[test]
fn a_patch_keeps_its_order() {
    use linked_core::graph::{Content, Patch};
    use linked_core::DraftGraph;
    let (a, b, c) = (Content::turtle("a"), Content::turtle("b"), Content::turtle("c"));
    let order = |patch| {
        let json = json(DraftGraph::patch_content("urn:graph:a", patch));
        let place = |key: &str| json.find(key).expect("a part");
        assert_eq!(json.matches(r#""mediaType""#).count(), 2);
        place(r#""insert""#) < place(r#""delete""#)
    };
    assert!(order(Patch::insert(a.clone()).and_delete(b.clone())));
    assert!(!order(Patch::delete(a.clone()).and_insert(b.clone())));
    assert!(!order(Patch::delete(a).and_insert(b).and_delete(c)));
}

#[test]
fn what_a_nested_field_set_would_lose_is_refused() {
    let under = |set: FieldSet| FieldSet::labels::<Person>([nested("friends", set)]).to_json();
    assert!(under(Person::fields(|p| (p.name(), p.friends().filter(|f| f.retired().eq(true)))))
        .expect("paths")
        .contains(r#""whereIndex":1"#));
    for set in [
        Person::fields(|p| p.name().len()),
        Person::fields(|p| p.friends().count()),
        Person::fields(|p| p.friends().select(|f| f.name())),
        Person::fields(|p| p.name().named("who")),
        Person::fields(|p| p.friends().filter(|f| f.retired().eq(true)).name()),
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
    let raise = Employee::update(|e| e.salary().set(e.bonuses().count() + e.salary())).for_all();
    assert!(refusal(raise).contains("'salary' cannot be set to something computed from a count"));
}

#[test]
fn an_iri_is_written_as_given_and_a_prefix_only_when_asked() {
    linked_core::register_prefix("dsl", "https://data.example.org/");
    let query = json(Person::create(|p| p.name().set("Moa")).with_id(iri("dsl:moa")));
    assert!(query.contains(r#""__id":"dsl:moa""#), "{query}");
    let queries = |id: linked_core::NodeId| {
        [
            json(Person::get(id.clone())),
            json(Person::update(|p| p.name().set("Moa")).for_node(id.clone())),
            json(Person::upsert(|p| p.name().set("Moa")).for_node(id.clone())),
            json(Person::delete(id)),
        ]
    };
    for query in queries(iri("dsl:moa").into()) {
        assert!(query.contains("\"dsl:moa\""), "{query}");
    }
    for query in queries(prefixed("dsl:moa")) {
        assert!(query.contains("\"https://data.example.org/moa\""), "{query}");
    }
}

#[test]
fn a_string_id_is_a_whole_iri() {
    linked_core::register_prefix("sid", "https://data.example.org/");
    let create = || Person::create(|p| p.name().set("Moa"));
    let update = || Person::update(|p| p.name().set("Moa"));
    for (id, fix) in [("sid:moa", "prefixed(\"sid:moa\")"), ("moa", "has no scheme")] {
        let user = Person::context("user").with_value(id);
        for text in [
            refusal(Person::get(id)),
            refusal(Person::query().for_nodes(["urn:x", id])),
            refusal(Person::exists(id)),
            refusal(update().for_node(id)),
            refusal(Person::upsert(|p| p.name().set("Moa")).for_node(id)),
            refusal(Person::delete(id)),
            refusal(Person::delete(vec![id.to_owned()])),
            refusal(Resource::delete(id)),
            refusal(create().with_id(id)),
            refusal(Person::create(|p| {
                (p.name().set("Moa"), p.partner().set(Person::node(|_| ()).with_id(id)))
            })),
            refusal(Person::update(|p| p.friends().remove(id)).for_all()),
            refusal(Person::get(&user)),
        ] {
            assert!(text.contains(fix), "{text}");
        }
    }
    assert!(json(Person::get("doi:10.1/x")).contains(r#""subject":"doi:10.1/x""#));
}

/// The receiver would have nothing to read the property off.
#[test]
fn a_property_of_a_context_needs_a_value() {
    let user = Person::context("user");
    let nobody = user.clone().with_value(None::<&str>);
    for user in [&user, &nobody] {
        for text in [
            refusal(Person::query().filter(|p| p.name().eq(user.name()))),
            refusal(Person::query().filter(|p| p.friends().any(|f| f.partner().is_in((user.partner(),))))),
            refusal(Person::update(|p| p.name().set(user.name().to_uppercase())).for_all()),
        ] {
            assert!(text.contains("The context \"user\" has no value"), "{text}");
        }
        json(Person::query().filter(|p| p.partner().eq(user)));
    }
    let user = user.with_value("urn:moa");
    let name = condition(Person::query().filter(|p| p.name().eq(user.name())));
    assert!(name.contains(r#"{"@ctx":"user","@path":"name""#), "{name}");
}

#[test]
fn an_unknown_prefix_says_how_to_register_it() {
    let text = refusal(Person::get(prefixed("nowhere:moa")));
    assert!(text.contains("register_prefix(\"nowhere\""), "{text}");
    assert_eq!(refusal(Person::get("")), "The id of a node cannot be empty.");
}

#[test]
fn filters_add_up() {
    let both = || Person::query().filter(|p| p.name().eq("Moa") & p.height().gt(1));
    assert_eq!(
        json(Person::query().filter(|p| p.name().eq("Moa")).filter(|p| p.height().gt(1))),
        json(both())
    );
    let update = || Person::update(|p| p.name().set("Mo"));
    assert_eq!(
        json(update().filter(|p| p.name().eq("Moa")).filter(|p| p.height().gt(1))),
        json(update().filter(|p| p.name().eq("Moa") & p.height().gt(1))),
    );
    assert_eq!(
        json(Person::delete_where(|p| p.name().eq("Moa")).filter(|p| p.height().gt(1))),
        json(Person::delete_where(|p| p.name().eq("Moa") & p.height().gt(1))),
    );
    // Three in a row are one flat `and`, as in core, and a quantifier goes first.
    let three = Person::query()
        .filter(|p| p.name().eq("Moa"))
        .filter(|p| p.height().gt(1))
        .filter(|p| p.friends().any(|f| f.name().eq("Jinx")));
    let first = Person::query()
        .filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & (p.name().eq("Moa") & p.height().gt(1)));
    assert_eq!(json(three), json(first));
}

#[test]
fn a_change_has_one_target() {
    let update = || Person::update(|p| p.name().set("Mo"));
    for query in [
        update().for_node("urn:moa").filter(|p| p.height().gt(1)),
        update().filter(|p| p.height().gt(1)).for_node("urn:moa"),
        update().for_all().filter(|p| p.height().gt(1)),
        update().filter(|p| p.height().gt(1)).for_all(),
        update().for_node("urn:moa").for_all(),
        update().for_all().for_node("urn:moa"),
        update().for_node("urn:moa").for_node("urn:mia"),
        update().for_all().for_all(),
    ] {
        assert!(refusal(query).contains("has one target"));
    }
    let twice = Person::upsert(|p| p.name().set("Mo")).for_node("urn:moa").for_node("urn:mia");
    assert!(refusal(twice).contains("has one target"));
    assert!(refusal(Person::delete("urn:moa").filter(|p| p.height().gt(1))).contains("delete_where()"));
    assert!(refusal(Person::delete_all().filter(|p| p.height().gt(1))).contains("delete_where()"));
}

#[test]
fn a_context_has_the_value_it_had_when_it_was_given() {
    let user = Person::context("user");
    let query = Person::query().for_node(&user);
    let known = user.with_value("urn:moa");
    assert!(json(query).contains(r#""subject":{"@ctx":"user"}"#));
    assert!(json(Person::query().for_node(&known)).contains(r#""subject":"urn:moa""#));
}

#[test]
fn a_name_is_no_number() {
    assert!(refusal(Person::select(|p| p.name().named("2"))).contains("\"n2\""));
}

#[test]
fn having_compares_the_key_of_a_group_as_a_whole() {
    let groups = Person::select(|p| fields! { friend: p.friends(), kind: p.types(), people: expr::count() })
        .group_by(["friend", "kind"])
        .having("friend", |friend| friend.eq(iri("urn:moa")))
        .having("kind", |kind| kind.eq(iri("urn:Kind")));
    let text = json(groups);
    assert!(
        text.ends_with(r#""having":{"friends":{"@id":"urn:moa"},"$type":{"@id":"urn:Kind"}}}"#),
        "{text}"
    );
}

#[derive(Shape)]
struct Sample {
    #[property(path = "https://example.org/sign", pattern = "^.{2}$")]
    sign: Option<String>,
    #[property(path = "https://example.org/letter", pattern = "^.$", pattern_flags = "u")]
    letter: Option<String>,
    #[property(path = "https://example.org/word", pattern = r"^\s\w+$", pattern_flags = "gyi")]
    word: Option<String>,
    #[property(path = "https://example.org/origin", node_kind = IriOrLiteral)]
    origin: Vec<Anything>,
    #[property(path = "https://example.org/kind", class = "https://example.org/UnknownClass")]
    kind: Vec<Resource>,
}

#[test]
fn a_pattern_has_the_meaning_it_has_in_javascript() {
    let sign = |text: &str| Sample::create(|s| s.sign().set(text)).to_json();
    assert!(sign("🎉").is_ok(), "two UTF-16 units");
    assert!(sign("é").is_err());
    let letter = |text: &str| Sample::create(|s| s.letter().set(text)).to_json();
    assert!(letter("🎉").is_ok());
    assert!(letter("ab").is_err());
    // A no-break space is white space there, and `\w` has no accents.
    let word = |text: &str| Sample::create(|s| s.word().set(text)).to_json();
    assert!(word("\u{a0}abc").is_ok());
    assert!(word(" é").is_err());
}

#[test]
fn what_can_be_a_literal_compares_with_one() {
    let text = json(Sample::query().filter(|s| s.origin().literal().eq("notes")));
    assert!(text.contains(r#"{"origin":"notes"}"#), "{text}");
    let text = json(Sample::query().filter(|s| s.origin().any(|o| o.eq(iri("urn:a")))));
    assert!(text.contains(r#"{"origin.as(Shape).some":{"":{"@id":"urn:a"}}}"#), "{text}");
}

#[test]
fn a_class_without_a_known_shape_is_no_guess() {
    let query = || Sample::query().filter(|s| s.kind().any(|k| k.label().eq("x")));
    let text = refusal(query());
    assert!(
        text.contains("https://example.org/UnknownClass") && text.contains("registry::register"),
        "{text}"
    );
    registry::class_without_shape("https://example.org/UnknownClass");
    assert!(condition(query()).contains(r#""kind.as(Shape).some""#));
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
    assert!(format!("{:?}", Person::get(prefixed("nowhere:moa"))).contains("Unknown prefix"));
}

#[test]
fn registering_a_shape_registers_what_it_needs() {
    registry::register::<Employee>().expect("a shape");
    registry::register::<Employee>().expect("a shape");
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

#[test]
fn of_two_properties_with_one_label_the_first_counts() {
    use linked_core::{PropertyData, ShapeData};
    let property = |path: &str| PropertyData::new("name", iri(path));
    let shape = |properties| {
        let mut shape = ShapeData::new("https://example.org/shape/S");
        shape.properties = properties;
        shape
    };
    let once = shape(vec![property("https://example.org/a")]);
    let twice = shape(vec![property("https://example.org/a"), property("https://example.org/b")]);
    assert_eq!(once.hash().unwrap(), twice.hash().unwrap());
}

#[test]
fn a_limit_is_exact() {
    let refused = |json: Result<String, linked_core::Error>| {
        let problem = json.expect_err("a refusal").to_string();
        assert!(problem.contains("cannot be written exactly"), "{problem}");
    };
    refused(Person::query().limit(u64::MAX).to_json());
    refused(Person::query().offset(1 << 53).to_json());
    refused(Person::select(|p| p.friends().select(|f| f.name()).limit(u64::MAX)).to_json());
    refused(linked_core::Triples::of_subject("urn:a").limit(u64::MAX).to_json());
    assert!(Person::query().limit((1 << 53) - 1).to_json().is_ok());
}

/// The engine would take all memory for the value `b`.
#[test]
fn a_pattern_that_could_run_without_end_is_refused() {
    #[derive(Shape)]
    struct Loops {
        #[property(path = "https://example.org/a", pattern = "(?:(?:b|)?)*Q")]
        a: Option<String>,
    }
    let problem = Loops::create(|l| l.a().set("b")).to_json().expect_err("a refusal").to_string();
    assert!(problem.contains("could be matched without end"), "{problem}");
}

/// Core counts the friends of each person it finds, not those of the user.
#[test]
fn several_values_of_a_context_are_not_summed_up() {
    let user = Employee::context("user").with_value("urn:moa");
    for query in [
        Person::query().filter(|_| user.friends().count().gt(1)),
        Person::query().filter(|_| user.bonuses().count().gt(1)),
        Person::query().filter(|_| user.bonuses().max().gt(1)),
        Person::query().filter(|_| user.bonuses().min().gt(1)),
    ] {
        assert!(refusal(query).contains("A path that starts at a context"));
    }
}

/// The store would read the path off the friend and change other people than the query says.
#[test]
fn a_path_of_an_outer_node_does_not_choose_what_is_changed() {
    fn both<T: expr::Condition>(
        condition: impl Fn(<Person as Shape>::Fields<Person, One>) -> T,
    ) -> [String; 3] {
        assert!(Person::query().filter(&condition).to_json().is_ok(), "a select writes it as core does");
        [
            refusal(Person::delete_where(&condition)),
            refusal(Person::delete_where(|p| p.name().eq("x")).filter(&condition)),
            refusal(Person::update(|p| p.name().set("x")).filter(&condition)),
        ]
    }
    let refused = [
        both(|p| p.friends().any(|f| f.name().eq(p.name()))),
        both(|p| p.friends().all(|f| f.name().len().gt(p.name().len()))),
        both(|p| p.friends().none(|_| p.name().eq("x"))),
        both(|p| p.friends().any(|_| p.friends().count().gt(1))),
        both(|p| p.friends().any(|_| p.eq(iri("urn:x")))),
        both(|p| p.friends().any(|f| f.partner().is_in((p.partner(),)))),
        both(|p| p.friends().any(|_| p.friends().any(|g| g.name().eq("x")))),
        both(|p| p.friends().any(|f| f.friends().any(|g| g.name().eq(f.name())))),
        both(|p| p.friends().any(|f| f.name().eq("x") & !p.friends().any(|g| g.name().eq("y")))),
        both(|p| p.name().eq("x") & p.friends().any(|f| f.name().eq(p.name()))),
        both(|p| !p.friends().any(|f| f.name().eq(p.name()))),
    ];
    for text in refused.iter().flatten() {
        assert!(text.contains("The condition on the members of 'friends' uses"), "{text}");
        assert!(text.contains("of an outer node") || text.contains("an outer node itself"), "{text}");
    }
    registry::register::<Person>().unwrap();
    let dynamic = Delete::where_from_iri(Person::shape().id(), |p| {
        p.nodes("friends").any(|f| f.value("name").eq(p.value("name")))
    });
    assert!(refusal(dynamic).contains("'name' of an outer node"));
}

#[test]
fn a_condition_on_the_members_alone_chooses_what_is_changed() {
    let query = Person::delete_where(|p| {
        let named = p.name().eq("x");
        p.friends().any(|f| f.friends().any(|g| g.name().eq(g.name())) & f.this().is_defined()) & named
    });
    query.to_json().unwrap();
    Person::delete_where(|p| !p.friends().all(|f| f.cast::<Employee>().name().eq(f.name())))
        .to_json()
        .unwrap();
    Person::delete_where(|p| p.friends().eq(iri("urn:x"))).to_json().unwrap();
    let user = Person::context("user").with_value("urn:moa");
    Person::delete_where(|p| p.friends().any(|f| f.name().eq(user.name()))).to_json().unwrap();
}

#[test]
fn two_fields_do_not_share_a_name() {
    let twice = "Two fields have the name \"x\" in the result: 'name' and 'height'";
    assert!(refusal(Person::select(|p| (p.name().named("x"), p.height().named("x")))).contains(twice));
    assert!(refusal(Person::select(|p| fields! { x: p.name(), x: p.height() })).contains(twice));
    assert!(refusal(Person::select(|p| p.friends().select(|f| fields! { x: f.name(), x: f.height() })))
        .contains(twice));
    assert!(
        refusal(Person::select(|p| (p.height(), p.name().named("height")))).contains("the name \"height\"")
    );
    assert!(refusal(Person::select(|p| (p.friends().count().named("friends"), p.friends().name())))
        .contains("the name \"friends\""));
    Person::select(|p| fields! { height: p.name(), name: p.height() }).to_json().unwrap();
    Person::select(|p| (p.name(), p.name(), p.name().len(), p.height() + 1)).to_json().unwrap();
}

#[test]
fn letters_fold_into_ascii_with_either_unicode_flag() {
    #[derive(Shape)]
    struct Folds {
        #[property(path = "https://example.org/a", pattern = r"^\w[\w\-]k\b", pattern_flags = "iv")]
        a: Option<String>,
        #[property(path = "https://example.org/b", pattern = r"^\w$", pattern_flags = "u")]
        b: Option<String>,
        #[property(path = "https://example.org/c", pattern = r"^\w$", pattern_flags = "i")]
        c: Option<String>,
    }
    for text in ["\u{17f}-k", "s\u{212a}\u{212a}"] {
        assert!(Folds::create(|f| f.a().set(text)).to_json().is_ok(), "{text}");
    }
    assert!(Folds::create(|f| f.a().set("sk\u{212a}\u{17f}")).to_json().is_err());
    assert!(Folds::create(|f| f.b().set("\u{212a}")).to_json().is_err());
    assert!(Folds::create(|f| f.c().set("\u{212a}")).to_json().is_err());
}

#[test]
fn an_empty_content_hash_is_none() {
    use linked_core::{graph::Content, DraftGraph, GraphShape};
    let query = || DraftGraph::replace_content("urn:d", Content::turtle(""));
    assert_eq!(json(query().with_content_hash("")), json(query()));
}

/// Core leaves out an empty text in a shape given as data, except where it is a value.
#[test]
fn an_empty_text_in_a_shape_given_as_data_is_not_hashed() {
    use linked_core::{path, PropertyData, ShapeData};
    let shape = |change: fn(&mut ShapeData, &mut PropertyData)| {
        let mut shape = ShapeData::new("https://example.org/shape/S");
        let mut property = PropertyData::new("a", path::iri("https://example.org/a"));
        change(&mut shape, &mut property);
        shape.properties.push(property);
        shape.hash().expect("a hash")
    };
    let plain = shape(|_, _| ());
    assert_eq!(shape(|s, _| s.description = Some(String::new())), plain);
    assert_eq!(shape(|s, _| s.name = Some(String::new())), plain);
    assert_eq!(shape(|_, p| p.description = Some(String::new())), plain);
    assert_eq!(shape(|_, p| p.name = Some(String::new())), plain);
    assert_eq!(shape(|_, p| p.flags = Some(String::new())), plain);
    assert_ne!(shape(|_, p| p.default_value = Some("".into())), plain);
    assert_ne!(shape(|_, p| p.has_value = Some("".into())), plain);
}

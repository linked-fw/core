//! What the contract does not cover: what the library adds around it, and what it says when
//! something is wrong.

use std::sync::Mutex;

use linked_core::{expr, ontologies::shacl, prelude::*, registry};
use linked_core::{
    fields, nested, Anything, Context, Date, DateTime, Delete, ExecError, FieldSet, Resource, Select,
};
use serde_json::json;

use support::{block_on, Fake};

mod support;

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

#[test]
fn a_dataset_gets_the_query_and_its_kind() {
    let sent = Mutex::new(Vec::new());
    let dataset = Fake::new(|method, json| {
        sent.lock().expect("the queries").push((method.to_owned(), json.to_owned()));
        Ok(match method {
            "readQuery" => json!([{"id": "urn:moa", "name": "Moa"}]),
            _ => json!({"deleted": [{"id": "urn:moa"}], "count": 1}),
        })
    });
    let people = block_on(Person::select(|p| p.name()).exec_on(&dataset)).expect("an answer");
    assert_eq!((people[0].id.as_str(), people[0].fields.as_str()), ("urn:moa", "Moa"));
    let gone = block_on(Person::delete("urn:moa").exec_on(&dataset)).expect("an answer");
    assert_eq!((gone.deleted, gone.count), (vec![iri("urn:moa")], 1));

    let sent = sent.lock().expect("the queries");
    assert_eq!(sent[0], ("readQuery".to_owned(), json(Person::select(|p| p.name()))));
    assert_eq!(sent[1].0, "deleteQuery");
    assert!(!Person::query().kind().is_write() && Person::delete_all().kind().is_write());
}

#[test]
fn an_invalid_query_is_not_sent() {
    let dataset = Fake::new(|_, json| panic!("sent {json}"));
    let sent = block_on(Person::create(|p| p.name().set("")).exec_on(&dataset));
    assert!(matches!(sent, Err(ExecError::Query(_))));
}

#[test]
fn queries_are_values() {
    let tall = Person::query().where_(|p| p.height().gt(1.5));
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
        Person::query().where_(|p| p.name().is_defined() & p.born().is_defined()).limit(10).offset(20);
    assert_eq!(json(page(Person::query().where_(|p| known(&p)), 2)), json(whole));
}

#[test]
fn inherited_properties_read_like_own_ones() {
    let query = json(Employee::select(|e| (e.name(), e.salary(), e.partner().name())));
    assert!(query.contains(r#""fields":["name","salary","partner.name"]"#), "{query}");
}

#[test]
fn a_condition_and_a_quantifier_go_in_either_order() {
    let some = |p: &PersonFields| p.friends().some(|f| f.name().equals("Moa"));
    let every = |p: &PersonFields| p.friends().every(|f| f.name().equals("Kim"));
    let all = Person::query;
    assert_eq!(
        condition(all().where_(|p| p.name().equals("Jinx") & (some(&p) | every(&p)))),
        condition(all().where_(|p| (some(&p) | every(&p)) & p.name().equals("Jinx"))),
    );
    assert_eq!(
        condition(all().where_(|p| !(p.name().equals("Jinx") | some(&p)))),
        condition(all().where_(|p| !(some(&p) | p.name().equals("Jinx")))),
    );
    assert_eq!(
        condition(all().where_(|p| p.retired().equals(true) & some(&p))),
        condition(all().where_(|p| some(&p) & p.retired().equals(true))),
    );
}

#[test]
fn a_boolean_property_is_a_condition() {
    let compared = Person::query().where_(|p| p.name().equals("Moa") & p.retired().equals(true));
    assert_eq!(condition(compared), r#"{"name":"Moa","retired":true"#);
    // The wire writes one that stands alone as a part of an `and` or a `not`.
    let bare = Person::query().where_(|p| !p.retired());
    assert_eq!(condition(bare), r#"["not",{"@path":"retired"}]"#);
    let alone = Person::query().where_(|p| p.retired());
    assert_eq!(condition(alone), r#"["and",{"@path":"retired"}]"#);
}

#[test]
fn paths_stand_where_values_do() {
    let query = Person::query().where_(|p| p.partner().one_of((p.friends(), iri("urn:moa"))));
    let paths = r#"{"partner":{"oneOf":[{"@path":"friends"},{"@id":"urn:moa"}]"#;
    assert_eq!(condition(query), paths);
    let name = json(Person::select(|p| p.name().lcase().concat("!")));
    assert_eq!(name, json(Person::select(|p| p.name().lcase().concat(["!"]))));
}

#[test]
fn a_filter_that_would_be_lost_is_refused() {
    let moas = |p: &PersonFields| p.friends().where_(|f| f.name().equals("Moa"));
    for text in [
        refusal(Person::query().where_(|p| moas(&p).name().equals("Kim"))),
        refusal(Person::query().where_(|p| moas(&p).size().gt(1))),
        refusal(Person::select(|p| moas(&p).height().max())),
        refusal(Person::select(|p| moas(&p).size() + 1)),
    ] {
        assert!(text.contains("friends") && text.contains("where_"), "{text}");
    }
}

#[test]
fn a_filter_goes_with_what_follows_it() {
    let moas = |p: &PersonFields| p.friends().where_(|f| f.name().equals("Moa"));
    let same = |left: linked_core::Select<Person, _>, right| assert_eq!(json(left), json(right));
    let all = Person::query;
    same(
        all().where_(|p| moas(&p).some(|f| f.height().gt(1))),
        all().where_(|p| p.friends().some(|f| f.name().equals("Moa") & f.height().gt(1))),
    );
    same(
        all().where_(|p| moas(&p).none(|f| f.height().gt(1))),
        all().where_(|p| p.friends().none(|f| f.name().equals("Moa") & f.height().gt(1))),
    );
    let counted = json(Person::select(|p| moas(&p).friends().size()));
    let filtered = r#""friends.friends":{"aggregation":"count","where":{"name":"Moa"},"whereIndex":0}"#;
    assert!(counted.contains(filtered), "{counted}");
    let card = Person::fields(|p| p.name());
    let loaded = json(Person::select(|p| moas(&p).preload_for(&card)));
    assert!(
        loaded.contains(r#""friends":{"where":{"name":"Moa"},"whereIndex":0,"fields":["name"]}"#),
        "{loaded}"
    );
}

#[test]
fn a_filter_before_an_inner_sort_is_refused() {
    let moas = |p: &PersonFields| p.friends().where_(|f| f.name().equals("Moa"));
    let sorted = Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| moas(&f).name()));
    let text = refusal(sorted);
    assert!(text.contains("where_()") && text.contains("would be lost"), "{text}");
    // The wire has one label for the order of a sub-select.
    let far = Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| f.partner().name()));
    assert!(refusal(far).contains("not by 'partner.name'"));
}

#[test]
fn a_count_is_a_number_like_any_other() {
    let query = Employee::select(|e| (e.height() * e.friends().size(), e.salary() - e.bonuses().size()));
    let two = json(query);
    assert!(two.contains(r#"["*",{"@path":"height"},["count",{"@path":"friends"}]]"#), "{two}");
    assert!(two.contains(r#"["-",{"@path":"salary"},["count",{"@path":"bonuses"}]]"#), "{two}");
    let more = condition(Employee::query().where_(|e| e.salary().gt(e.friends().size())));
    assert!(more.starts_with(r#"{"salary":{">":["count",{"@path":"friends"}]"#), "{more}");

    let sum = json(Employee::select(|e| e.friends().size() + e.salary()));
    assert!(sum.contains(r#"["+",["count",{"@path":"friends"}],{"@path":"salary"}]"#), "{sum}");
    // A count behind something computed keeps its form, and so does one of different values.
    let sum = json(Employee::select(|e| e.salary().abs() + e.friends().size()));
    assert!(sum.contains(r#"["+",["ABS",{"@path":"salary"}],["count",{"@path":"friends"}]]"#), "{sum}");
    let sum = json(Employee::select(|e| e.salary() + e.height().count_distinct()));
    assert!(sum.contains(r#"["+",{"@path":"salary"},["count",{"@path":"height"}]]"#), "{sum}");
}

#[test]
fn a_cast_is_computed_with() {
    let best = json(Person::select(|p| p.partner().as_::<Employee>().salary() + 1));
    assert!(best.contains(r#"["+",{"@path":"partner.as(Employee).salary"},1]"#), "{best}");
    let far = json(Person::select(|p| p.friends().friends().as_::<Employee>().salary().max()));
    assert!(far.contains(r#"["max",{"@path":"friends.friends.as(Employee).salary"}]"#), "{far}");
}

#[test]
fn a_result_has_a_name() {
    for text in [
        refusal(Person::select(|p| p.name().named(""))),
        refusal(Person::select(|p| p.friends().size().named(""))),
        refusal(Person::select(|p| p.friends().select(|f| f.name().named("")))),
    ] {
        assert!(text.contains("cannot be empty"));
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
    assert!(under(
        Person::fields(|p| (p.name(), p.friends().where_(|f| f.retired().equals(true)))).untyped()
    )
    .expect("paths")
    .contains(r#""whereIndex":1"#));
    for set in [
        Person::fields(|p| p.name().strlen()).untyped(),
        Person::fields(|p| p.friends().size()).untyped(),
        Person::fields(|p| p.friends().select(|f| f.name())).untyped(),
        Person::fields(|p| p.name().named("who")).untyped(),
        Person::fields(|p| p.friends().where_(|f| f.retired().equals(true)).name()).untyped(),
    ] {
        assert!(under(set).expect_err("a refusal").to_string().contains("would lose"));
    }
}

#[test]
fn a_merge_loses_nothing() {
    let length = || Person::fields(|p| p.name().strlen()).untyped();
    let upper = || Person::fields(|p| p.name().ucase()).untyped();
    let names = || Person::fields(|p| p.friends().select(|f| f.name())).untyped();
    let heights = || Person::fields(|p| p.friends().select(|f| f.height())).untyped();
    let fields = |set: FieldSet| {
        let json = set.to_json().expect("a set");
        json[json.find(r#""fields":"#).expect("fields") + 9..json.len() - 1].to_owned()
    };
    let (one, other) =
        (r#"{"value":["STRLEN",{"@path":"name"}]}"#, r#"{"value":["UCASE",{"@path":"name"}]}"#);
    assert_eq!(fields(FieldSet::merge(&[length(), length()])), format!("[{one}]"));
    assert_eq!(fields(FieldSet::merge(&[length(), upper()])), format!("[{one},{other}]"));
    assert_eq!(fields(length().add(upper())), format!("[{one},{other}]"));
    assert_eq!(fields(names().add(heights())), r#"[{"friends":["name","height"]}]"#);
    let friends = || FieldSet::labels::<Person>(["friends"]);
    assert_eq!(fields(friends().add(names())), r#"[{"friends":["name"]}]"#);
    assert_eq!(fields(names().add(friends())), r#"[{"friends":["name"]}]"#);
    let two = Person::fields(|p| p.friends().select(|f| f.height()).limit(2)).untyped();
    let error = names().add(two).to_json().expect_err("a refusal").to_string();
    assert!(error.contains("differ in limit, offset or order"), "{error}");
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
    let text = refusal(both.for_("urn:moa"));
    assert!(text.contains("'friends' is replaced and also added to"), "{text}");
}

#[test]
fn an_update_counts() {
    let raise = Employee::update(|e| e.salary().set(e.bonuses().size() + e.salary())).for_all();
    let raise = json(raise);
    assert!(raise.contains(r#""salary":["+",["count",{"@path":"bonuses"}],{"@path":"salary"}]"#), "{raise}");
}

#[test]
fn an_iri_is_written_as_given_and_a_string_is_expanded() {
    linked_core::Prefix::add("dsl", "https://data.example.org/");
    let query = json(Person::create(|p| p.name().set("Moa")).with_id(iri("dsl:moa")));
    assert!(query.contains(r#""__id":"dsl:moa""#), "{query}");
    let queries = |id: linked_core::NodeId| {
        [
            json(Person::select_all().for_(id.clone())),
            json(Person::update(|p| p.name().set("Moa")).for_(id.clone())),
            json(Person::upsert(|p| p.name().set("Moa")).for_(id.clone())),
            json(Person::delete(id)),
        ]
    };
    for query in queries(iri("dsl:moa").into()) {
        assert!(query.contains("\"dsl:moa\""), "{query}");
    }
    for query in queries("dsl:moa".into()) {
        assert!(query.contains("\"https://data.example.org/moa\""), "{query}");
    }
}

#[test]
fn a_string_that_names_no_node_is_refused() {
    let update = || Person::update(|p| p.name().set("Moa"));
    for (id, reason) in
        [("nowhere:moa", "Unknown prefix \"nowhere\""), ("moa", "has no scheme"), ("", "empty")]
    {
        let user = Person::context("user").with_value(id);
        for text in [
            refusal(Person::select_all().for_(id)),
            refusal(Person::query().for_all(["urn:x", id])),
            refusal(Person::exists(id)),
            refusal(update().for_(id)),
            refusal(Person::upsert(|p| p.name().set("Moa")).for_(id)),
            refusal(Person::delete(id)),
            refusal(Person::delete(vec![id.to_owned()])),
            refusal(Resource::delete(id)),
            refusal(Person::select_all().for_(&user)),
        ] {
            assert!(text.contains(reason), "{text}");
        }
    }
}

/// Core writes the ids in data as they are given, so a prefix there would reach the store, where it
/// names nothing. Here a string is expanded in every place.
#[test]
fn a_string_id_in_data_is_expanded_or_refused() {
    linked_core::Prefix::add("sid", "https://data.example.org/");
    let with = |id: &str| {
        [
            json(Person::create(|p| p.name().set("Moa")).with_id(id)),
            json(Person::create(|p| {
                (p.name().set("Moa"), p.partner().set(Person::node(|_| ()).with_id(id)))
            })),
            json(Person::update(|p| p.friends().remove(id)).for_all()),
        ]
    };
    assert_eq!(with("sid:moa"), with("https://data.example.org/moa"));
    for id in ["sdi:moa", "moa"] {
        for text in [
            refusal(Person::create(|p| p.name().set("Moa")).with_id(id)),
            refusal(Person::create(|p| {
                (p.name().set("Moa"), p.partner().set(Person::node(|_| ()).with_id(id)))
            })),
            refusal(Person::update(|p| p.friends().remove(id)).for_all()),
        ] {
            assert!(text.contains("write the full IRI") && text.contains("write iri("), "{text}");
        }
    }
    json(Person::create(|p| p.name().set("Moa")).with_id(iri("sid:moa")));
}

#[test]
fn a_property_of_a_context_needs_its_shape_only() {
    let user = Person::context("user");
    for user in [&user, &user.clone().with_value(None::<&str>), &user.clone().with_value("urn:moa")] {
        let name = condition(Person::query().where_(|p| p.name().equals(user.name())));
        assert!(name.contains(r#"{"@ctx":"user","@path":"name""#), "{name}");
        let text = refusal(Person::query().where_(|p| p.name().equals(user.partner().name())));
        assert!(text.contains("'partner.name' is more than one step away"), "{text}");
    }
    // Selected, it is one value of each row.
    let text = refusal(Person::select(|_| user.friends().size()));
    assert!(text.contains("cannot be selected"), "{text}");
}

#[test]
fn an_unknown_prefix_says_how_to_add_it() {
    let text = refusal(Person::select_all().for_("nowhere:moa"));
    assert!(text.contains("Prefix::add"), "{text}");
    assert_eq!(refusal(Person::select_all().for_("")), "The id of a node cannot be empty.");
}

#[test]
fn filters_add_up() {
    let both = || Person::query().where_(|p| p.name().equals("Moa") & p.height().gt(1));
    assert_eq!(
        json(Person::query().where_(|p| p.name().equals("Moa")).where_(|p| p.height().gt(1))),
        json(both())
    );
    let update = || Person::update(|p| p.name().set("Mo"));
    assert_eq!(
        json(update().where_(|p| p.name().equals("Moa")).where_(|p| p.height().gt(1))),
        json(update().where_(|p| p.name().equals("Moa") & p.height().gt(1))),
    );
    assert_eq!(
        json(Person::delete_where(|p| p.name().equals("Moa")).where_(|p| p.height().gt(1))),
        json(Person::delete_where(|p| p.name().equals("Moa") & p.height().gt(1))),
    );
    // Three in a row are one flat `and`, as in core, and a quantifier goes first.
    let three = Person::query()
        .where_(|p| p.name().equals("Moa"))
        .where_(|p| p.height().gt(1))
        .where_(|p| p.friends().some(|f| f.name().equals("Jinx")));
    let first = Person::query().where_(|p| {
        p.friends().some(|f| f.name().equals("Jinx")) & (p.name().equals("Moa") & p.height().gt(1))
    });
    assert_eq!(json(three), json(first));
}

#[test]
fn a_change_has_one_target() {
    let update = || Person::update(|p| p.name().set("Mo"));
    for query in [
        update().for_("urn:moa").where_(|p| p.height().gt(1)),
        update().where_(|p| p.height().gt(1)).for_all(),
        update().for_("urn:moa").for_all(),
        update().for_all().for_all(),
    ] {
        assert!(refusal(query).contains("has one target"));
    }
    assert!(refusal(update().for_("urn:moa").for_("urn:mia")).contains("has one target"));
    let twice = Person::upsert(|p| p.name().set("Mo")).for_("urn:moa").for_("urn:mia");
    assert!(refusal(twice).contains("has one target"));
    assert!(refusal(Person::delete("urn:moa").where_(|p| p.height().gt(1))).contains("delete_where()"));
    // All, and of those the ones that fit, is a condition and nothing else.
    assert_eq!(
        json(update().for_all().where_(|p| p.height().gt(1))),
        json(update().where_(|p| p.height().gt(1)))
    );
    assert_eq!(
        json(Person::delete_all().where_(|p| p.height().gt(1))),
        json(Person::delete_where(|p| p.height().gt(1)))
    );
}

#[test]
fn a_context_has_the_value_it_had_when_it_was_given() {
    let user = Person::context("user");
    let query = Person::query().for_(&user);
    let known = user.with_value("urn:moa");
    assert!(json(query).contains(r#""subject":{"@ctx":"user"}"#));
    assert!(json(Person::query().for_(&known)).contains(r#""subject":"urn:moa""#));
}

#[test]
fn a_name_is_no_number() {
    assert!(refusal(Person::select(|p| p.name().named("2"))).contains("\"n2\""));
}

#[test]
fn having_compares_the_key_of_a_group_as_a_whole() {
    let groups = Person::select(|p| fields! { friend: p.friends(), kind: p.types(), people: expr::count() })
        .group_by(["friend", "kind"])
        .having("friend", |friend| friend.equals(iri("urn:moa")))
        .having("kind", |kind| kind.equals(iri("urn:Kind")));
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
    #[property(path = "https://example.org/origin", node_kind = shacl::IRIOrLiteral)]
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
    let text = json(Sample::query().where_(|s| s.origin().literal().equals("notes")));
    assert!(text.contains(r#"{"origin":"notes"}"#), "{text}");
    let text = json(Sample::query().where_(|s| s.origin().some(|o| o.equals(iri("urn:a")))));
    assert!(text.contains(r#"{"origin.as(Shape).some":{"":{"@id":"urn:a"}}}"#), "{text}");
}

#[test]
fn a_class_without_a_known_shape_is_no_guess() {
    let query = || Sample::query().where_(|s| s.kind().some(|k| k.label().equals("x")));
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
    let text = refusal(Select::from_shape("https://example.org/shape/Unknown"));
    assert!(text.contains("https://example.org/shape/Unknown"), "{text}");
}

#[test]
fn numbers_that_json_cannot_hold_are_refused() {
    for height in [f64::NAN, f64::INFINITY] {
        assert!(Person::query().where_(|p| p.height().equals(height)).to_json().is_err());
    }
}

#[test]
fn debug_shows_the_query_or_what_is_wrong_with_it() {
    assert!(format!("{:?}", Person::query()).contains("shape"));
    assert!(format!("{:?}", Person::select_all().for_("nowhere:moa")).contains("Unknown prefix"));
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
    let about = |user: &Context<Person>| condition(Person::query().where_(|p| p.partner().equals(user)));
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
    refused(linked_core::Triples::for_node("urn:a").limit(u64::MAX).to_json());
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

#[test]
fn several_values_of_a_context_are_counted_and_not_summed_up() {
    let user = Employee::context("user").with_value("urn:moa");
    let more = Person::query().where_(|p| p.friends().size().gt(user.bonuses().size()));
    let count =
        r#"[">",["count",{"@path":"friends"}],["count",{"@ctx":"user","@path":"as(Employee).bonuses"}]"#;
    assert!(json(more).contains(count));
    for query in [
        Person::query().where_(|_| user.bonuses().max().gt(1)),
        Person::query().where_(|_| user.bonuses().min().gt(1)),
    ] {
        assert!(refusal(query).contains("A path that starts at a context"));
    }
}

/// The store would read the path off the friend, and answer or change other people than the query says.
#[test]
fn a_closure_can_use_the_nodes_around_it() {
    fn both<T: expr::Condition>(condition: impl Fn(PersonFields) -> T, written: &str) {
        for json in [
            json(Person::query().where_(&condition)),
            json(Person::delete_where(&condition)),
            json(Person::update(|p| p.name().set("x")).where_(&condition)),
        ] {
            assert!(json.contains(&format!(r#""where":{written}}}"#)), "{json}");
        }
    }
    both(
        |p| p.friends().some(|f| f.name().equals(p.name())),
        r#"{"friends.some":{"name":{"@path":"^.name"}}}"#,
    );
    both(
        |p| p.friends().every(|f| f.name().strlen().gt(p.name().strlen())),
        r#"{"friends.every":[">",["STRLEN",{"@path":"name"}],["STRLEN",{"@path":"^.name"}]]}"#,
    );
    both(
        |p| p.friends().some(|f| f.friends().some(|g| g.name().equals(f.name()) & g.partner().equals(&p))),
        r#"{"friends.some":{"friends.some":{"name":{"@path":"^.name"},"partner":{"@path":"^.^"}}}}"#,
    );
    both(
        |p| p.friends().some(|f| f.partner().one_of((p.partner(),))),
        r#"{"friends.some":{"partner":{"oneOf":[{"@path":"^.partner"}]}}}"#,
    );
    // The condition before the quantifier is about the outer node, and stays with it.
    both(
        |p| !p.friends().some(|f| p.retired() & f.name().contains(p.name())),
        r#"{"friends.none":["and",{"@path":"^.retired"},["CONTAINS",{"@path":"name"},{"@path":"^.name"}]]}"#,
    );
    // A second condition is about the same nodes as the first.
    let twice = Person::delete_where(|p| p.name().equals("x"))
        .where_(|p| p.friends().some(|f| f.name().equals(p.name())));
    assert!(json(twice).contains(r#"{"@path":"^.name"}"#));
    registry::register::<Person>().unwrap();
    let dynamic = Delete::where_from_shape(Person::shape().id(), |p| {
        p.nodes("friends").some(|f| f.value("name").equals(p.value("name")))
    });
    assert!(json(dynamic).contains(r#""where":{"friends.some":{"name":{"@path":"^.name"}}}"#));
}

#[test]
fn a_linked_path_keeps_its_node_as_an_argument() {
    let far = |f: &PersonFields, p: &PersonFields| {
        (f.name().concat(p.partner().name()).equals("x"), f.name().starts_with(p.partner().name()))
    };
    let query = Person::query().where_(|p| {
        p.friends().some(|f| {
            let (joined, starts) = far(&f, &p);
            joined
                & starts
                & expr::first_defined((p.partner().name(), f.partner().name())).equals(p.name())
                & expr::if_then(p.partner().retired(), p.height(), f.height()).lt(p.friends().height().max())
        })
    });
    let text = condition(query);
    for part in [
        r#"["CONCAT",{"@path":"name"},{"@path":"^.partner.name"}]"#,
        r#"["STRSTARTS",{"@path":"name"},{"@path":"^.partner.name"}]"#,
        r#"["COALESCE",{"@path":"^.partner.name"},{"@path":"partner.name"}],{"@path":"^.name"}"#,
        r#"["IF",{"@path":"^.partner.retired"},{"@path":"^.height"},{"@path":"height"}]"#,
        r#"["max",{"@path":"^.friends.height"}]"#,
    ] {
        assert!(text.contains(part), "{part} in {text}");
    }
}

#[test]
fn a_path_does_not_leave_its_query() {
    let mut kept = None;
    let _ = Person::query().where_(|p| {
        kept = Some(p.clone());
        p.name().equals("x")
    });
    let kept = kept.expect("the closure was called");
    for text in [
        refusal(Person::query().where_(|_| kept.name().equals("x"))),
        refusal(Person::query().where_(|p| p.partner().equals(&kept))),
        refusal(Person::query().where_(|p| p.friends().some(|f| f.name().equals(kept.name())))),
        refusal(Person::select(|_| kept.height().max())),
        refusal(Person::query().minus(|_| kept.name())),
        refusal(Person::delete_where(|_| kept.name().equals("x"))),
        refusal(Person::update(|p| p.name().set(kept.name().ucase())).for_("urn:x")),
        // The data of a new node is about that node alone.
        refusal(
            Person::update(|p| p.partner().set(Person::node(|f| f.name().set(p.name().ucase()))))
                .for_("urn:x"),
        ),
        // Neither does one of a closure that returned.
        refusal(Person::query().where_(|p| {
            let mut friend = None;
            let some = p.friends().some(|f| {
                friend = Some(f.name());
                f.name().equals("x")
            });
            some & friend.expect("a path").equals("y")
        })),
    ] {
        assert!(text.contains("belongs to another query, or to a closure that has returned"), "{text}");
    }
}

#[test]
fn a_nested_select_reads_values_of_the_outer_node() {
    let query = json(Person::select(|p| p.friends().select(|f| fields! { name: f.name(), of: p.name() })));
    assert!(
        query.contains(r#"[{"name":{"customKey":"name"}},{"value":{"@path":"^.name"},"customKey":"of"}]"#),
        "{query}"
    );
    // A set of fields with a nested select of its own, used further in.
    let card = Person::fields(|p| p.friends().select(|f| fields! { name: f.name(), of: p.name() }));
    let nested = json(Person::select(|p| p.friends().select(|f| f.partner().preload_for(&card))));
    assert!(nested.contains(r#""of""#) && nested.contains(r#"{"@path":"^.name"}"#), "{nested}");
    let merged =
        FieldSet::merge(&[card.untyped(), Person::fields(|q| q.friends().select(|_| q.height())).untyped()]);
    let merged = merged.to_json().unwrap();
    assert!(merged.contains(r#"{"value":{"@path":"^.height"}}"#), "{merged}");
}

#[test]
fn two_values_under_one_key_are_not_sent() {
    let dataset = Fake::new(|_, json| panic!("sent {json}"));
    let query = Person::select(|p| (p.name().strlen(), p.height() + 1));
    query.to_json().expect("the contract has this form");
    let error = block_on(query.exec_on(&dataset)).expect_err("a refusal").to_string();
    assert!(error.contains("Two fields have the name \"expr\" in the result"), "{error}");
    let query = Person::select(|p| p.friends().select(|f| (f.name(), p.name())));
    let error = block_on(query.exec_on(&dataset)).expect_err("a refusal").to_string();
    assert!(error.contains("Two fields have the name \"name\" in the result"), "{error}");
}

#[test]
fn a_condition_on_the_members_alone_chooses_what_is_changed() {
    let query = Person::delete_where(|p| {
        let named = p.name().equals("x");
        p.friends().some(|f| f.friends().some(|g| g.name().equals(g.name())) & f.this().is_defined()) & named
    });
    query.to_json().unwrap();
    Person::delete_where(|p| !p.friends().every(|f| f.as_::<Employee>().name().equals(f.name())))
        .to_json()
        .unwrap();
    Person::delete_where(|p| p.friends().equals(iri("urn:x"))).to_json().unwrap();
    let user = Person::context("user").with_value("urn:moa");
    Person::delete_where(|p| p.friends().some(|f| f.name().equals(user.name()))).to_json().unwrap();
}

#[test]
fn two_fields_do_not_share_a_name() {
    let twice = "Two fields have the name \"x\" in the result: 'name' and 'height'";
    assert!(refusal(Person::select(|p| (p.name().named("x"), p.height().named("x")))).contains(twice));
    assert!(refusal(Person::select(|p| (p.name().named("x"), p.height().named("x")))).contains(twice));
    assert!(refusal(Person::select(|p| p
        .friends()
        .select(|f| (f.name().named("x"), f.height().named("x")))))
    .contains(twice));
    assert!(
        refusal(Person::select(|p| (p.height(), p.name().named("height")))).contains("the name \"height\"")
    );
    assert!(refusal(Person::select(|p| (p.friends().size().named("friends"), p.friends().name())))
        .contains("the name \"friends\""));
    Person::select(|p| fields! { height: p.name(), name: p.height() }).to_json().unwrap();
    Person::select(|p| (p.name(), p.name(), p.name().strlen(), p.height() + 1)).to_json().unwrap();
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

#[test]
fn a_name_and_its_operator_write_the_same() {
    fn same(by_name: impl Query, by_sign: impl Query) {
        assert_eq!(json(by_name), json(by_sign));
    }
    same(
        Employee::query().where_(|e| e.name().equals("Ada").and(e.salary().gt(1)).or(e.salary().lt(0).not())),
        Employee::query().where_(|e| e.name().equals("Ada") & e.salary().gt(1) | !e.salary().lt(0)),
    );
    same(
        Employee::query().where_(|e| e.friends().some(|f| f.height().gt(1)).and(e.salary().gt(1)).not()),
        Employee::query().where_(|e| !(e.friends().some(|f| f.height().gt(1)) & e.salary().gt(1))),
    );
    same(
        Employee::select(|e| e.salary().plus(1).times(2).minus(e.salary()).divide(4).named("n")),
        Employee::select(|e| (((e.salary() + 1) * 2 - e.salary()) / 4).named("n")),
    );
    same(
        Employee::select(|e| e.friends().size().plus(1).named("n")),
        Employee::select(|e| (e.friends().size() + 1).named("n")),
    );
}

#[test]
fn a_shared_name_is_never_lost() {
    let refused = [
        Person::select(|p| p.friends().select(|f| (p.name().shared_as("h"), f.name().shared_as("h"))))
            .to_json(),
        Person::select(|p| p.friends().shared_as("x").size()).to_json(),
        Person::select(|p| p.friends().name().shared_as("x").min().named("a")).to_json(),
        Person::select(|p| p.name().shared_as("x").ucase().named("a")).to_json(),
        Person::select(|p| p.name()).order_by(|p| p.name().shared_as("x")).to_json(),
        Person::query().minus(|p| p.name().shared_as("x")).to_json(),
    ];
    for refused in refused {
        let error = refused.unwrap_err().to_string();
        assert!(error.contains("names the end of a path that is selected as it is"), "{error}");
    }
}

#[test]
fn a_value_of_the_outer_node_in_a_sub_select_is_one_value() {
    let refused = [
        Person::select(|p| p.friends().select(|f| (f.name(), p.friends().name()))).to_json(),
        Person::select(|p| p.friends().select(|f| (f.name(), p.friends().friends().name()))).to_json(),
        Person::select(|p| p.friends().select(|f| (f.name(), p.friends().size()))).to_json(),
        Person::select(|p| p.friends().select(|f| (f.name(), p.partner()))).to_json(),
    ];
    for (index, refused) in refused.into_iter().enumerate() {
        assert!(refused.is_err(), "{index} {refused:?}");
    }
}

#[test]
fn minus_takes_the_nodes_of_a_shape_as_a_condition_only() {
    let error = Person::query().minus(|_| Person::match_all()).to_json().unwrap_err();
    assert!(error.to_string().contains("some_exist()"), "{error}");
}

#[test]
fn a_node_without_a_label_does_not_fail_the_read() {
    let dataset = Fake::new(|_, _| {
        Ok(json!([
            {"id": "ex:a", "name": "Moa", "label": "a person", "partner": null},
            {"id": "ex:b", "name": "Jinx", "label": null, "partner": {"id": "ex:a", "label": null}},
        ]))
    });
    let query = Person::select(|p| (p.name(), p.label(), p.partner().label()));
    let rows = block_on(query.exec_on(&dataset)).unwrap();
    let labels: Vec<(Option<&str>, Option<&str>)> =
        rows.iter().map(|row| (row.fields.1.as_deref(), row.fields.2.as_deref())).collect();
    assert_eq!(labels, [(Some("a person"), None), (None, None)]);
}

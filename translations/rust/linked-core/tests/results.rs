//! What a query answers, as Rust types.

use linked_core::{expr, prelude::*, Date, DateTime, FieldSet, Iri, List, Row, Select, Value};
use linked_core::{Anything, ExecError, Resource};
use serde_json::json;
use support::{block_on, Fake};

mod support;

const EX: &str = "https://example.org/";

#[derive(Shape)]
struct Person {
    #[property(path = "https://example.org/name")]
    name: String,
    #[property(path = "https://example.org/born")]
    born: Option<Date>,
    #[property(path = "https://example.org/seen")]
    seen: Option<DateTime>,
    #[property(path = "https://example.org/age")]
    age: Option<u32>,
    #[property(path = "https://example.org/score")]
    score: Option<f64>,
    #[property(path = "https://example.org/nick")]
    nick_names: Vec<String>,
    #[property(path = "https://example.org/friend")]
    friends: Vec<Person>,
    #[property(path = "https://example.org/partner")]
    partner: Option<Box<Person>>,
    #[property(path = "https://example.org/home")]
    home: Resource,
    #[property(path = "https://example.org/note")]
    note: Option<Anything>,
    #[property(path = "https://example.org/steps")]
    steps: List<i32>,
}

#[derive(Shape)]
#[shape(extends = Person)]
struct Employee {
    #[property(path = "https://example.org/salary")]
    salary: Option<i64>,
}

fn answer<Q: Query>(query: Q, json: Value) -> Result<Q::Answer, ExecError> {
    block_on(query.exec_on(&Fake::new(|_, _| Ok(json.clone()))))
}

fn read<Q: Query>(query: Q, json: Value) -> Q::Answer {
    answer(query, json).unwrap_or_else(|error| panic!("{error}"))
}

fn misfit<Q: Query>(query: Q, json: Value) -> String {
    match answer(query, json) {
        Err(ExecError::Answer(misfit)) => misfit.to_string(),
        Err(error) => panic!("another error: {error}"),
        Ok(_) => panic!("must not fit"),
    }
}

fn id(name: &str) -> Iri {
    iri(format!("{EX}{name}"))
}

#[test]
fn a_field_a_tuple_and_a_struct() {
    let names: Vec<Row<String>> =
        read(Person::select(|p| p.name()), json!([{"id": "https://example.org/moa", "name": "Moa"}]));
    assert_eq!(names, [Row { id: id("moa"), fields: "Moa".to_owned() }]);

    let row = json!([{
        "id": "https://example.org/moa", "name": "Moa", "born": {"__dt": "1990-05-17T00:00:00.000Z"},
        "age": 34, "friends": [{"id": "https://example.org/kim", "name": "Kim"}],
    }]);
    let query = Person::select(|p| (p.name(), p.born(), p.age(), p.friends().name()));
    let people: Vec<Row<(String, Option<Date>, Option<u32>, Vec<String>)>> = read(query, row.clone());
    assert_eq!(people[0].0, "Moa");
    assert_eq!(people[0].1, Some(Date::new(1990, 5, 17).unwrap()));
    assert_eq!((people[0].2, &people[0].3), (Some(34), &vec!["Kim".to_owned()]));

    let query = Person::select(|p| fields! { title: p.name(), friends: p.friends().select(|f| f.name()) });
    let mut row = row;
    row[0]["title"] = json!("Moa");
    let people = read(query, row);
    assert_eq!((people[0].id.as_str(), people[0].title.as_str()), ("https://example.org/moa", "Moa"));
    assert_eq!((&people[0].friends[0].id, people[0].friends[0].fields.as_str()), (&id("kim"), "Kim"));
}

#[test]
fn a_create_with_an_id_is_answered_with_that_id() {
    let create = || {
        Person::create(|p| (p.name().set("Moa"), p.home().set(iri("urn:home"))))
            .with_id("https://example.org/moa")
    };
    let row = |id: &str| json!({"id": id, "name": "Moa", "home": {"id": "urn:home"}});
    read(create(), row("https://example.org/moa"));
    assert!(misfit(create(), row("https://example.org/other")).contains("<https://example.org/other>"));
}

#[test]
fn one_or_nothing() {
    let one = || Person::select(|p| p.name()).for_("https://example.org/moa");
    let moa: Option<Row<String>> = read(one(), json!({"id": "https://example.org/moa", "name": "Moa"}));
    assert_eq!(moa.unwrap().fields, "Moa");
    assert!(read(one(), Value::Null).is_none());
    assert!(misfit(one(), json!([])).contains("a list"));
    assert!(misfit(Person::select(|p| p.name()), Value::Null).contains("null where a list"));
    // Nobody is not asked about.
    let nobody = Person::select(|p| p.name()).for_(None::<Iri>);
    assert_eq!(block_on(nobody.exec_on(&Fake::new(|_, _| panic!("sent")))).unwrap(), None);
}

#[test]
fn how_often_a_value_is_there_shows_in_its_type() {
    let query = Person::select(|p| {
        (p.partner().name(), p.partner().nick_names(), p.friends().age(), p.home(), p.friends(), p.steps())
    });
    let row = json!([{
        "id": "https://example.org/moa",
        "partner": {"id": "https://example.org/kim", "name": "Kim", "nickNames": ["K"]},
        "friends": [{"id": "https://example.org/a", "age": 3}, {"id": "https://example.org/b"}],
        "home": {"id": "https://example.org/home"}, "steps": [3, 1, 3],
    }]);
    type Fields = (Option<String>, Vec<String>, Vec<u32>, Iri, Vec<Iri>, Vec<i32>);
    let rows: Vec<Row<Fields>> = read(query, row);
    let fields = &rows[0].fields;
    assert_eq!((fields.0.as_deref(), fields.1.len(), &fields.2), (Some("Kim"), 1, &vec![3]));
    assert_eq!((&fields.3, &fields.4, &fields.5), (&id("home"), &vec![id("a"), id("b")], &vec![3, 1, 3]));
}

#[test]
fn computed_values_and_counts() {
    let query = Person::select(|p| {
        fields! { length: p.name().strlen(), more: p.score() + 1, known: p.friends().size(), old: p.age().gt(9) }
    });
    let row = json!([{"id": "https://example.org/moa", "length": 3, "more": null, "known": 2, "old": true}]);
    let rows = read(query, row);
    let (length, more, known, old): (Option<i64>, Option<f64>, u64, Option<bool>) =
        (rows[0].length, rows[0].more, rows[0].known, rows[0].old);
    assert_eq!((length, more, known, old), (Some(3), None, 2, Some(true)));
    let query = Person::select(|p| p.name().strlen());
    assert!(misfit(query, json!([{"id": "urn:a"}])).contains("\"[0].expr\" is missing"));

    let groups = Person::select(|p| fields! { age: p.age(), people: expr::count(), best: p.score().max() });
    let groups = read(groups.group_by(["age"]), json!([{"age": 34, "people": 2, "best": 1.5}]));
    assert_eq!((groups[0].age, groups[0].people, groups[0].best), (Some(34), 2, Some(1.5)));

    assert_eq!(read(Person::count(), json!(3)), 3);
    for wrong in [json!(-1), json!(1.5), json!("3"), Value::Null] {
        assert!(misfit(Person::count(), wrong).contains("a count is a whole number"));
    }
    assert!(misfit(Person::exists("urn:a"), json!(1)).contains("an ask is a boolean"));
}

#[test]
fn every_property_in_a_struct_of_the_shape() {
    let row = json!([{
        "id": "https://example.org/moa", "label": "M", "type": [{"id": "https://example.org/Person"}],
        "name": "Moa", "score": 1, "nickNames": ["Mo"], "home": {"id": "https://example.org/home"},
        "seen": {"__dt": "2024-02-29T10:00:00.250Z"}, "note": {"id": "https://example.org/n"}, "salary": 100,
    }]);
    let people: Vec<Row<EmployeeRow>> = read(Employee::select_all(), row);
    let moa = &people[0];
    assert_eq!((moa.salary, moa.name.as_str(), moa.label.as_deref()), (Some(100), "Moa", Some("M")));
    assert_eq!((moa.score, &moa.nick_names, &moa.friends), (Some(1.0), &vec!["Mo".to_owned()], &vec![]));
    assert_eq!(moa.seen, Some(DateTime::parse("2024-02-29T10:00:00.25Z").unwrap()));
    assert_eq!(
        (moa.note.clone(), &moa.type_[0]),
        (Some(json!({"id": "https://example.org/n"})), &id("Person"))
    );
}

#[test]
fn fields_by_name_answer_json() {
    let query = || Person::query().select_fields(["name", "born"]);
    let row = json!([{"id": "urn:a", "name": "Moa", "born": {"__dt": "1990-05-17T00:00:00.000Z"}, "x": 1}]);
    let rows: Vec<Row<Value>> = read(query(), row);
    assert_eq!(rows[0].fields, json!({"id": "urn:a", "name": "Moa", "born": "1990-05-17"}));
    assert_eq!(rows[0]["name"], "Moa");
    assert!(misfit(query(), json!([{"id": "urn:a", "born": 1}]))
        .contains("\"[0].born\" is a number where a date"));

    let short = true;
    let either = Person::select(|p| if short { p.name().untyped() } else { p.nick_names().untyped() });
    assert_eq!(read(either, json!([{"id": "urn:a", "name": "Moa"}]))[0].fields, json!("Moa"));

    let card: FieldSet<(String, Option<u32>)> = Person::fields(|p| (p.name(), p.age()));
    let query: Select<Person, _> = Person::select(|p| p.name()).preload(|p| p.partner(), &card);
    let row = json!([{"id": "urn:a", "name": "Moa", "partner": {"id": "urn:b", "name": "Kim", "age": 3}}]);
    let rows = read(query, row);
    let (name, partner): &(String, Option<Row<(String, Option<u32>)>>) = &rows[0].fields;
    assert_eq!(
        (name.as_str(), partner.as_ref().unwrap().fields.clone()),
        ("Moa", ("Kim".to_owned(), Some(3)))
    );
}

#[test]
fn what_does_not_fit_is_named() {
    let names = || Person::select(|p| (p.name(), p.age(), p.friends().name()));
    for (row, problem) in [
        (json!([{"id": "urn:a", "age": "3"}]), "\"[0].age\" is a text where a whole number belongs"),
        (json!([{"id": "urn:a", "name": "Moa", "age": -3}]), "\"[0].age\" is -3, which no `u32` can hold"),
        (json!([{"id": "urn:a"}]), "\"[0].name\" has no value"),
        (json!([{"name": "Moa"}]), "\"[0].id\" is missing"),
        (
            json!([{"id": "urn:a", "name": "Moa", "friends": [{"id": "urn:b", "name": 3}]}]),
            "\"[0].friends.name\" is a number where a text belongs",
        ),
        (json!({"error": "no"}), "is an object where a list of rows belongs"),
    ] {
        let text = misfit(names(), row);
        assert!(text.contains(problem), "{text}");
    }
}

#[test]
fn writes() {
    let echo = json!({"id": "urn:a", "name": "Moa", "seen": {"__dt": "2024-02-29T10:00:00.000Z"}});
    let created = read(Person::create(|p| (p.name().set("Moa"), p.home().set(iri("urn:h")))), echo.clone());
    assert_eq!((created.id.as_str(), &created["seen"]), ("urn:a", &json!("2024-02-29T10:00:00.000Z")));
    let update = || Person::update(|p| p.name().set("Moa"));
    assert_eq!(read(update().for_("urn:a"), echo).id, iri("urn:a"));
    let () = read(update().for_all(), json!({"id": ""}));
    let () = read(Person::delete_all(), json!({"deleted": [], "count": 0}));
    assert!(misfit(update().for_("urn:a"), Value::Null).contains("null where a node belongs"));
}

/// A server that answers something else than was asked is not believed.
#[test]
fn answers_that_hide_a_failure() {
    let moa = "https://example.org/moa";
    let other = || json!({"id": "https://example.org/kim", "name": "Kim"});
    let about = "is <https://example.org/kim>, and the query is about <https://example.org/moa>";
    assert!(misfit(Person::select(|p| p.name()).for_(moa), other()).contains(about));
    assert!(misfit(Person::update(|p| p.name().set("Moa")).for_(moa), other()).contains(about));
    let query = Person::select(|p| p.name()).for_(moa);
    assert!(query.check_answer(other()).is_err());

    for wrong in [json!({}), Value::Null, json!([]), json!({"deleted": {}, "count": 1})] {
        assert!(misfit(Person::delete(moa), wrong).contains("\"deleted\" is"));
    }
    assert!(misfit(Person::delete(moa), json!({"deleted": [{"id": moa}]})).contains("\"count\" is"));
    let friends = json!([{"id": moa, "friends": {}}]);
    assert!(misfit(Person::select(|p| p.friends().name()), friends).contains("\"[0].friends\" is an object"));
    let groups = || Person::select(|p| fields! { age: p.age(), people: expr::count() }).group_by(["age"]);
    assert!(misfit(groups(), json!([{"age": 3}])).contains("\"[0].people\" is missing"));
    let null = misfit(groups(), json!([{"age": 3, "people": null}]));
    assert!(null.contains("\"[0].people\" is null where a count belongs"));
}

#[test]
fn numbers_that_a_type_cannot_hold() {
    #[derive(Shape)]
    struct Numbers {
        #[property(path = "https://example.org/long")]
        long: Option<i64>,
        #[property(path = "https://example.org/single")]
        single: Option<f32>,
    }
    let long =
        |number: Value| answer(Numbers::select(|n| n.long()), json!([{"id": "urn:n", "long": number}]));
    assert_eq!(long(json!(i64::MAX)).unwrap()[0].fields, Some(i64::MAX));
    assert_eq!(long(json!(-9_223_372_036_854_775_808.0)).unwrap()[0].fields, Some(i64::MIN));
    for number in [json!(u64::MAX), json!(9_223_372_036_854_775_808.0), json!(1e300)] {
        assert!(
            long(number.clone()).unwrap_err().to_string().contains("which no `i64` can hold"),
            "{number}"
        );
    }
    let single = Numbers::select(|n| n.single());
    assert!(misfit(single, json!([{"id": "urn:n", "single": 1e300}])).contains("which no `f32` can hold"));
}

/// A day is a day wherever the program runs: nothing in the library knows of a local time.
#[test]
fn days_stay_what_they_are() {
    let day = Date::new(1990, 5, 17).unwrap();
    let query = Person::select(|p| p.born()).where_(|p| p.born().equals(day));
    assert!(query.to_json().unwrap().contains("1990-05-17T00:00:00.000Z"));
    for written in
        [json!({"__dt": "1990-05-17T00:00:00.000Z"}), json!("1990-05-17"), json!("1990-05-17T00:00:00Z")]
    {
        let query = Person::select(|p| p.born()).where_(|p| p.born().equals(day));
        assert_eq!(read(query, json!([{"id": "urn:a", "born": written}]))[0].fields, Some(day));
    }
    // Beyond four digits a year has a sign, and is read back.
    let far = Date::new(12_024, 1, 31).unwrap();
    assert_eq!(far.to_string(), "+012024-01-31");
    let query = Person::select(|p| p.born());
    let stored = json!([{"id": "urn:a", "born": {"__dt": DateTime::from(far).to_string()}}]);
    assert_eq!(read(query, stored)[0].fields, Some(far));
}

/// What a write stored is read with the types of the shape.
#[test]
fn writes_are_typed() {
    let echo = json!({"id": "urn:a", "name": "Moa", "seen": {"__dt": "2024-02-29T10:00:00.000Z"},
        "friends": [{"id": "urn:b"}]});
    let made = read(Person::create(|p| (p.name().set("Moa"), p.home().set(iri("urn:h")))), echo);
    let (name, seen, friends) = made.read(|p| (p.name(), p.seen(), p.friends())).expect("typed");
    assert_eq!((name.as_str(), friends[0].as_str()), ("Moa", "urn:b"));
    assert_eq!(seen, Some(DateTime::parse("2024-02-29T10:00:00.000Z").expect("a date")));
    assert_eq!(made.read(|p| p.age()).expect("nothing"), None);
    let missing = made.read(|p| p.friends().select(|f| f.name())).expect_err("not stored").to_string();
    assert!(missing.contains("untyped()"), "{missing}");
}

/// A delete answers the nodes it was asked to delete, with those that belonged to them.
#[test]
fn a_delete_of_something_else_is_no_answer() {
    let gone = |ids: &[&str]| {
        let deleted: Vec<_> = ids.iter().map(|id| json!({"id": id})).collect();
        json!({"count": ids.len(), "deleted": deleted})
    };
    assert_eq!(read(Person::delete("urn:a"), gone(&["urn:b", "urn:a"])).count, 2);
    assert_eq!(read(Person::delete("urn:a"), gone(&[])).count, 0);
    assert!(misfit(Person::delete("urn:a"), gone(&["urn:b"])).contains("none of the nodes to delete"));
}

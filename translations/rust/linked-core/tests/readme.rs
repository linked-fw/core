//! The examples of README.md and of the text for the pull request. Those of the app are in
//! `examples/billing`, the others here. The first tests fail when a block is in neither.
#![cfg(feature = "remote")]
#![allow(dead_code, unused_variables)]

use std::sync::LazyLock;

use linked_core::ontologies::rdf;
use linked_core::{expr, fields, ontology, prelude::*, registry};
use linked_core::{
    shared, Date, DateTime, DraftGraph, ExecError, FieldSet, Iri, LinkedStorage, List, RemoteDataset,
    RemoteDatasetError, Resource, Row, Select, ShapeCatalog, Storage, Triples, Value,
};
use serde_json::json;

use linked_core::{Answer, BoxFuture, Dataset, DatasetError, QueryFeature, QueryKind, Request};

const SOURCES: [&str; 6] = [
    include_str!("../examples/first.rs"),
    include_str!("readme.rs"),
    // Its example for `package!` is a test of the documentation.
    include_str!("../src/package.rs"),
    include_str!("../../examples/billing/src/ontologies.rs"),
    include_str!("../../examples/billing/src/shapes.rs"),
    include_str!("../../examples/billing/src/main.rs"),
];
const README: &str = include_str!("../../README.md");
const REPORT: &str = include_str!("../../docs/report.md");

/// Without white space and the commas at the end of a list, which formatting changes.
fn letters(text: &str) -> String {
    let text: String = text.split_whitespace().collect();
    text.replace(",)", ")").replace(",}", "}")
}

fn blocks<'a>(text: &'a str, language: &str) -> Vec<&'a str> {
    let fence = format!("```{language}\n");
    text.split(fence.as_str()).skip(1).filter_map(|rest| rest.split("```").next()).collect()
}

fn all_are_tested(text: &str) {
    let sources = SOURCES.map(letters);
    let blocks = blocks(text, "rust");
    assert!(!blocks.is_empty());
    for part in blocks.iter().flat_map(|block| block.split("\n\n")) {
        let known = letters(part);
        assert!(sources.iter().any(|source| source.contains(&known)), "in no test:\n{part}");
    }
}

#[test]
fn the_examples_of_the_readme_are_tested() {
    all_are_tested(README);
}

#[test]
fn the_examples_for_the_pull_request_are_tested() {
    all_are_tested(REPORT.split("## Details").next().expect("the text for the pull request"));
}

#[test]
fn the_config_file_is_that_of_the_app() {
    let file = include_str!("../../examples/billing/linked.backend.datasets.json");
    assert_eq!(letters(blocks(README, "json")[0]), letters(file));
}

ontology! {
    mod schema = "https://schema.org/" { Person, name, birthDate, knows }
}

ontology! {
    mod ex = "https://example.org/ont/" {
        Employee, Dog, author, name, size, some, salary, guardDogLevel,
        age, hobby, status, isRealPerson, lastSeen, nickName, steps, bestFriend, pet,
    }
}

#[derive(Shape)]
#[shape(target_class = schema::Person)]
struct Person {
    #[property(path = schema::name)]
    name: String,
    #[property(path = schema::birthDate)]
    birth_date: Option<Date>,
    #[property(path = ex::age, min_inclusive = 0)]
    age: Option<u32>,
    #[property(path = ex::hobby)]
    hobby: Option<String>,
    #[property(path = ex::status, in = ["active", "inactive", "archived"])]
    status: Option<String>,
    #[property(path = ex::isRealPerson)]
    is_real_person: Option<bool>,
    #[property(path = ex::lastSeen)]
    last_seen: Option<DateTime>,
    #[property(path = ex::nickName)]
    nick_names: Vec<String>,
    #[property(path = ex::steps)]
    steps: List<String>,
    #[property(path = schema::knows)]
    knows: Vec<Person>,
    #[property(path = ex::bestFriend)]
    best_friend: Option<Box<Person>>,
    #[property(path = ex::pet)]
    pets: Vec<Pet>,
}

#[derive(Shape)]
#[shape(extends = Person, target_class = ex::Employee)]
struct Employee {
    #[property(path = ex::salary)]
    salary: Option<i32>,
}

#[derive(Shape)]
struct Pet {
    #[property(path = [ex::author, ex::name])]
    named_by: Vec<String>,
}

#[derive(Shape)]
#[shape(extends = Pet, target_class = ex::Dog)]
struct Dog {
    #[property(path = ex::guardDogLevel)]
    guard_dog_level: Option<i32>,
}

/// Answers every query with what fits it best: nothing for a read, and the node for a write.
struct Echo;

impl Echo {
    fn answer(query: &Request) -> Value {
        let json: Value = serde_json::from_str(query.json()).expect("JSON");
        match query.kind() {
            QueryKind::Count => json!(0),
            QueryKind::Ask => json!(false),
            QueryKind::Create => json!({
                "id": "https://my.app/new",
                "name": json["data"]["name"],
                "birthDate": json["data"]["birthDate"]["@date"],
            }),
            QueryKind::Update | QueryKind::Upsert => {
                json!({"id": json.get("targetId").cloned().unwrap_or(json!(""))})
            }
            QueryKind::Delete => json!({"deleted": [], "count": 0}),
            _ if json.get("one").is_some() => Value::Null,
            _ => json!([]),
        }
    }
}

impl Dataset for Echo {
    fn supports(&self) -> &[QueryFeature] {
        static FEATURES: LazyLock<Vec<QueryFeature>> =
            LazyLock::new(|| [QueryFeature::ALL, &[QueryFeature::Extension("span")]].concat());
        &FEATURES
    }
    fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        Box::pin(async { Ok(Echo::answer(query)) })
    }
    fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.read_query(query)
    }
    fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.read_query(query)
    }
    fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.read_query(query)
    }
    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        Box::pin(async { Ok("tx-1".to_owned()) })
    }
    fn commit<'a>(&'a self, _: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { Ok(()) })
    }
    fn rollback<'a>(&'a self, _: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { Ok(()) })
    }
}

type Outcome<T = (), E = Box<dyn std::error::Error>> = Result<T, E>;

/// Every query of the README is valid and reads its answer.
#[tokio::test]
async fn the_queries_run() -> Outcome {
    LinkedStorage::set_default_dataset(Echo);
    registry::register::<(Person, Employee, Dog)>()?;
    basic_selection().await?;
    target_a_specific_subject().await?;
    multiple_paths_nested_paths().await?;
    sub_queries().await?;
    where_equals().await?;
    and_or().await?;
    set_filtering_some_every().await?;
    quantifiers_without_a_condition().await?;
    paths_of_the_outer_node().await?;
    nodes_of_another_shape().await?;
    shared_values().await?;
    missing_values_in_a_condition().await?;
    outer_where_chaining().await?;
    counting().await?;
    grouping_and_aggregates().await?;
    node_types_types().await?;
    triples_reads_no_shape().await?;
    custom_result_formats().await?;
    computed_expressions().await?;
    expression_based_where_filters().await?;
    the_module_expr().await?;
    query_as_type_casting_to_a_sub_shape().await?;
    minus_exclusion().await?;
    sorting_limiting_one().await?;
    query_context().await?;
    preload().await?;
    create().await?;
    typed_answers_of_writes().await?;
    update().await?;
    delete().await?;
    fields_by_name().await?;
    transactions().await?;
    refusals().await?;
    let person = Select::from_shape("https://linked.cm/shape/linked-core/Person").select_fields(["name"]);
    assert_eq!(person.to_json()?, Person::query().select_fields(["name"]).to_json()?);
    shapes_in_a_store()?;
    Ok(())
}

async fn basic_selection() -> Result<(), ExecError> {
    let names: Vec<Row<String>> = Person::select(|p| p.name()).await?;
    let friends: Vec<Row<Vec<Iri>>> = Person::select(|p| p.knows()).await?;
    let dates = Person::select(|p| (p.birth_date(), p.name())).await?;
    let flags = Person::select(|p| p.is_real_person()).await?;
    Ok(())
}

async fn target_a_specific_subject() -> Result<(), ExecError> {
    let one: Option<Row<String>> = Person::select(|p| p.name()).for_("https://my.app/node1").await?;
    let some = Person::select(|p| p.name()).for_all(["https://my.app/node1", "https://my.app/node2"]).await?;
    Ok(())
}

async fn multiple_paths_nested_paths() -> Result<(), ExecError> {
    let mixed = Person::select(|p| (p.name(), p.knows(), p.best_friend().name())).await?;
    let deep = Person::select(|p| p.knows().best_friend().name()).await?;
    Ok(())
}

async fn sub_queries() -> Result<(), ExecError> {
    let detailed = Person::select(|p| p.knows().select(|f| f.name())).await?;
    let sorted = Person::select(|p| p.knows().select(|f| f.name()).order_by(|f| f.name()).limit(3)).await?;

    let all_people: Vec<Row<PersonRow>> = Person::select_all().await?;
    let detailed_all = Person::select(|p| p.knows().select_all()).await?;
    Ok(())
}

async fn where_equals() -> Result<(), ExecError> {
    let filtered = Person::query().where_(|p| p.name().equals("Semmy")).await?;
    let by_ref = Person::query().where_(|p| p.best_friend().equals(iri("https://my.app/node3"))).await?;
    Ok(())
}

async fn and_or() -> Result<(), ExecError> {
    let and_query =
        Person::select(|p| p.knows().where_(|f| f.name().equals("Moa").and(f.hobby().equals("Jogging"))))
            .await?;
    let or_query =
        Person::select(|p| p.knows().where_(|f| f.name().equals("Jinx") | f.hobby().equals("Jogging")))
            .await?;
    Ok(())
}

async fn set_filtering_some_every() -> Result<(), ExecError> {
    let implicit_some = Person::query().where_(|p| p.knows().name().equals("Moa")).await?;
    let explicit_some = Person::query().where_(|p| p.knows().some(|f| f.name().equals("Moa"))).await?;
    let every = Person::query()
        .where_(|p| p.knows().every(|f| f.name().equals("Moa") | f.name().equals("Jinx")))
        .await?;
    let none = Person::query().where_(|p| p.knows().none(|f| f.hobby().equals("Chess"))).await?;
    Ok(())
}

async fn quantifiers_without_a_condition() -> Result<(), ExecError> {
    let alone = Person::query().where_(|p| p.knows().none_exist()).await?;
    let fans = Person::query()
        .where_(|p| p.knows().where_(|f| f.hobby().equals("Chess")).pets().some_exist())
        .await?;
    let real = Person::query().where_(|p| p.is_real_person()).await?;
    Ok(())
}

async fn paths_of_the_outer_node() -> Result<(), ExecError> {
    let same_hobby = Person::query().where_(|p| p.knows().some(|f| f.hobby().equals(p.hobby()))).await?;
    let mutual = Person::query().where_(|p| p.knows().some(|f| f.best_friend().equals(&p))).await?;
    let older = Person::select(|p| p.knows().where_(|f| f.age().gt(p.age())).name()).await?;
    let with_outer = Person::select(|p| p.knows().select(|f| (f.name(), p.hobby().named("mine")))).await?;
    Ok(())
}

async fn nodes_of_another_shape() -> Result<(), ExecError> {
    let teams = Employee::select(|e| {
        let team = Employee::match_(|other| other.salary().equals(e.salary()));
        (e.name(), team.select(|other| other.name()).named("team"))
    })
    .await?;
    let without_fans =
        Person::query().where_(|p| Person::match_(|fan| fan.knows().equals(&p)).none_exist()).await?;
    let top = Employee::query()
        .where_(|e| Employee::match_all().every(|other| other.salary().lte(e.salary())))
        .await?;
    Ok(())
}

async fn shared_values() -> Result<(), ExecError> {
    let same_hobby = Person::select(|p| {
        let hobby = p.hobby().shared_as("hobby");
        (p.name(), p.knows().hobby().shared_with(&hobby), hobby)
    })
    .await?;
    let by_name = Person::query()
        .select_fields(("name", shared("hobby", "hobby"), shared("knows.hobby", "hobby")))
        .await?;
    Ok(())
}

async fn missing_values_in_a_condition() -> Result<(), ExecError> {
    // Everybody but the chess players called Moa, also a person without a hobby.
    let others = Person::select(|p| p.name())
        .where_(|p| !(p.name().equals("Moa") & p.hobby().equals("Chess")))
        .await?;
    Ok(())
}

async fn outer_where_chaining() -> Result<(), ExecError> {
    let name = Some("Moa");
    let outer = Person::select(|p| p.knows()).where_(|p| p.name().equals("Semmy")).await?;
    let mut query = Person::query().where_(|p| p.hobby().is_defined());
    if let Some(name) = name {
        query = query.where_(|p| p.name().contains(name));
    }
    query.await?;
    Ok(())
}

async fn counting() -> Result<(), ExecError> {
    let total: u64 = Person::count().await?;
    let matching = Person::query().where_(|p| p.name().equals("Semmy")).count().await?;
    let per_person: Vec<Row<u64>> = Person::select(|p| p.knows().size()).await?;
    let is_there: bool = Person::exists("https://my.app/node1").await?;
    Ok(())
}

async fn grouping_and_aggregates() -> Result<(), ExecError> {
    let per_hobby = Person::select(|p| fields! { hobby: p.hobby(), n: expr::count() })
        .where_(|p| p.name().is_defined())
        .group_by(["hobby"])
        .await?;

    let latest = Person::select(|p| fields! { friend: p.best_friend(), last: p.birth_date().max() })
        .group_by(["friend"])
        .having("last", |last| last.gt(Date::new(2000, 1, 1).expect("a day")))
        .order_by_desc(["last"])
        .limit(10)
        .await?;
    Ok(())
}

async fn node_types_types() -> Result<(), ExecError> {
    let things = Person::select(|p| (p.name(), p.types())).await?;
    let per_type =
        Person::select(|p| fields! { kind: p.types(), n: expr::count() }).group_by(["kind"]).await?;
    let of_class = Person::query().where_(|p| p.types().equals(ex::Employee)).exists().await?;
    Ok(())
}

async fn triples_reads_no_shape() -> Result<(), ExecError> {
    let dataset = Echo;
    let draft = DraftGraph::read_content("https://my.app/draft").limit(1001).await?;
    let staged =
        Triples::for_node("https://my.app/node1").from("https://my.app/import").exec_on(&dataset).await?;
    let refs = Triples::to_node("https://my.app/node1").exec_on(&dataset).await?;
    let used =
        Triples::to_any_of([ex::Employee, ex::Dog]).with_predicate(rdf::type_).from("https://my.app/data");
    let used = used.exec_on(&dataset).await?;
    Ok(())
}

async fn custom_result_formats() -> Result<(), ExecError> {
    let custom = Person::select(|p| {
        fields! { name_is_moa: p.name().equals("Moa"), num_friends: p.knows().size() }
    })
    .await?;
    Ok(())
}

async fn computed_expressions() -> Result<(), ExecError> {
    let with_len = Person::select(|p| fields! { name: p.name(), name_len: p.name().strlen() }).await?;
    let with_age = Person::select(|p| {
        fields! {
            name: p.name(),
            age_in_months: p.age().times(12),
            age_plus_ten: (p.age() + 10) * 2,
        }
    })
    .await?;
    let upper = Person::select(|p| {
        fields! { shout: p.name().ucase(), greeting: p.name().concat(" says hello") }
    })
    .await?;
    let birth_year = Person::select(|p| fields! { year: p.birth_date().year() }).await?;
    Ok(())
}

async fn expression_based_where_filters() -> Result<(), ExecError> {
    let long_names = Person::select(|p| p.name()).where_(|p| p.name().strlen().gt(5)).await?;
    let young = Person::select(|p| p.name()).where_(|p| p.age().plus(10).lt(100)).await?;
    let both = Person::select(|p| p.name()).where_(|p| p.name().strlen().gt(3) & p.age().gt(18)).await?;
    let nested = Person::select(|p| p.name()).where_(|p| p.best_friend().name().strlen().gt(3)).await?;
    Person::update(|p| p.status().set("archived")).where_(|p| p.age().plus(10).gt(65)).await?;
    Ok(())
}

async fn the_module_expr() -> Result<(), ExecError> {
    Person::update(|p| p.last_seen().set(expr::now())).for_("https://my.app/node1").await?;
    let labeled = Person::select(|p| {
        fields! { label: expr::if_then(p.age().gt(18), "adult", "minor") }
    })
    .await?;
    let display = Person::select(|p| {
        fields! { display: expr::first_defined((p.hobby(), p.name(), "Unknown")) }
    })
    .await?;
    Ok(())
}

async fn query_as_type_casting_to_a_sub_shape() -> Result<(), ExecError> {
    let guards = Person::select(|p| p.pets().as_::<Dog>().guard_dog_level()).await?;
    Ok(())
}

async fn minus_exclusion() -> Result<(), ExecError> {
    let non_employees = Person::select(|p| p.name()).minus_shape::<Employee>().await?;
    let no_hobby = Person::select(|p| p.name()).minus(|p| p.hobby()).await?;
    let sparse = Person::select(|p| p.name()).minus(|p| (p.hobby(), p.nick_names())).await?;
    let unnamed = Person::select(|p| p.name()).minus(|p| p.best_friend().name()).await?;
    let no_chess = Person::select(|p| p.name()).minus(|p| p.hobby().equals("Chess")).await?;
    let named = Person::select(|p| p.name()).minus(|p| p.is_blank()).await?;
    Ok(())
}

async fn sorting_limiting_one() -> Result<(), ExecError> {
    let sorted = Person::select(|p| p.name()).order_by(|p| p.name()).await?;
    let oldest = Person::select(|p| p.name()).order_by_desc(|p| (p.age(), p.name())).await?;
    let limited = Person::select(|p| p.name()).limit(1).await?;
    let single: Option<Row<String>> = Person::select(|p| p.name()).one().await?;
    let page3 =
        Person::select(|p| (p.name(), p.nick_names())).order_by(|p| p.name()).limit(20).offset(40).await?;
    Ok(())
}

async fn query_context() -> Result<(), ExecError> {
    let user = Person::context("user").with_value("https://my.app/user1");
    let ctx = Person::select(|p| p.name()).where_(|p| p.best_friend().equals(&user)).await?;
    Ok(())
}

async fn preload() -> Result<(), ExecError> {
    let card = Person::fields(|p| (p.name(), p.hobby()));
    let preloaded = Person::select(|p| (p.hobby(), p.best_friend().preload_for(&card))).await?;
    Ok(())
}

async fn create() -> Result<(), ExecError> {
    let created = Person::create(|p| {
        (
            p.name().set("Alice"),
            p.best_friend().set(Person::node(|f| f.name().set("Kim"))),
            p.knows().set([iri("https://my.app/node1")]),
            p.steps().set(["wake", "work", "sleep"]),
        )
    })
    .await?;
    println!("{}", created.id);
    Ok(())
}

async fn typed_answers_of_writes() -> Result<(), ExecError> {
    let born = Date::new(2001, 2, 3).expect("a day");
    let moa = Person::create(|p| (p.name().set("Moa"), p.birth_date().set(born))).await?;
    let (name, birth_date): (String, Option<Date>) = moa.read(|p| (p.name(), p.birth_date()))?;
    assert_eq!((name.as_str(), birth_date), ("Moa", Some(born)));
    let email = None::<&str>;
    let left_alone = Person::create(|p| (p.name().set("Moa"), email.map(|email| p.hobby().set(email))));
    assert!(!left_alone.to_json().expect("a query").contains("hobby"));
    Ok(())
}

async fn update() -> Result<(), ExecError> {
    let updated = Person::update(|p| p.name().set("Alicia")).for_("https://my.app/node1").await?;

    Person::update(|p| (p.name().set("Bob"), p.age().set(p.age() + 1))).for_("https://my.app/node1").await?;
    Person::update(|p| p.hobby().set(p.best_friend().name().ucase())).for_("https://my.app/node1").await?;
    Person::update(|p| p.hobby().unset()).for_("https://my.app/node1").await?;

    Person::update(|p| p.status().set("archived")).where_(|p| p.status().equals("inactive")).await?;
    Person::update(|p| p.is_real_person().set(true)).for_all().await?;

    Person::update(|p| p.knows().set([iri("https://my.app/person2")])).for_("https://my.app/person1").await?;
    Person::update(|p| {
        (p.knows().add(iri("https://my.app/person2")), p.knows().remove("https://my.app/person3"))
    })
    .for_("https://my.app/person1")
    .await?;

    Person::upsert(|p| p.name().set("Moa")).for_("https://my.app/moa").await?;
    Ok(())
}

async fn delete() -> Result<(), ExecError> {
    let dataset = Echo;
    let gone = Person::delete("https://my.app/node1").await?;
    println!("{} deleted", gone.count);
    Person::delete(["https://my.app/node1", "https://my.app/node2"]).await?;
    Person::delete_all().await?;
    Person::delete_where(|p| p.status().equals("inactive")).await?;

    // Nodes of any type, in a dataset that supports it.
    Resource::delete(["https://my.app/node1"]).exec_on(&dataset).await?;
    Ok(())
}

async fn storage_as_a_value(token: &str) -> Outcome {
    let storage = Storage::default();
    storage.set_default_dataset(RemoteDataset::new("https://data.example.org").with_token(token));
    let names = Person::select(|p| p.name()).exec_on(&storage).await?;

    Ok(())
}

async fn refusals() -> Outcome {
    match Person::create(|p| p.name().set("Moa")).await {
        Ok(moa) => println!("{}", moa.id),
        Err(error) if error.outcome_unknown() => println!("stored or not: read before you send it again"),
        Err(error) => match error.dataset_error::<RemoteDatasetError>() {
            Some(remote) if remote.is_unauthorized() => println!("the token does not do"),
            _ => return Err(error.into()),
        },
    }

    Ok(())
}

async fn transactions() -> Outcome {
    let tx = LinkedStorage::begin();
    Person::delete("https://my.app/node1").exec_on(&tx).await?;
    Person::create(|p| p.name().set("Moa")).exec_on(&tx).await?;
    tx.commit().await?;

    // Commits when the function gives Ok, and takes all back when it gives an error.
    LinkedStorage::transaction(|tx| async move {
        Person::delete("https://my.app/node1").exec_on(&tx).await?;
        Person::create(|p| p.name().set("Moa")).exec_on(&tx).await?;
        Ok::<_, ExecError>(())
    })
    .await?;

    Ok(())
}

async fn fields_by_name() -> Outcome {
    let base = FieldSet::labels::<Person>(["name"]);
    let detail = base.add(["hobby", "birthDate"]).remove(["birthDate"]);
    let people = Person::query().select_fields(&FieldSet::merge([&base, &detail])).await?;

    Ok(())
}

#[test]
fn a_shape_by_its_iri() {
    // It is refused while no shape has this IRI, and builds all the same.
    let query = Select::from_shape("https://linked.cm/shape/people/Person")
        .select_fields(["name", "knows.name"])
        .where_(|p| p.value("name").equals("Semmy"))
        .limit(10);

    assert!(query.to_json().expect_err("not registered").to_string().contains("people/Person"));
}

#[test]
fn a_catalog() -> Outcome {
    let shapes = r#"[{
        "id": "https://example.org/shape/Person", "label": "Person",
        "propertyShapes": [{
            "id": "https://example.org/shape/Person/name", "label": "name",
            "path": {"id": "https://schema.org/name"}, "maxCount": 1,
            "datatype": {"id": "http://www.w3.org/2001/XMLSchema#string"}
        }]
    }]"#;
    let branch = ShapeCatalog::from_json("project-1#main", shapes)?;
    let query = Select::from_shape(branch.shape("https://example.org/shape/Person")?).select_fields(["name"]);

    assert!(query.to_json()?.contains(r#""fields":["name"]"#));
    Ok(())
}

/// Literals with a datatype of their own, and an extension that computes with them.
mod spans {
    use std::{fmt, str::FromStr, sync::LazyLock};

    use linked_core::expr::{arg, kind::*, Expr, OneValue, Operand};
    use linked_core::{ontology, prelude::*, Extension, Literal, TypedLiteral};

    ontology! {
        mod ex = "https://example.org/ont/" { during, code, ProductCode, Span, overlaps }
    }

    pub static SPAN: LazyLock<Extension> = LazyLock::new(|| {
        Extension::define("span")
            .function("overlaps", ex::overlaps)
            .datatype::<Span>()
            .register()
            .expect("a sound extension")
    });

    /// From one day of the year to another, `1..5`.
    #[derive(Clone, Debug, PartialEq, Literal)]
    #[literal(datatype = ex::Span)]
    pub struct Span(i64, i64);

    impl fmt::Display for Span {
        fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(f, "{}..{}", self.0, self.1)
        }
    }

    impl FromStr for Span {
        type Err = Box<dyn std::error::Error>;

        fn from_str(text: &str) -> Result<Self, Self::Err> {
            let (from, to) = text.split_once("..").ok_or("no span")?;
            Ok(Span(from.parse()?, to.parse()?))
        }
    }

    pub trait SpanMethods: OneValue<Span> {
        fn overlaps(self, other: impl Operand<Span>) -> Expr<Bool> {
            SPAN.call("overlaps", [arg(self), arg(other)])
        }
    }
    impl<T: OneValue<Span>> SpanMethods for T {}

    #[derive(Shape)]
    struct Booking {
        #[property(path = ex::code, datatype = ex::ProductCode)]
        code: Option<TypedLiteral>,
        #[property(path = ex::during)]
        during: Span,
    }

    #[tokio::test]
    async fn they_are_written_and_read() -> super::Outcome {
        linked_core::registry::register::<Booking>()?;
        let storage = linked_core::Storage::default();
        storage.set_default_dataset(super::Echo);

        let coded = Booking::query().where_(|b| b.code().equals(TypedLiteral::new("A-1", ex::ProductCode)));

        let january = Booking::select(|b| b.during()).where_(|b| b.during().overlaps(Span(1, 31)));
        let clashes = Booking::query().where_(|b| {
            Booking::match_(|other| !other.equals(&b) & other.during().overlaps(b.during())).some_exist()
        });

        coded.exec_on(&storage).await?;
        january.exec_on(&storage).await?;
        clashes.exec_on(&storage).await?;
        Ok(())
    }
}

mod survey {
    use super::ex;
    use linked_core::prelude::*;

    #[derive(Shape)]
    struct Survey {
        #[property(path = ex::size, label = "size")]
        amount: Option<i32>,
        #[property(path = ex::some, hides_method)]
        some: Vec<Survey>,
    }

    #[test]
    fn names_that_nodes_have() -> Result<(), linked_core::Error> {
        let query = Survey::select(|s| (s.amount(), s.some().this().size()));
        query.to_json().map(drop)
    }
}

mod logged {
    use linked_core::{Answer, Dataset, QueryFeature, Request};

    struct Logged<D>(D);

    impl<D: Dataset> Dataset for Logged<D> {
        fn supports(&self) -> &[QueryFeature] {
            self.0.supports()
        }
        fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            println!("{}", query.json());
            self.0.read_query(query)
        }
        fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.create_query(query)
        }
        fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.update_query(query)
        }
        fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.delete_query(query)
        }
    }
}

fn shapes_in_a_store() -> Outcome {
    let turtle = shapes_as_text()?;
    assert!(turtle.contains("ex:hobby"));
    let post = |json: &str| json!([]);
    let mut plan = registry::current().sync_shapes().plan()?;
    while let Some(read) = plan.request() {
        let answer = post(read.json());
        plan.answer(answer)?;
    }
    for task in plan.into_tasks() {
        for write in task.requests()? {
            post(write.json());
        }
    }

    Ok(())
}

fn shapes_as_text() -> Outcome<String> {
    use linked_core::{registry, ShapeData, Turtle};

    let turtle = Turtle::new().prefix("ex", ex::NAMESPACE).shapes([Person::shape()])?;
    let package = Turtle::new().package(&registry::current(), "@example/people")?;
    let hash = ShapeData::from(Person::shape()).hash()?;
    assert!(package.is_none() && hash.len() == 64);
    Ok(turtle)
}

#[cfg(feature = "ontology-sync")]
async fn ontologies_in_a_store() -> Outcome {
    let done = linked_core::sync_ontologies().run_routed().await?;
    for (store, ontologies) in &done.stores {
        println!("{store} got the ontologies of {}", ontologies.written.join(", "));
    }
    for (store, error) in &done.failed {
        eprintln!("{store}: {error}");
    }

    Ok(())
}

async fn sync() -> Outcome {
    for task in registry::current().sync_shapes().tasks().await? {
        println!("{}", task.shape());
        task.run().await?;
    }

    Ok(())
}

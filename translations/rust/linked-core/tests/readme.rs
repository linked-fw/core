//! The examples of README.md, whole. The test below fails when the two differ.
#![allow(dead_code, unused_must_use, unused_variables)]

const EXAMPLES: &str = include_str!("readme.rs");

#[test]
fn the_examples_of_the_readme_are_these() {
    let words = |text: &str| text.split_whitespace().collect::<Vec<_>>().join(" ");
    let examples = words(EXAMPLES);
    let readme = include_str!("../../README.md");
    let blocks: Vec<_> =
        readme.split("```rust\n").skip(1).filter_map(|rest| rest.split("```").next()).collect();
    assert!(!blocks.is_empty());
    for block in blocks {
        for part in block.split("\n\n") {
            assert!(examples.contains(&words(part)), "not in tests/readme.rs:\n{part}");
        }
    }
}

#[test]
fn first() {
    use linked_core::prelude::*;

    #[derive(Shape)]
    #[shape(target_class = "https://example.org/Person")]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
        #[property(path = "https://example.org/hobby")]
        hobby: Option<String>,
        #[property(path = "https://example.org/bestFriend")]
        best_friend: Option<Box<Person>>,
        #[property(path = "https://example.org/friends")]
        friends: Vec<Person>,
    }

    fn main() -> Result<(), linked_core::Error> {
        let query = Person::select(|p| (p.name(), p.friends().name()))
            .where_(|p| p.name().equals("Semmy") & p.friends().some(|f| f.hobby().equals("Chess")))
            .order_by(|p| p.name())
            .limit(20);

        println!("{}", query.to_json()?);
        Ok(())
    }
    main().expect("a valid query");
}

#[test]
fn shapes() {
    use linked_core::prelude::*;
    #[derive(Shape)]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
    }
    #[derive(Shape)]
    #[shape(extends = Person, target_class = "https://example.org/Employee")]
    struct Employee {
        #[property(path = "https://example.org/salary")]
        salary: Option<i32>,
    }

    let query = Employee::select(|e| (e.name(), e.salary()));
}

#[test]
fn a_method_that_is_hidden() {
    use linked_core::prelude::*;
    #[derive(Shape)]
    struct Survey {
        #[property(path = "https://example.org/size", label = "size")]
        amount: Option<i32>,
        #[property(path = "https://example.org/some", hides_method)]
        some: Vec<Survey>,
    }

    let query = Survey::select(|s| (s.amount(), s.some().this().size()));
    assert!(query.to_json().is_ok());
}

#[test]
fn reading() {
    use linked_core::prelude::*;
    #[derive(Shape)]
    struct Pet {}
    #[derive(Shape)]
    #[shape(extends = Pet)]
    struct Dog {
        #[property(path = "https://example.org/level")]
        guard_level: Option<i32>,
    }
    #[derive(Shape)]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
        #[property(path = "https://example.org/hobby")]
        hobby: Option<String>,
        #[property(path = "https://example.org/friends")]
        friends: Vec<Person>,
        #[property(path = "https://example.org/pets")]
        pets: Vec<Pet>,
    }
    // Named results, a sub-select with its own order and page, a count, a cast, a computed value.
    Person::select(|p| {
        fields! {
            who: p.name(),
            friends: p.friends().select(|f| (f.name(), f.hobby())).order_by(|f| f.name()).limit(3),
            popularity: p.friends().size(),
            guards: p.pets().as_::<Dog>().guard_level(),
            shout: p.name().ucase(),
        }
    });

    // Only some of the friends.
    Person::select(|p| p.friends().where_(|f| f.hobby().equals("Chess")).name());

    // Conditions: `&`, `|`, `!`, comparisons, `is_in`, `any`, `all`, `none`.
    Person::query().where_(|p| !p.hobby().one_of(["Chess", "Go"]) | p.friends().size().gt(10));

    // One node, some nodes, everything but.
    Person::select_all().for_("https://example.org/moa");
    Person::select_all().for_all(["https://example.org/moa", "https://example.org/kim"]);
    Person::query().minus(|p| p.friends());

    // How many, and whether there are any.
    Person::query().where_(|p| p.hobby().is_defined()).count();
    Person::exists("https://example.org/moa");

    // Groups.
    Person::select(|p| fields! { hobby: p.hobby(), n: linked_core::expr::count() })
        .group_by(["hobby"])
        .having("n", |n| n.gt(1))
        .order_by_desc(["n"]);

    let name = Some("Moa");
    let mut query = Person::query().where_(|p| p.hobby().is_defined());
    if let Some(name) = name {
        query = query.where_(|p| p.name().contains(name));
    }
    assert!(query.to_json().unwrap().contains("CONTAINS"));
}

#[test]
fn writing() {
    use linked_core::prelude::*;
    #[derive(Shape)]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
        #[property(path = "https://example.org/hobby")]
        hobby: Option<String>,
        #[property(path = "https://example.org/visits")]
        visits: Option<i32>,
        #[property(path = "https://example.org/bestFriend")]
        best_friend: Option<Box<Person>>,
        #[property(path = "https://example.org/friends")]
        friends: Vec<Person>,
    }
    Person::create(|p| {
        (
            p.name().set("Moa"),
            p.best_friend().set(Person::node(|f| f.name().set("Kim"))),
            p.friends().set([iri("https://example.org/semmy")]),
        )
    });

    Person::update(|p| {
        (
            p.hobby().unset(),
            p.visits().set(p.visits() + 1),
            p.friends().add(iri("https://example.org/jinx")),
            p.friends().remove(iri("https://example.org/semmy")),
        )
    })
    .for_("https://example.org/moa");

    Person::upsert(|p| p.name().set("Moa")).for_("https://example.org/moa");
    Person::delete_where(|p| p.visits().lt(1));
}

#[test]
fn sending() {
    use linked_core::{prelude::*, Dataset, Request};
    #[derive(Shape)]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
    }

    struct Endpoint;

    impl Dataset for Endpoint {
        type Error = std::io::Error;

        async fn send(&self, request: Request) -> Result<String, Self::Error> {
            // Post `request.json` with a client of your choice.
            Ok("[]".to_owned())
        }
    }

    async fn names(store: &Endpoint) -> Result<String, Box<dyn std::error::Error>> {
        Ok(Person::select(|p| p.name()).send(store).await?)
    }
}

mod in_a_store {
    use linked_core::{prelude::*, Dataset, SendError};

    #[derive(Shape)]
    #[shape(package = "@example/people")]
    struct Person {
        #[property(path = "https://example.org/name")]
        name: String,
    }

    #[test]
    fn run_time() -> Result<(), linked_core::Error> {
        use linked_core::{registry, Select};

        registry::register::<Person>()?;
        let query = Select::from_shape("https://linked.cm/shape/people/Person")
            .select_fields(["name"])
            .where_(|p| p.value("name").equals("Moa"));
        query.to_json().map(drop)
    }

    #[test]
    fn as_text() -> Result<(), linked_core::Error> {
        use linked_core::{registry, ShapeData, Turtle};

        let turtle = Turtle::new().prefix("ex", "https://example.org/").shapes([Person::shape()])?;
        let package = Turtle::new().package(&registry::current(), "@example/people")?;
        let hash = ShapeData::from(Person::shape()).hash()?;
        assert!(turtle.contains("ex:name"));
        assert_eq!(hash.len(), 64);
        Ok(())
    }

    async fn sync<D: Dataset>(store: D) -> Result<(), SendError<D::Error>> {
        use linked_core::registry;
        for task in registry::current().sync_shapes().tasks(&store).await? {
            println!("{}", task.shape());
            task.run(&store).await?;
        }
        Ok(())
    }

    #[test]
    fn what_a_sync_covers() {
        use linked_core::registry;
        for shape in registry::shapes().iter().filter(|shape| !shape.is_built_in()) {
            println!("{}", shape.id());
        }
    }

    #[test]
    fn step_by_step() -> Result<(), linked_core::Error> {
        use linked_core::registry;
        registry::register::<Person>()?;
        let post = |json: &str| "[]".to_owned();
        let mut plan = registry::current().sync_shapes().plan()?;
        while let Some(read) = plan.request() {
            let answer = post(&read.json);
            plan.answer(&answer)?;
        }
        for task in plan.into_tasks() {
            for write in task.requests()? {
                post(&write.json);
            }
        }
        Ok(())
    }
}

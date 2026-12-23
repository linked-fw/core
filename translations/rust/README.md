# linked-core for Rust

Declare the shapes of your data as structs, and write queries that the compiler checks. Every query becomes DSL-JSON, the wire format that [`@_linked/core`](https://www.npmjs.com/package/@_linked/core) and its siblings in other languages share.

```rust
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
        .filter(|p| p.name().eq("Semmy") & p.friends().any(|f| f.hobby().eq("Chess")))
        .order_by(|p| p.name())
        .limit(20);

    println!("{}", query.to_json()?);
    Ok(())
}
```

```toml
[dependencies]
linked-core = { path = "translations/rust/linked-core" }
```

One crate is all you add; it brings the derive. Rust 1.88 or later. The features `chrono` and `time` convert the dates of those crates.

This library builds queries. It does not send them and does not turn answers into values; see [Sending](#sending).

## Shapes

A shape is a declaration: the struct is never filled. The type of a field says what the property holds and how often.

| Field | Property |
| --- | --- |
| `T` | exactly one value |
| `Option<T>` | at most one |
| `Vec<T>` | any number, without an order |
| `List<T>` | one ordered `rdf:List`, read and written as a whole |

`T` is `String`, a number, `bool`, `DateTime`, `Date`, another shape (in a `Box` when it contains itself), `Resource` for any node, or `Anything` for nodes and literals. Options in `#[property(…)]` add to that or overrule it: `datatype`, `min_count`, `pattern`, `one_of`, `contains`, `label` and [more](FEATURES.md). A field `best_friend` has the label `bestFriend` on the wire.

`path` takes an IRI, a prefixed name or a path in SPARQL notation, checked while compiling, or an expression for constants of your own.

`extends` inherits the properties of another shape, and their methods:

```rust
#[derive(Shape)]
#[shape(extends = Person, target_class = "https://example.org/Employee")]
struct Employee {
    #[property(path = "https://example.org/salary")]
    salary: Option<i32>,
}

let query = Employee::select(|e| (e.name(), e.salary()));
```

## Reading

```rust
// Named results, a sub-select with its own order and page, a count, a cast, a computed value.
Person::select(|p| {
    fields! {
        who: p.name(),
        friends: p.friends().select(|f| (f.name(), f.hobby())).order_by(|f| f.name()).limit(3),
        popularity: p.friends().count(),
        guards: p.pets().cast::<Dog>().guard_level(),
        shout: p.name().to_uppercase(),
    }
});

// Only some of the friends.
Person::select(|p| p.friends().filter(|f| f.hobby().eq("Chess")).name());

// Conditions: `&`, `|`, `!`, comparisons, `is_in`, `any`, `all`, `none`.
Person::query().filter(|p| !p.hobby().is_in(["Chess", "Go"]) | p.friends().count().gt(10));

// One node, some nodes, everything but.
Person::get("https://example.org/moa");
Person::select_all().for_nodes(["https://example.org/moa", "https://example.org/kim"]);
Person::query().minus(|p| p.friends());

// How many, and whether there are any.
Person::query().filter(|p| p.hobby().is_defined()).count();
Person::exists("https://example.org/moa");

// Groups.
Person::select(|p| fields! { hobby: p.hobby(), n: linked_core::expr::count() })
    .group_by(["hobby"])
    .having("n", |n| n.gt(1))
    .order_by_desc(["n"]);
```

Selects are values: clone them, pass them on, add to them. A second `filter` or `order_by` replaces the first.

A path inside `any`, `all`, `none` or an inner `filter` starts at the inner node. The wire has no way to point back to the outer one: in `p.friends().any(|f| f.name().eq(p.name()))` the store reads both names off the friend.

`Triples` reads statements without a shape, `FieldSet` keeps selections to reuse, and `preload` takes over what a component needs. A `Context` such as `Person::context("user")` stands for a node that is known where the query runs.

## Writing

```rust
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
.for_node("https://example.org/moa");

Person::upsert(|p| p.name().set("Moa")).for_node("https://example.org/moa");
Person::delete_where(|p| p.visits().lt(1));
```

An id in a target may use a prefix registered with `register_prefix`. An id inside the data is written as given.

Named graphs with their content are shapes too: `DraftGraph::create("urn:draft").with_content(Content::turtle("…"))`.

## When something is wrong

The compiler refuses values of the wrong kind, properties a shape does not have and declarations that contradict themselves. What it cannot see, such as a text that is too long for its property or an unknown prefix, is an error of `to_json()`, which names everything that is wrong. Building a query never fails and never panics.

## Shapes known only at run time

```rust
use linked_core::{prelude::*, registry, Select};

registry::register::<Person>();
Select::from_iri("https://linked.cm/shape/people/Person")
    .select_fields(["name"])
    .filter(|p| p.value("name").eq("Moa"));
```

Rust runs nothing when a crate is imported, so the program registers its shapes, once, at its start. Registering a shape registers the shapes it extends and points to. Queries on types need it in one case only: a relation declared with `class` finds the shape of that class among the registered ones.

## Sending

Implement `Dataset` over whatever your store speaks, and `send` queries to it:

```rust
use linked_core::{prelude::*, Dataset, Request};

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
```

## The contract

`WIRE_VERSION` is the version of the format that this library writes. `contract.lock.json` pins the contract in `../contract` it is tested against: a test fails when the contract changes, and the suite fails when a case has no query here or another JSON. To move to a new contract, change the digest and add the missing cases. [FEATURES.md](FEATURES.md) lists the features.

```sh
cargo test --all-features
cargo clippy --all-targets --all-features -- -D warnings
```

`LINKED_CONTRACT_DIR` points the tests to a contract elsewhere.

## License

MIT

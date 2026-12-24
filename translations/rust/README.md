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
        .where_(|p| p.name().equals("Semmy") & p.friends().some(|f| f.hobby().equals("Chess")))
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

This library builds queries and [keeps the shapes of a store up to date](#shapes-in-a-store). It does not bring an HTTP client and does not turn answers into values; see [Sending](#sending).

## Shapes

A shape is a declaration: the struct is never filled. The type of a field says what the property holds and how often.

| Field | Property |
| --- | --- |
| `T` | exactly one value |
| `Option<T>` | at most one |
| `Vec<T>` | any number, without an order |
| `List<T>` | one ordered `rdf:List`, read and written as a whole |

`T` is `String`, a number, `bool`, `DateTime`, `Date`, another shape (in a `Box` when it contains itself), `Resource` for any node, or `Anything` for nodes and literals. Options in `#[property(…)]` add to that or overrule it: `datatype`, `min_count`, `pattern`, `one_of`, `contains`, `label` and [more](FEATURES.md). A field `best_friend` has the label `bestFriend` on the wire.

A field cannot have the name of a method that every node has, such as `size`, `select` or `some`: the compiler says so. Rename the field and keep the label, or say `hides_method` and reach the method through `this()`:

```rust
#[derive(Shape)]
struct Survey {
    #[property(path = "https://example.org/size", label = "size")]
    amount: Option<i32>,
    #[property(path = "https://example.org/some", hides_method)]
    some: Vec<Survey>,
}

let query = Survey::select(|s| (s.amount(), s.some().this().size()));
```

`path` takes an IRI or a path in SPARQL notation, checked while compiling, or an expression for constants of your own; the functions of `linked_core::path`, such as `seq` and `inv`, put paths together. Write IRIs in full: a prefixed name is stored as it is written, so a shape that is [synced](#shapes-in-a-store) with `path = "ex:name"` matches no data.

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

A shape can declare an inherited property again, to say more about it. The new declaration stands alone: repeat the pattern, lengths, ranges and `one_of` that should still hold.

A `pattern` means what it means in JavaScript, because that is what the other libraries check, and it is written without delimiters. Two limits, as the values it meets come from your users:

- A repeat of a part that can be empty, inside another repeat, such as `(?:(?:a|)*)*b`, is refused: the engine could run without end and take all memory. Write `a*b`.
- Matching backtracks, as in JavaScript: a pattern such as `(a+)+$` takes time that doubles with each character of a value that does not fit. Write it without the nested repeat, `a+$`, or give the property a short `max_length`, which is checked first.

## Reading

```rust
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
```

Selects are values: clone them, pass them on, add to them. Each `where_` adds a condition, and the nodes meet them all, on updates and deletes as well. (In TypeScript core a second `.where` replaces the first.) A second `order_by` replaces the first.

```rust
let mut query = Person::query().where_(|p| p.hobby().is_defined());
if let Some(name) = name {
    query = query.where_(|p| p.name().contains(name));
}
```

An empty list in `for_nodes` reads every node, as in the other libraries: check a list that can be empty before you ask.

A boolean property is compared like any other: `p.active().equals(true)`. A count stands in front of a property in a comparison or a sum, `p.friends().size().gt(p.visits())`; behind one it is refused, because the wire would lose that it is a count.

`in_transaction("…")` is the last step of a query.

**A path inside `some`, `every`, `none` or an inner `where_` starts at the inner node.** The wire has no way to point back to the outer one: in `p.friends().some(|f| f.name().equals(p.name()))` the store reads both names off the friend, so this does not find people who have a friend with their own name. A select writes it, as core does. In the condition of an update or a delete it is refused, because other nodes would be changed or deleted: put what does not depend on the friend outside, `p.friends().some(…) & p.name().equals("Moa")`, or select the nodes, compare them in the program, and name the ones to change.

`Triples` reads statements without a shape, `FieldSet` keeps selections to reuse, and `preload` takes over what a component needs.

A `Context` stands for a node that is known where the query runs: `Person::context("user")` is written as that name. `.with_value("https://example.org/moa")` gives a copy that carries the node. There is no global store of contexts, so two requests cannot see the values of each other, and a query keeps the value it was given. Compare with the context itself where you can. A property of its own, `user.name()`, needs a context with a value, and the receiver looks it up on the shape that the query is about, not on that of the context: in `Author::query().where_(|a| a.name().equals(user.name()))`, where the user is a `Person`, it may refuse the query or read another property. Of a longer path, such as `user.best_friend().name()`, the wire keeps the last step only, and the receiver reads `name` off the user.

A property of the type `Anything` can hold a node or a literal: compare it as a node, or through `literal()`, as in `n.source().literal().equals("a book")`.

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
.for_("https://example.org/moa");

Person::upsert(|p| p.name().set("Moa")).for_("https://example.org/moa");
Person::delete_where(|p| p.visits().lt(1));
```

An update, an upsert or a delete has one target: a node, all of them, or a condition. A second one is refused, also a second `for_node`, so that none is lost without a word; in TypeScript core the later one counts. Only conditions add up.

An id given as a string is a whole IRI. `prefixed("ex:moa")` makes the full IRI, with a prefix that you gave to `register_prefix`; the string `"ex:moa"` alone is refused then, and so is `"moa"`. `iri("…")` is written as it is given, for a store with other ids.

Named graphs with their content are shapes too: `DraftGraph::create("urn:draft").with_content(Content::turtle("…"))`.

## When something is wrong

The compiler refuses values of the wrong kind, properties a shape does not have and declarations that contradict themselves. What it cannot see, such as a text that is too long for its property, a filter that the format would lose or a condition that nests deeper than `MAX_DEPTH`, is an error of `to_json()`, which names everything that is wrong. Building a query never fails and never panics.

## Shapes known only at run time

```rust
use linked_core::{registry, Select};

registry::register::<Person>()?;
let query = Select::from_iri("https://linked.cm/shape/people/Person")
    .select_fields(["name"])
    .where_(|p| p.value("name").equals("Moa"));
```

Rust runs nothing when a crate is imported, so the program registers its shapes, once, at its start. Registering a shape registers the shapes it extends and points to, and a tuple registers several: `registry::register::<(Person, Invoice)>()?`. Two different shapes with one IRI are an error that names both types.

Queries on types need it in one case only: a condition on a relation that is declared with `class` instead of a shape. What is written depends on the shape of that class, so the condition is refused while no such shape is registered; a cast to the shape is no registration. If the class has none, say so with `registry::class_without_shape("https://example.org/Topic")`.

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

## Shapes in a store

`registry::shapes()` lists what is registered; `registry::current()` is a `Registry` that finds shapes by IRI, class, package and inheritance. A shape can be written as SHACL in Turtle, and has a hash that changes with what it declares. The text and the hash are the same in every library of this family. `Turtle::package` gives `None` for a package that has no registered shape.

```rust
use linked_core::{registry, ShapeData, Turtle};

let turtle = Turtle::new().prefix("ex", "https://example.org/").shapes([Person::shape()])?;
let package = Turtle::new().package(&registry::current(), "@example/people")?;
let hash = ShapeData::from(Person::shape()).hash()?;
```

A sync writes the registered shapes to a store as data. It reads the stored hashes first and gives a task for each shape that changed:

```rust
for task in registry::current().sync_shapes().tasks(&store).await? {
    println!("{}", task.shape());
    task.run(&store).await?;
}
```

`sync_shape(iri)` is for one shape, and `.force()` writes unchanged ones too. Shapes that the store has and the registry has not stay, unless `.orphans(Orphans::OwnedNamespaces)` or `Orphans::All` says otherwise. **Those delete data.** A shape that this program did not register looks like one that is gone: `Orphans::All` is for the only program that writes shapes to the store, with every shape registered, and `Orphans::OwnedNamespaces` still deletes the rest of a package that is registered in part.

To see what a sync covers, list `registry::shapes()`: those are its shapes, with the built-in ones, and every other shape of the store is an orphan. With only the built-in shapes registered, `Orphans::All` is refused, and `OwnedNamespaces` deletes nothing.

```rust
for shape in registry::shapes().iter().filter(|shape| !shape.is_built_in()) {
    println!("{}", shape.id());
}
```

Without `async`, `plan()` gives the queries to send, and takes the answers:

```rust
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

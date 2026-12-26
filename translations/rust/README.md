# linked-core for Rust

Name your words in an ontology, declare what your data looks like as structs, and write queries that the compiler checks. A query goes to the data server that holds its shape and comes back as typed rows. On the way it is DSL-JSON, the format that [`@_linked/core`](https://www.npmjs.com/package/@_linked/core) and its siblings in other languages share.

```rust
ontology! {
    /// Our own words for bills.
    #[ontology(suggested_prefix = "bill", data = ["../data/billing.ttl"])]
    pub mod billing = "https://example.org/ont/billing/" {
        /// A bill for one customer.
        Invoice,
        InvoiceLine,
        Status, Draft, Sent, Paid,
        number, issuedOn, customer, status, line,
        description, amount,
    }
}
```

```rust
#[derive(Shape)]
#[shape(target_class = schema::Person)]
pub struct Person {
    #[property(path = schema::name, min_length = 1, max_length = 80)]
    name: String,
    #[property(path = schema::email, pattern = r"^[^@\s]+@[^@\s]+$")]
    email: Option<String>,
    #[property(path = schema::knows)]
    knows: Vec<Person>,
    #[property(path = schema::nationality, class = schema::Country, node_kind = shacl::IRI)]
    nationality: Option<Resource>,
}

#[derive(Shape)]
#[shape(target_class = billing::Invoice)]
pub struct Invoice {
    #[property(path = billing::number, pattern = r"^\d{4}-\d{3}$")]
    number: String,
    #[property(path = billing::issuedOn)]
    issued_on: Date,
    #[property(path = billing::customer)]
    customer: Person,
    #[property(path = billing::status, in = [billing::Draft, billing::Sent, billing::Paid])]
    status: Resource,
    #[property(path = billing::line, contains, min_count = 1)]
    lines: Vec<InvoiceLine>,
}
```

People live in one data server and invoices in another. A file names the servers, the program says which shapes go where:

```rust
let config = parse_datasets_config(include_str!("../linked.backend.datasets.json"), env)?;
let stores = load_stores(&config)?;
LinkedStorage::set_default_dataset(stores.get("main")?);
LinkedStorage::set_dataset_for_shapes::<(Invoice, InvoiceLine)>(stores.get("billing")?);
```

A query knows the type of its rows:

```rust
let people = Person::select(|p| (p.name(), p.email(), p.knows().name()))
    .where_(|p| p.name().equals("Semmy"))
    .await?;
for person in &people {
    // Each field has the type that the shape gives it.
    let (name, email, friends): &(String, Option<String>, Vec<String>) = &person.fields;
    println!("{name} <{}> knows {}", email.as_deref().unwrap_or("-"), friends.join(" and "));
}
```

This is from [`examples/billing`](examples/billing), an app that runs from a clean checkout and brings two small servers to talk to:

```sh
cd translations/rust && cargo run -p billing-example
```

## Installation

```toml
[dependencies]
linked-core = { path = "translations/rust/linked-core" }
tokio = { version = "1", features = ["macros", "rt-multi-thread"] }
```

Rust 1.88 or later. The package is `linked-core`, and code says `linked_core`. A whole program, with a data server on port 4000 (a server that decides which shapes it takes has to know those of your package: the IRI of a shape holds the name of your crate, unless `linked_core::package!` names [another](#the-package-of-a-crate)):

```rust
use linked_core::{ontology, prelude::*, ExecError, LinkedStorage, RemoteDataset};

ontology! {
    mod schema = "https://schema.org/" { Person, name, email }
}

#[derive(Shape)]
#[shape(target_class = schema::Person)]
struct Person {
    #[property(path = schema::name)]
    name: String,
    #[property(path = schema::email)]
    email: Option<String>,
}

#[tokio::main]
async fn main() -> Result<(), ExecError> {
    let server = RemoteDataset::new("http://localhost:4000").with_token("the token of the server");
    LinkedStorage::set_default_dataset(server);

    let moa = Person::create(|p| (p.name().set("Moa"), p.email().set("moa@example.org"))).await?;
    println!("{} is there", moa.id);

    let people = Person::select(|p| (p.name(), p.email())).where_(|p| p.name().contains("M")).await?;
    for person in &people {
        let (name, email) = &person.fields;
        println!("{name} <{}>", email.as_deref().unwrap_or("-"));
    }
    Ok(())
}
```

`linked_core::prelude` has the derive, the traits behind `Person::select`, `.exec_on` and the methods of paths, and `iri`. Every file with queries starts with `use linked_core::prelude::*;`. What else an example uses comes from `linked_core` itself, such as `LinkedStorage`, `ExecError`, `Date`, `Row`, `expr` and `registry`.

The features:

| Feature | |
| --- | --- |
| `remote` | `RemoteDataset`, the client of a data server. On by default. It brings `reqwest` with `rustls`; with `default-features = false` there is no HTTP in the library. |
| `ontology-sync` | `sync_ontologies()`, which writes [ontologies to stores](#ontologies-in-a-store). It brings `oxttl`, which reads Turtle. |
| `chrono`, `time` | conversions between `DateTime`, `Date` and the types of these crates |

## Names

A name is that of core in snake case: `where_`, `for_` and `as_` have an underscore because Rust keeps the plain word, and `order_by_desc` stands for core's second argument. `and`, `or`, `not`, `plus` and their like can be written `&`, `|`, `!` and `+` as well.

## Ontologies

`ontology!` declares a vocabulary. Every term is a constant, so a typing mistake does not compile. Name the terms through the module, `billing::status`.

`linked_core::ontologies` has `rdf`, `rdfs`, `xsd`, `owl`, `shacl`, `prov`, `sd` and the vocabulary of Linked itself.

`register_ontologies` tells the rest of the program which vocabularies there are. A term whose name is not a Rust name gets the closest one, `type_` or `_3DModel`; `billing::ns("other")` makes a term that is not listed.

### Prefixes: one map per app

**A suggested prefix is not a loaded one.** `suggested_prefix` is a proposal that `suggested_prefixes()` lists. The app decides, once, at its start:

```rust
Prefix::load([("schema", schema::NAMESPACE), ("bill", billing::NAMESPACE)])?;
```

After that `Prefix::to_full("schema:name")` gives the IRI, `Prefix::to_prefixed(&term)` the short form, and `"schema:Moa"` can stand where an id is asked for. An unknown prefix is an error. `iri("schema:Moa")` is not such a place: it takes the text as it is, and no node has that id. Where a relation asks for an `Iri`, write `iri(Prefix::to_full("schema:Moa")?)`; the log warns of the other.

## Shapes

A shape is a declaration: the struct is never filled. The type of a field says what the property holds and how often.

| Field | Property | In a row |
| --- | --- | --- |
| `T` | exactly one value | `T` |
| `Option<T>` | at most one | `Option<T>` |
| `Vec<T>` | any number, without an order | `Vec<T>` |
| `List<T>` | one ordered `rdf:List`, read and written as a whole | `Vec<T>` |

`T` is `String`, a number, `bool`, `DateTime`, `Date`, another shape (in a `Box` when it contains itself), `Resource` for any node, or `Anything` for nodes and literals. The options in `#[property(…)]` are those of core: `path`, `datatype`, `class`, `node_kind`, `min_count`, `pattern`, `in`, `min_length`, `max_inclusive`, `contains` and [more](FEATURES.md). A field `best_friend` has the label `bestFriend` on the wire.

A property with `contains` owns its values: they go when the node goes.

A field cannot have the name of a method that every node has, such as `size`, `select` or `some`: the compiler says so. Rename the field and keep the label, or say `hides_method` and reach the method through `this()`:

```rust
#[derive(Shape)]
struct Survey {
    #[property(path = ex::size, label = "size")]
    amount: Option<i32>,
    #[property(path = ex::some, hides_method)]
    some: Vec<Survey>,
}

let query = Survey::select(|s| (s.amount(), s.some().this().size()));
```

`path` also takes a list of terms that follow each other, `[ex::author, ex::name]`, and the functions of `linked_core::path`, such as `inv` and `seq`. A string is an IRI in full or a path in SPARQL notation. A prefixed name in it, `"schema:knows/schema:name"`, is written in full when the shape goes into a store, into Turtle or into its hash, so load its prefix before a sync. An unknown one is refused then.

`extends` inherits the properties of another shape, and their methods. A property that is declared again stands alone: repeat the pattern, lengths, ranges and `in` that should still hold. With `disallow` it takes no value at all.

`language_in = ["en", "nl"]` and `unique_lang` go into the shape in the store. This library does not check them: a string here has no language.

A `pattern` means what it means in JavaScript, because that is what the other libraries check, and it is written without delimiters. Three limits, as the values it meets come from your users:

- A repeat of a part that can be empty, inside another repeat, such as `(?:(?:a|)*)*b`, is refused: the engine could run without end and take all memory. Write `a*b`.
- A pattern of more than 10,000 bytes, 500 alternatives or 50 groups in each other is refused, as it could end the process.
- Matching backtracks, as in JavaScript: a pattern such as `(a+)+$` takes time that doubles with each character of a value that does not fit. Write it without the nested repeat, `a+$`, or give the property a short `max_length`, which is checked first.

### The package of a crate

The IRIs of shapes, and the graphs that a store keeps shapes and ontologies in, are named after a package: your crate. When other programs know it by another name, say it once, in `main.rs` or `lib.rs`, for all shapes and ontologies of the crate:

```rust
linked_core::package!("acme-shop");
```

`package!(Package::new("acme-shop").base_uri("https://acme.example.org/"))` gives the IRIs a root of their own. A single declaration can still say another with `#[shape(package = "…")]` or `#[ontology(package = "…")]`. Say it on both, or the shapes and the ontology of one package end up in the graphs of two.

### Registering

Rust runs nothing when a crate is imported, so the program registers its shapes, once, at its start. Registering a shape registers the shapes it extends and points to. Two different shapes with one IRI are an error that names both types, and so is a property that allows more than the one it overrides: such a shape is not registered, and never written as Turtle or by a sync.

```rust
registry::register::<(Person, Invoice, InvoiceLine)>()?;
```

Queries on types need it in one case only: a condition on a relation that is declared with `class` instead of a shape. What is written depends on the shape of that class, so the condition is refused while no such shape is registered. If the class has none, say so with `registry::class_without_shape(schema::Country)`.

## Storage

`LinkedStorage` sends a query to the dataset of its shape, or to the default one. A shape that extends another goes where that one goes, unless it has a dataset of its own.

`set_dataset_for_shapes::<(Invoice, InvoiceLine)>(billing)` takes the shapes as type arguments, because a Rust type is not a value.

`LinkedStorage` is one for the whole program. `Storage` is the same as a value: one for each tenant, or for each test, so that tests can run side by side. A query goes to a storage, a dataset or a transaction with `exec_on`:

```rust
let storage = Storage::default();
storage.set_default_dataset(RemoteDataset::new("https://data.example.org").with_token(token));
let names = Person::select(|p| p.name()).exec_on(&storage).await?;
```

### The config file

`parse_datasets_config` reads the file that names the datasets, `linked.backend.datasets.json`, which is the same for every language:

```json
{
  "datasets": {
    "main": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${DATA_URL}", "token": "${DATA_TOKEN:-}"}
    },
    "billing": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${BILLING_URL}", "token": "${BILLING_TOKEN:-}"}
    }
  }
}
```

A store of your own gets its name in code, with `StoreLoader::with_store`: the file cannot choose which code runs.

### A data server

`RemoteDataset` talks to the backend of an app of `@_linked/server`. Queries to it must be sent inside a Tokio runtime, and always the same one: its connections belong to the runtime that opened them. A test with `#[tokio::test]` has a runtime of its own, so give each test a `RemoteDataset` of its own. No message and no debug output holds its tokens. What to know of a real one:

- **A create with an id of your choice, `.with_id(…)`, answers 403.** Let the server choose, and read the id from the row.
- **The answer of a write is an echo.** An update of a node that is not there writes nothing and still answers a row. Only a read tells what is stored.
- **A delete or an update of many does not know how many.** `delete_all`, `delete_where`, `for_all` and `where_` answer `()`. Count before, if you need the number.
- **Nothing is sent twice.** A write whose error has `outcome_unknown()` may have been carried out: the connection was lost, or a gateway answered in place of the server. **Read before you send it again**, or it is stored twice. The message says so too. An `ExecError::Answer` to a write comes after it was carried out.
- **It uses the proxy** that `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY` name, but never for a server on this machine.
- **An answer has limits**: a minute with `with_timeout`, 100 MiB with `with_answer_limit`.
- It takes no reads of triples. A grouped query that its store cannot run is refused by the server, with the code `unsupported-query-feature`.

```rust
match Person::create(|p| p.name().set("Moa")).await {
    Ok(moa) => println!("{}", moa.id),
    Err(error) if error.outcome_unknown() => println!("stored or not: read before you send it again"),
    Err(error) => match error.dataset_error::<RemoteDatasetError>() {
        Some(remote) if remote.is_unauthorized() => println!("the token does not do"),
        _ => return Err(error.into()),
    },
}
```

`with_user_token` lets the server act for the user that a query is for. Its function runs in the future of that query, so a `task_local!` holds the right user there, also when several tasks share a transaction. Do not keep the user in a `thread_local!`: a future moves between threads.

### A dataset of your own

`Dataset` is the interface. It is given the query as JSON and answers JSON, so it can stand in front of anything. It can be used from several threads.

```rust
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
```

A query that needs a feature which is not in `supports` is refused before it is sent.

### Transactions

```rust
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
```

A query that fails ends the transaction, and all of it is taken back. So does one that is not valid, although it is not sent: a program that catches the error and goes on cannot commit the rest. Only a query that waits for the value of a context leaves the transaction open. Each store it reaches has a transaction of its own, so several stores together are not atomic. A store without transactions runs the queries at once, what was written there stays, and a warning says so once. When such a transaction is taken back, its state is `Failed` and not `RolledBack`.

**A query without `exec_on(&tx)` is not in the transaction**, also inside the function: it counts at once and stays when the transaction fails. A warning tells of a write that does this. `sync_shape_graphs()` and other queries on whole graphs do not run in a transaction.

Transactions do not nest. One that is begun inside the function of another is independent, and what it commits stays when the other fails. The log warns of it.

When no answer of the store itself comes to the commit, nobody knows whether it committed. The state is then `TransactionState::Unknown` and the error `TransactionError::Unknown`, not a rollback: read what is there. When another store had committed before, the state is `Failed`, and the error names both. A write that gets no such answer is an `ExecError::Unknown`, and `outcome_unknown()` tells of both.

**A future that is dropped**, by `tokio::time::timeout`, by `select!` or with its task, stops where it is:

- A query of a transaction that is dropped before its answer makes the transaction fail. A commit is then refused, also when the function gives `Ok`.
- A commit that is dropped is `Unknown`. A rollback that is dropped can be called again, and the state says `Ending` until one was sent.
- A function given to `transaction` that is dropped or panics is taken back, and so is a transaction that nobody holds any more. A task of Tokio sends that rollback after the fact, without the token of a user. Without a running Tokio the transaction expires in the store.
- A write outside a transaction may be carried out all the same.

## Rows

A select answers a `Row` for each node: its `id`, and its `fields`, which a row can be used as directly.

| Selected | In the row |
| --- | --- |
| `p.name()` | the value |
| `(p.name(), p.age())` | a tuple |
| `fields! { who: p.name(), age: p.age() }` | a struct with these names |
| `p.knows().name()` | a `Vec` of all names |
| `p.knows().select(\|f\| (f.name(), f.hobby()))` | a `Vec<Row<_>>` |
| `Person::select_all()` | a `PersonRow` with every property |
| `select_fields(["name"])` | JSON, as nothing is known of its types |

`select` answers a `Vec`, `for_` and `one` an `Option`, `count` a `u64`, `exists` a `bool`. A property that the shape says is always there, and that is missing in an answer, is an error that names the field; so is a value of another type, or a number that the type cannot hold.

A create, an update and an upsert answer a row with what was stored. `read` takes typed values out of it, as a select does, and only what was written is there:

```rust
let moa = Person::create(|p| (p.name().set("Moa"), p.birth_date().set(born))).await?;
let (name, birth_date): (String, Option<Date>) = moa.read(|p| (p.name(), p.birth_date()))?;
```

**A node that another store holds has only its id here.** When people live in one store and invoices in another, `Invoice::select(|i| i.customer().select(|c| c.name()))` fails, because the shape says that a person has a name and the store of the invoices has none. Read the customers by their ids from their own store, or say `c.name().untyped()`, which gives `null` where nothing is.

## Query examples

They stand in the order of [those of core](../../README.md#query-examples), and use these terms and this shape, with `Employee`, `Dog` and `Pet` next to it:

```rust
use linked_core::{expr, fields, ontology, prelude::*, registry};
use linked_core::{
    shared, Date, DateTime, DraftGraph, ExecError, FieldSet, Iri, LinkedStorage, List, RemoteDataset,
    RemoteDatasetError, Resource, Row, Select, ShapeCatalog, Storage, Triples, Value,
};

ontology! {
    mod schema = "https://schema.org/" { Person, name, birthDate, knows }
}

ontology! {
    mod ex = "https://example.org/ont/" {
        Employee, Dog, author, name, size, some, salary, guardDogLevel,
        age, hobby, status, isRealPerson, lastSeen, nickName, steps, bestFriend, pet,
    }
}
```

```rust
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
```

#### Basic selection

```rust
let names: Vec<Row<String>> = Person::select(|p| p.name()).await?;
let friends: Vec<Row<Vec<Iri>>> = Person::select(|p| p.knows()).await?;
let dates = Person::select(|p| (p.birth_date(), p.name())).await?;
let flags = Person::select(|p| p.is_real_person()).await?;
```

#### Target a specific subject

```rust
let one: Option<Row<String>> = Person::select(|p| p.name()).for_("https://my.app/node1").await?;
let some = Person::select(|p| p.name()).for_all(["https://my.app/node1", "https://my.app/node2"]).await?;
```

An empty list in `for_all` is nobody: the answer is empty, and a count is 0. `.all()` asks for every node again.

#### Multiple paths + nested paths

```rust
let mixed = Person::select(|p| (p.name(), p.knows(), p.best_friend().name())).await?;
let deep = Person::select(|p| p.knows().best_friend().name()).await?;
```

#### Sub-queries

```rust
let detailed = Person::select(|p| p.knows().select(|f| f.name())).await?;
let sorted = Person::select(|p| p.knows().select(|f| f.name()).order_by(|f| f.name()).limit(3)).await?;

let all_people: Vec<Row<PersonRow>> = Person::select_all().await?;
let detailed_all = Person::select(|p| p.knows().select_all()).await?;
```

#### Where + equals

```rust
let filtered = Person::query().where_(|p| p.name().equals("Semmy")).await?;
let by_ref = Person::query().where_(|p| p.best_friend().equals(iri("https://my.app/node3"))).await?;
```

#### And / Or

```rust
let and_query =
    Person::select(|p| p.knows().where_(|f| f.name().equals("Moa").and(f.hobby().equals("Jogging")))).await?;
let or_query =
    Person::select(|p| p.knows().where_(|f| f.name().equals("Jinx") | f.hobby().equals("Jogging"))).await?;
```

#### Set filtering (some/every)

```rust
let implicit_some = Person::query().where_(|p| p.knows().name().equals("Moa")).await?;
let explicit_some = Person::query().where_(|p| p.knows().some(|f| f.name().equals("Moa"))).await?;
let every = Person::query()
    .where_(|p| p.knows().every(|f| f.name().equals("Moa") | f.name().equals("Jinx")))
    .await?;
let none = Person::query().where_(|p| p.knows().none(|f| f.hobby().equals("Chess"))).await?;
```

A quantifier can stand without a condition, and behind a relation that a filter has narrowed. A boolean property is a condition as it is:

```rust
let alone = Person::query().where_(|p| p.knows().none_exist()).await?;
let fans = Person::query()
    .where_(|p| p.knows().where_(|f| f.hobby().equals("Chess")).pets().some_exist())
    .await?;
let real = Person::query().where_(|p| p.is_real_person()).await?;
```

#### Outer nodes in inner conditions

Inside `some`, `every`, `none`, an inner `where_` and a sub-select, the parameters of the outer functions are at hand as in any closure, at every depth:

```rust
let same_hobby = Person::query().where_(|p| p.knows().some(|f| f.hobby().equals(p.hobby()))).await?;
let mutual = Person::query().where_(|p| p.knows().some(|f| f.best_friend().equals(&p))).await?;
let older = Person::select(|p| p.knows().where_(|f| f.age().gt(p.age())).name()).await?;
let with_outer = Person::select(|p| p.knows().select(|f| (f.name(), p.hobby().named("mine")))).await?;
```

As a field of a sub-select, an outer node gives one literal or a computed value. A relation, a count or the node itself is selected next to the sub-select.

#### Nodes that no property leads to (`match_`)

`match_` takes the nodes of any shape that meet a condition, and goes on as a relation does. `match_all()` takes all of them, and `match_shape(shape)` those of a shape known at run time:

```rust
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
```

The node that asks is among them when it fits. Leave it out with `!other.equals(&e)`. The query names the shape by its label, so a server that knows two shapes with that label refuses it: give one of them another `name`.

#### Values that several paths share

Paths of one select that end under one shared name end at the same value, and a row without such a value is not there. In core this is `.as(…)` and `.matches(…)`:

```rust
let same_hobby = Person::select(|p| {
    let hobby = p.hobby().shared_as("hobby");
    (p.name(), p.knows().hobby().shared_with(&hobby), hobby)
})
.await?;
let by_name = Person::query()
    .select_fields(("name", shared("hobby", "hobby"), shared("knows.hobby", "hobby")))
    .await?;
```

The name is that of a selected path. In a count, a computed value, a sort key or `minus` it would be lost, so it is refused there.

#### Missing values in a condition

A comparison with a value that a node does not have is false, and its negation is true. So `!` keeps the nodes without the value, `every` fails for a member without it, and `|` holds when one side does:

```rust
// Everybody but the chess players called Moa, also a person without a hobby.
let others =
    Person::select(|p| p.name()).where_(|p| !(p.name().equals("Moa") & p.hobby().equals("Chess"))).await?;
```

The same holds in an update or a delete: `delete_where(|p| !p.status().equals("active"))` also deletes the nodes without a status. Of several values, `p.knows().name().equals("Moa")` asks whether one fits, and its negation whether none does.

`p.hobby().not_equals("Chess")` is a comparison too: it is false for a person without a hobby. A condition takes no `Option`: a value that is missing in your program adds no condition, as in the example below.

#### Outer where chaining

```rust
let outer = Person::select(|p| p.knows()).where_(|p| p.name().equals("Semmy")).await?;
```

Several calls of `where_` add up: a node meets them all, on updates and deletes as well.

```rust
let mut query = Person::query().where_(|p| p.hobby().is_defined());
if let Some(name) = name {
    query = query.where_(|p| p.name().contains(name));
}
```

#### Counting

```rust
let total: u64 = Person::count().await?;
let matching = Person::query().where_(|p| p.name().equals("Semmy")).count().await?;
let per_person: Vec<Row<u64>> = Person::select(|p| p.knows().size()).await?;
let is_there: bool = Person::exists("https://my.app/node1").await?;
```

#### Grouping and aggregates

```rust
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
```

A group has no `id`. Every field is a key or an aggregate. A key is a path, `p.best_friend().hobby()` too, but no computed value and no `List`. The nodes without the key are one group, whose key is `None`. A node with several values of the key, two types for example, is in several groups, so the counts can add up to more than there are nodes.

#### Node types (`types()`)

```rust
let things = Person::select(|p| (p.name(), p.types())).await?;
let per_type = Person::select(|p| fields! { kind: p.types(), n: expr::count() }).group_by(["kind"]).await?;
let of_class = Person::query().where_(|p| p.types().equals(ex::Employee)).exists().await?;
```

`types()` answers what the store holds for `rdf:type`. A store that infers also gives the superclasses.

#### Triples reads (no shape)

```rust
let draft = DraftGraph::read_content("https://my.app/draft").limit(1001).await?;
let staged = Triples::for_node("https://my.app/node1").from("https://my.app/import").exec_on(&dataset).await?;
let refs = Triples::to_node("https://my.app/node1").exec_on(&dataset).await?;
let used = Triples::to_any_of([ex::Employee, ex::Dog]).with_predicate(rdf::type_).from("https://my.app/data");
let used = used.exec_on(&dataset).await?;
```

#### Custom result formats

```rust
let custom = Person::select(|p| {
    fields! { name_is_moa: p.name().equals("Moa"), num_friends: p.knows().size() }
})
.await?;
```

#### Computed expressions

```rust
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
```

Operators have the precedence of Rust; the methods go from left to right, as in core.

| Type | Methods |
| --- | --- |
| **Numeric** | `plus`, `minus`, `times`, `divide` (or `+ - * /`), `abs`, `round`, `ceil`, `floor`, `power` |
| **String** | `concat`, `contains`, `starts_with`, `ends_with`, `substr`, `substr_len`, `before`, `after`, `replace`, `replace_with_flags`, `ucase`, `lcase`, `strlen`, `encode_for_uri`, `matches`, `matches_with_flags` |
| **Date** | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` |
| **Boolean** | `and`, `or`, `not` (or `& \| !`) |
| **Comparison** | `equals`, `not_equals`, `gt`, `gte`, `lt`, `lte`, `one_of`, `not_one_of` |
| **Null-handling** | `is_defined`, `is_not_defined`, `default_to` |
| **Type** | `str`, `iri`, `is_iri`, `is_literal`, `is_blank`, `is_numeric`, `lang`, `datatype` |
| **Hash** | `md5`, `sha256`, `sha512` |
| **Aggregates** | `min`, `max`, `count_distinct`; `size` on what has several values |
| **A relation** | `equals`, `one_of`, `not_one_of`, `is_defined`, `is_not_defined`, `str`, `is_iri`, `is_blank`, `select`, `select_all`, `as_`, `types`, `label`, `preload_for` |
| **A relation with several values** | `equals`, `some`, `every`, `none`, `size`, `where_`, and to select from it the same |

A boolean property is compared like any other: `p.is_real_person().equals(true)`.

#### Expression-based WHERE filters

```rust
let long_names = Person::select(|p| p.name()).where_(|p| p.name().strlen().gt(5)).await?;
let young = Person::select(|p| p.name()).where_(|p| p.age().plus(10).lt(100)).await?;
let both = Person::select(|p| p.name()).where_(|p| p.name().strlen().gt(3) & p.age().gt(18)).await?;
let nested = Person::select(|p| p.name()).where_(|p| p.best_friend().name().strlen().gt(3)).await?;
Person::update(|p| p.status().set("archived")).where_(|p| p.age().plus(10).gt(65)).await?;
```

A count can stand on both sides: `p.knows().size().gt(p.age())`, `p.age().lt(p.knows().size())`. A property that is an argument of a function, or stands behind a comparison, has one value.

`p.knows().where_(…)` is a filter. In a condition or a computed value it needs `some`, `every`, `none`, their forms without a condition, or `equals` behind it, at once or after further relations. Elsewhere, as in `p.knows().where_(…).name().equals(…)`, it is refused: put its condition into `some`. A selected count, `p.knows().where_(…).size()`, keeps it.

#### The module `expr`

```rust
Person::update(|p| p.last_seen().set(expr::now())).for_("https://my.app/node1").await?;
let labeled = Person::select(|p| {
    fields! { label: expr::if_then(p.age().gt(18), "adult", "minor") }
})
.await?;
let display = Person::select(|p| {
    fields! { display: expr::first_defined((p.hobby(), p.name(), "Unknown")) }
})
.await?;
```

#### Query as (type casting to a sub shape)

```rust
let guards = Person::select(|p| p.pets().as_::<Dog>().guard_dog_level()).await?;
```

#### Minus (exclusion)

```rust
let non_employees = Person::select(|p| p.name()).minus_shape::<Employee>().await?;
let no_hobby = Person::select(|p| p.name()).minus(|p| p.hobby()).await?;
let sparse = Person::select(|p| p.name()).minus(|p| (p.hobby(), p.nick_names())).await?;
let unnamed = Person::select(|p| p.name()).minus(|p| p.best_friend().name()).await?;
let no_chess = Person::select(|p| p.name()).minus(|p| p.hobby().equals("Chess")).await?;
let named = Person::select(|p| p.name()).minus(|p| p.is_blank()).await?;
```

#### Sorting, limiting, one

```rust
let sorted = Person::select(|p| p.name()).order_by(|p| p.name()).await?;
let oldest = Person::select(|p| p.name()).order_by_desc(|p| (p.age(), p.name())).await?;
let limited = Person::select(|p| p.name()).limit(1).await?;
let single: Option<Row<String>> = Person::select(|p| p.name()).one().await?;
let page3 = Person::select(|p| (p.name(), p.nick_names())).order_by(|p| p.name()).limit(20).offset(40).await?;
```

A second `order_by` replaces the first. Sorting drops no node: one without the value comes last, ascending and descending. `limit` and `offset` count nodes, not values, and groups in a grouped select; nodes that sort alike follow their IRI, so pages do not overlap.

#### Query context

```rust
let user = Person::context("user").with_value("https://my.app/user1");
let ctx = Person::select(|p| p.name()).where_(|p| p.best_friend().equals(&user)).await?;
```

A `RemoteDataset` sends the node in place of the name, because its server has contexts of its own. So a property of a context, as below, cannot be sent to it: read the value first. A context without a value is not sent. A select with one anywhere, also in `for_all([…])`, finds nothing: `None` or an empty list. `user.has_value()` tells that from a select without a match. A count or question about its node gives 0 or `false`. Anything else is an `UnresolvedContextError`, which names the context. `to_json()` keeps the name, and refuses only a list of nodes that holds such a context.

A context is a value, written by its name where that is enough. There is no store of contexts for the whole program, so two requests cannot see the values of each other. Compare with the context itself where you can. A store that knows the context also takes a property of it, to compare with or to select, `user.name()`, and the count of one with several values in a condition, `user.knows().size()`. One step only: for `user.best_friend().name()`, make a context for the friend.

#### Preload

```rust
let card = Person::fields(|p| (p.name(), p.hobby()));
let preloaded = Person::select(|p| (p.hobby(), p.best_friend().preload_for(&card))).await?;
```

#### Create

```rust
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
```

A value that you may not have is an `Option` of a change: `email.map(|email| p.email().set(email))` leaves the property alone when there is none. To take the old value away instead, use `p.email().unset()`.

`Person::node` describes a node that is created along with it. A `List`, such as `steps`, keeps its order and is written as a whole.

#### Update

```rust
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
```

A computed value that has no result, such as `p.age() + 1` for a person without an age, leaves the old one as it is.

An upsert takes values only. One that computes, such as `p.age().set(p.age() + 1)`, can be built and sent, as in core, and the server refuses it: the node may not be there to read from.

An update, an upsert or a delete has one target: a node, all of them, or a condition. A second one is refused, so that none is lost without a word. Only conditions add up, and `for_all()` may be narrowed by a `where_` behind it. To change one node if a condition holds, name it in the condition: `where_(|p| p.equals(iri("https://my.app/node1")) & p.status().equals("new"))`.

#### Delete

```rust
let gone = Person::delete("https://my.app/node1").await?;
println!("{} deleted", gone.count);
Person::delete(["https://my.app/node1", "https://my.app/node2"]).await?;
Person::delete_all().await?;
Person::delete_where(|p| p.status().equals("inactive")).await?;

// Nodes of any type, in a dataset that supports it.
Resource::delete(["https://my.app/node1"]).exec_on(&dataset).await?;
```

### Ids

An id given as a string is a whole IRI, or a name with a [loaded prefix](#prefixes-one-map-per-app). Anything else is refused. `iri("…")` is written as it is given, for a store with other ids.

### Literals with a datatype of their own

A `TypedLiteral` holds the text of a literal and its datatype, for the types that the library does not know:

```rust
#[property(path = ex::code, datatype = ex::ProductCode)]
code: Option<TypedLiteral>,
```

```rust
let coded = Booking::query().where_(|b| b.code().equals(TypedLiteral::new("A-1", ex::ProductCode)));
```

Say `!b.code().equals(…)` for the others, not `not_equals`: for SPARQL, `!=` between literals of a datatype it does not know is an error, so that finds nobody. The negated `equals` also finds the nodes without a code; add `b.code().is_defined()` to leave them out.

A type of your own says its datatype once. `Display` writes its text and `FromStr` reads it:

```rust
/// From one day of the year to another, `1..5`.
#[derive(Clone, Debug, PartialEq, Literal)]
#[literal(datatype = ex::Span)]
pub struct Span(i64, i64);
```

A query answers a `Result<Span, TypedLiteral>` for each value: a text that is no span comes back as it is, and the rest of the answer is not lost.

### Query extensions

A store can know functions that core does not. A crate names them in an `Extension`, and gives them to the paths and values of its type with a trait. This is a whole file, `linked-core/examples/spans.rs`:

```rust
use std::{fmt, str::FromStr, sync::LazyLock};

use linked_core::expr::{arg, kind::Bool, Expr, OneValue, Operand};
use linked_core::{ontology, prelude::*, Extension, Literal, TypedLiteral};

ontology! {
    mod ex = "https://example.org/ont/" { code, during, overlaps, ProductCode, Span }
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
```

Whoever has the trait in scope calls them like any other method, also with an outer node:

```rust
let january = Booking::select(|b| b.during()).where_(|b| b.during().overlaps(Span(1, 31)));
let clashes = Booking::query().where_(|b| {
    Booking::match_(|other| !other.equals(&b) & other.during().overlaps(b.during())).some_exist()
});
```

`function_with` names the constants that a function takes with its arguments, and `aggregate` a function of several values, for a trait over `Operand<Span>`. With `#[literal(…, extension = SPAN, equals = "same")]`, `equals` on a value of the type calls the function `same`. A create has values only, so it calls no extension.

A query names the extensions it needs. It is sent only to a dataset that lists `QueryFeature::Extension("span")` in `supports`, and is an error elsewhere.

## Queries made at run time

Selects are values: clone them, pass them on, add to them. Fields can be given by name, and a shape by its IRI:

```rust
let query = Select::from_shape("https://linked.cm/shape/people/Person")
    .select_fields(["name", "knows.name"])
    .where_(|p| p.value("name").equals("Semmy"))
    .limit(10);
```

`FieldSet` keeps a selection to use again, and can be put together:

```rust
let base = FieldSet::labels::<Person>(["name"]);
let detail = base.add(["hobby", "birthDate"]).remove(["birthDate"]);
let people = Person::query().select_fields(&FieldSet::merge([&base, &detail])).await?;
```

### Shape catalogs

The registry holds one shape per IRI. A program that serves several projects, whose shapes share IRIs and differ in what they declare, reads them into a `ShapeCatalog` for each:

```rust
let branch = ShapeCatalog::from_json("project-1#main", shapes)?;
let query = Select::from_shape(branch.shape("https://example.org/shape/Person")?).select_fields(["name"]);
```

A query made with a shape of a catalog finds all other shapes in that catalog. A catalog stays in memory until the program ends; one with the same name and content is not kept twice, and one that is refused is not kept. It takes about 1 KB for each property. An editor that makes a catalog for every key somebody presses adds up: make one when a version is saved.

## When something is wrong

Warnings go to the crate `log`. The two that say a promise does not hold, no transactions in a store and no token of the user, go to standard error in a program that has no logger.

The operators are `&`, `|` and `!`. `&&` and `||` need plain booleans, and the compiler says so.

The compiler refuses values of the wrong kind, properties a shape does not have and declarations that contradict themselves. It warns of a query that is never sent. What it cannot see, such as a text that is too long for its property, a filter that the format would lose or a condition that nests deeper than `MAX_DEPTH`, is an error of sending it, or of `to_json()`, and nothing is sent. The error names everything that is wrong. Building a query never fails and never panics.

`ExecError` says why there is no answer; a failure is never an empty one.

## Shapes in a store

`registry::shapes()` lists what is registered; `registry::current()` is a `Registry` that finds shapes by IRI, class, package and inheritance. A shape can be written as SHACL in Turtle, and has a hash that changes with what it declares. The text and the hash are the same in every library of this family.

```rust
use linked_core::{registry, ShapeData, Turtle};

let turtle = Turtle::new().prefix("ex", ex::NAMESPACE).shapes([Person::shape()])?;
let package = Turtle::new().package(&registry::current(), "@example/people")?;
let hash = ShapeData::from(Person::shape()).hash()?;
```

A sync gives each store the shapes of its data: one named graph for each package, written as a whole when its hash changed. An app does it when it starts:

```rust
let sync = registry::current().sync_shape_graphs().app_graph("https://example.org/graph/shapes");
let done = sync.run_routed().await?;
for (store, shapes) in done.stores {
    println!("{store} got the shapes of {} and has those of {}", shapes.written.len(), shapes.skipped.len());
}
```

- `run_routed()` goes to every store that has data of a shape of the package, and to the one for `NodeShape`. A store that fails is in `done.failed`, and the others go on. `run()` and `run_on(&dataset)` sync one store, and give the error.
- `app_graph` names a graph for the rules that follow from `contains`: a node that is owned has one owner. They depend on every shape the app registers. Without it they are not written.
- `LINKED_SHAPE_GRAPH` in the environment, or `.target(…)`, says where shapes belong: `package`, the IRI of one graph for all, or `default`. A sync warns of what another setting left in the store, and does not delete it.
- `.packages([…])` syncs some packages, `.force()` writes unchanged ones too. **`.drop_unregistered()` deletes** the graphs of packages that this program does not register: it is for the only program that writes shapes to the store.

#### Shape by shape

`sync_shapes()` writes each shape by itself to the default graph, with a task for each one that changed. **It does not work through a data server**, which takes whole graphs only; the error of the task says so. Shapes it wrote to a store earlier are removed from the default graph by `sync_shape_graphs()`, but not through a data server either: remove them on the server.

```rust
for task in registry::current().sync_shapes().tasks().await? {
    println!("{}", task.shape());
    task.run().await?;
}
```

`sync_shape(iri)` is for one shape, and `.force()` writes unchanged ones too. Shapes that the store has and the registry has not stay, unless `.orphans(Orphans::OwnedNamespaces)` or `Orphans::All` says otherwise. **Those delete data.** A shape that this program did not register looks like one that is gone: `Orphans::All` is for the only program that writes shapes to the store, with every shape registered, and `Orphans::OwnedNamespaces` still deletes the rest of a package that is registered in part. With only the built-in shapes registered, `Orphans::All` is refused.

Without `async`, `plan()` gives the queries to send, and takes the answers:

```rust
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
```

## Ontologies in a store

A query for documents finds invoices too when the server knows that the class of invoices is below that of documents. That stands in the data files of an ontology, `data = ["../data/billing.ttl"]`. With the feature `ontology-sync` a program writes the ontologies it registered to its stores when it starts:

```rust
let done = linked_core::sync_ontologies().run_routed().await?;
for (store, ontologies) in &done.stores {
    println!("{store} got the ontologies of {}", ontologies.written.join(", "));
}
for (store, error) in &done.failed {
    eprintln!("{store}: {error}");
}
```

Each package gets one named graph, written as a whole when its files changed; the words of Linked itself are among them. An ontology without data files is left out, and so is, with a warning, a package with a file that is not Turtle.

- `run_routed()` goes to the stores of the shapes of the package, to those of shapes with a target class in one of its namespaces, and to the default store, or to the stores of shapes for classes and properties when the app has such shapes. `run()` and `run_on(&dataset)` sync one store.
- **A trial comes first.** Before its first write to a store, a sync creates two small graphs there, asks whether the class of a node is found through them, and removes them. When it is not, the ontologies are written and a warning says that queries for a class miss the nodes of the classes below it. A sync that finds nothing to write tries nothing. The graphs are named after `DATA_ROOT`, or `.data_root("https://…")`.
- `LINKED_ONTOLOGY_GRAPH`, or `.target(…)`, says where ontologies belong: `package`, or the IRI of one graph for all. `default` is refused, as no query can replace them there.
- `.packages([…])` and `.force()` do what they do for shapes. **`.drop_unregistered()` deletes** the graphs of packages whose ontologies this program does not register: it is for the only program that writes ontologies to the store.
- `run_routed()` drops graphs from the default store whose ontologies go elsewhere now, unless `.keep_moved()` says not to, and lists those in other stores in `done.leftovers`.
- Two programs that share a store and have different versions of an ontology write its graph in turns, each time they start. That goes for the words of Linked too, so give both the same version of this library.

## Not included

SPARQL, stores (one in memory too), file storage, live queries, the server side, and reading DSL-JSON back into a query: core's `fromJSON` has no counterpart.

## The contract

`WIRE_VERSION` is the version of the format that this library writes. `contract.lock.json` pins the contract in `../contract` it is tested against: a test fails when the contract changes, and the suite fails when a case has no query here or another JSON. [FEATURES.md](FEATURES.md) lists the features.

```sh
cargo test --workspace --all-features
cargo test -p linked-core --no-default-features --test refused
cargo clippy --all-targets --all-features -- -D warnings
```

`LINKED_CONTRACT_DIR` points the tests to a contract elsewhere.

## License

MIT

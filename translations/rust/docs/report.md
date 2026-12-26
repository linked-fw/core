# Rust: ontologies, shapes, queries and data servers

## PR

**Linked in Rust: ontologies, shapes, typed queries, and data servers to send them to**

`translations/rust` brings `@_linked/core` to Rust. You name your words in an ontology:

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

You declare what your data looks like, with its restrictions:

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

You say which shapes live where. The file `linked.backend.datasets.json` names the servers and is the same for every language:

```rust
let config = parse_datasets_config(include_str!("../linked.backend.datasets.json"), env)?;
let stores = load_stores(&config)?;
LinkedStorage::set_default_dataset(stores.get("main")?);
LinkedStorage::set_dataset_for_shapes::<(Invoice, InvoiceLine)>(stores.get("billing")?);
```

And you ask. The query goes to the right server, and the rows have the types of the shape:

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

What is sent is the JSON of core, byte for byte:

```json
{"v":"1.11","shape":"https://linked.cm/shape/billing-example/Person","fields":["name","email","knows.name"],"where":{"name":"Semmy"}}
```

Inner conditions use the outer node as any closure uses what is around it, and `match_` reaches nodes that no property leads to:

```rust
// Open invoices of customers who have paid another one.
let trusted = Invoice::select(|i| i.number())
    .where_(|i| {
        let paid = Invoice::match_(|other| other.status().equals(billing::Paid));
        i.status().equals(billing::Sent) & paid.some(|other| other.customer().equals(i.customer()))
    })
    .await?;
```

A value that breaks a restriction never leaves the program:

```text
Property 'email' must match /^[^@\s]+@[^@\s]+$/, but was given "no address".
```

This is from [`examples/billing`](../examples/billing), which runs from a clean checkout and brings two small servers to talk to: `cd translations/rust && cargo run -p billing-example`.

- **Everything core can ask or write**: selects, sub-selects, computed fields, grouping, counts, creates, updates, upserts, deletes, triples, named graphs, field sets, contexts, and shapes known only at run time.
- **New with contract 1.11**: outer nodes in inner conditions, `match_`, values that several paths share, literals with a datatype of your own, and query extensions as typed traits.
- **Ontologies** as modules of constants, with registration, prefixes, one `package!` for the shapes and ontologies of a crate, and data files that become part of the program. With the feature `ontology-sync` a program keeps them in its stores, a graph for each package.
- **Routing** as in core: a default dataset, datasets for shapes and those that extend them, transactions, a config file. The same as a value, for tests and tenants.
- **`RemoteDataset`**, the client of `@_linked/server`, behind a feature that is on by default. It sends nothing twice, says when it is not known whether a write was carried out, follows no redirect and shows no token.
- **Shapes as data**: a registry, SHACL in Turtle, hashes, a sync that gives each store the shapes of its data and writes only what changed, and catalogs of shapes read at run time.
- One crate to add. No `unsafe`. Rust 1.88 or later.
- Contract 1.11.0 is pinned. All of its 2,302 cases are covered, but for one that Rust cannot say and 17 that are only for a library that reads the JSON of queries. The server has to be upgraded before its clients. `FEATURES.md` has the list.
- On purpose, an update or a delete with two targets is refused, and what core would still lose without a word, such as a filter in a nested field set, is an error that says how to write it instead.
- Not in this change: SPARQL, stores, file storage, live queries, and the server side.

### What breaks

- `for_all` with an empty list is nobody, where it was everyone; `.all()` is everyone. A write takes no list: `for_all()` there is still everyone.
- The key of a named sub-select, and of a relation with a filter, is the name in the row.
- A property that overrides an inherited one may not widen `min_count` or `max_count`, measured against every shape above.
- `registry::register` refuses a shape that allows more than the one it extends. Before, only `check()` and the first query did.
- `label()`, the `rdfs:label` of any node, answers an `Option`.
- `ExecError::Unknown` says that nobody knows whether a write was carried out, and `TransactionError::Partial` has the field `unknown`. The error of a function given to `transaction` also needs `Display` now.
- An update whose computed value has no result keeps the old value. That is done by the server.

## Details

### Results

| | |
| --- | --- |
| Contract | 1.11.0, digest pinned in `contract.lock.json` |
| Query cases with JSON | 1,227: 1,224 identical, 1 not expressible (`values.strings/lone-surrogate`: a Rust string is valid Unicode), 2 refused that the contract marks `untyped`: a moment for a property that holds days |
| Refused query cases | 233: 165 errors of `to_json()`, 66 do not compile, 2 are allowed (`where.quantifier-logic/condition-first`, `condition-first-or`, rule K-g 4) |
| Shapes cases | 182: 165 identical, 17 refused (16 at run time, 1 does not compile) |
| Other layers | results 183, routing 99, store 116, config 52, catalogs 45 with 17 not applicable (in `catalogs.decode`, for a library that reads DSL-JSON back), ontologies 52 with five marked `untyped`, which a typed language cannot write, sync 80, turtle 33 with one refused that a library may refuse, a graph in braces |
| Features | 176 of 176 |
| Shape metadata | identical for every shape in `shapes.json` and `shapes-layer.json` |

Besides the corpus, an independent reviewer wrote 262 queries and shape checks against shapes of their own, with contract 1.10.4. 207 gave the bytes of core, 19 were refused by both, and 16 do not compile here. 10 were refused here only; core has since learned to write or to refuse most of them. 8 are what core's builder cannot express, listed below, and 2 clear a required property, which core writes for `undefined` and refuses for `null`. None gives other bytes than core. Two of them name a node by a string that is no IRI, `"x"`, which is refused now; they are counted as written with `iri("x")`.

Patterns were compared with JavaScript on 20,000 random expressions and 240,000 texts, with the characters where the flag `i` is peculiar. A second comparison tried every pair of 43 parts such as `\w`, `[^\W]` and `\b` with the flags `i`, `u`, `iu` and `iv` on 423 texts. Besides the limits named below it left a lookbehind of `\W` together with `\B`, which misses a match before a character above U+FFFF.

The shapes layer was compared with core on 43,000 random shapes with odd values (empty and non-ASCII texts, IRIs that Turtle cannot shorten, large and negative numbers, nested paths): Turtle, generated constraints and hash were equal, or both refused. That found two mistakes, now fixed: of two properties with one label the first counts, and an empty IRI is written where core writes it. A sync of four declared shapes against a store with changed, unchanged and orphaned shapes sent the same queries as core; the built-in shapes come in the order of the contract, which core only has when its modules are loaded in that order.

The example and some 60 other queries were run by hand against the reference server of the contract, with its SPARQL store and with its store in memory: reads, writes, deletes that cascade, dates, decimals, grouping, transactions, and every form of the shape sync. All gave the expected rows or a refusal that says why.

The sync of ontologies ran against that server with contract 1.11.0 and its SPARQL store: three packages were written, a second run skipped all three, a changed file wrote its package only, and a package that was taken out lost its graph. The trial found that the server infers from named graphs, and left nothing behind. One graph for all packages and `run_routed` worked as well. The queries of the example then ran again, twice, with the same rows as before. So did outer nodes in conditions and sub-selects, `match_`, quantifiers without a condition and an empty list. Queries with shared names were not sent, as that server does not say that it has them; what a store answers to them is only covered by the cases of the contract.

Every query in the README is compiled and run by a test, and so are the blocks above.

### How it is built

- `linked-core-derive` turns a struct into a `ShapeMeta` and a typed handle, `PersonFields`, with a method for each property. Handles dereference to those of the shape they extend, which gives inheritance, and at the end to `Node`.
- Handles build a small tree (`ast.rs`), and `encode.rs` is the one place that writes conditions and expressions. A mistake that is found while building goes into the tree and comes out of `to_json()`.
- `ShapeData` is a shape as plain data, made from a declaration or by hand. `ShapeData::to_node` is the one description of a shape as nodes: the Turtle, the hash and the create query are all written from it.
- `sync.rs` has no input or output of its own. `SyncPlan` says what to read and takes the answers; `tasks` and `run` are the loop over it.
- `query.rs` turns a query into a `Request`, a target (`Storage`, a dataset, a `Transaction`) runs it, and `answer.rs` checks the JSON against what was asked before it makes Rust values of it.
- `remote.rs` is the only file that knows of HTTP.
- The SHA-256 is our own (`sha256.rs`, tested with the published vectors).

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | shapes | struct as data or as declaration | a declaration, never filled | instances with values | partial answers do not fit a full struct; `select_all` answers a `PersonRow` instead |
| 2 | names | `where`, `for` and `as` are keywords | `where_`, `for_`, `as_`; otherwise the name of core in snake case | `r#where`; other words | who knows core finds everything |
| 3 | errors | builders that can fail | builders never fail; `to_json()` tells | `Result` at each step | chains stay readable, all mistakes at once |
| 4 | registry | no code runs on import | `registry::register::<T>()` at the start; brings what the shape needs | `inventory`, `linkme`; registering a shape when a query uses it | linker sections fail silently on some targets; registration by use would make the bytes depend on which query ran first |
| 5 | registry | a condition on a relation with a `class` is written with or without a cast, as the class has a registered shape or not | refused while no shape of the class is known; `registry::class_without_shape` says that there is none | as core, in silence | forgetting to register must not change the bytes |
| 6 | dates | no date crate in the standard library | small `DateTime` and `Date`; `chrono` and `time` as features | force one | the library stays light |
| 7 | patterns | JavaScript patterns in validation | `regress` | `regex`, no look-around | another engine would refuse other values than core |
| 8 | order of conditions | `condition & quantifier` | works; the quantifier is written first | compile error | rule K-g 4 |
| 9 | filter inside a path | it has no form before a property in a condition or a computed value | refused, as in core, with the fix in the message. Before a quantifier, also one further on, `equals` and `preload_for`, and in a selected count, it is written | | contract 1.11.0 |
| 10 | count as an argument, also in an update | | written, as in core | | contract 1.10.5 |
| 11 | nested field sets | core drops computed values, counts, sub-selects and names, and misplaces a filter | refused, with a sub-select as the fix | core's bytes | K-g 1 and 2 |
| 12 | merged field sets | core keeps one computed value or sub-select per path and drops the others | refused when what is dropped differs | core's bytes | K-g 2 |
| 13 | set and add at once | an object cannot have both in core | refused | the last wins | silent loss of data |
| 14 | boolean property alone | `where_(\|p\| p.retired())` | is the condition that it is true, alone and with `&`, `\|` and `!`. By name, `p.value("retired")` needs `.equals(true)`, as its type is not known | does not compile, as before | contract 1.11.0 |
| 15 | ids | prefixes | an `Iri` is written as given, with a warning in the log when it reads as a name with a loaded prefix; a string is a whole IRI or a name with a loaded prefix, which is expanded; anything else is refused, in every place that takes an id | write it as it is | nobody means `ex:moa` as an id once the prefix is loaded. The contract has cases with such ids, so an `Iri` is not refused |
| 16 | reserved names | a property called `select` or `size` hides the method | an error of the derive; `label` keeps the name on the wire, `hides_method` accepts it | the property wins in silence | the mistake shows far from its cause |
| 17 | compiler | oldest version | 1.88 | 1.85 for the library alone | the tests run on it with all features |
| 18 | compiler messages | they differ between versions | tested on one, 1.97.0 | on all | a new compiler must not break the build |
| 19 | filters | a second `where_` | adds, joined with and | replaces | as core does now; a lost filter is worst on a delete |
| 20 ⚠ | update, upsert, delete | two targets: a condition and a node, two nodes, a node and all | refused, whichever comes first; two conditions add up | the last wins, as core | the one that is dropped could change or delete far more |
| 21 | names | a property or field called `0` or `12` | refused | written | JavaScript moves such keys to the front of an object, so core cannot write the same bytes |
| 22 | sync | async or blocking | a plan that sends nothing, and a thin async loop on it | a second, blocking trait | one trait to implement |
| 23 | sync | an answer that is no list of rows | an error, and nothing is written | taken as empty | it would rewrite the whole store, and an error page of a proxy must not count as one |
| 24 | sync | orphans | stay unless asked; asking it of the sync of one shape is refused | silently ignored | deleting is explicit |
| 25 | patterns | which text matches | as JavaScript does without the `u` flag, on UTF-16 | on characters | equal answers in all libraries |
| 26 ⚠ | depth | a query that nests without end overflows the stack | refused beyond `MAX_DEPTH`, 256 levels, and 100,000 operations | iterative code everywhere | an error in place of a crash, on a thread of 2 MB in a debug build; lists of values have no limit |
| 28 | registry | two shapes with one IRI | an error that names both types, when registering, syncing and writing Turtle | the first or the last wins | a sync would replace one by the other |
| 29 | registry | a cast to a shape for the class that is not registered | refused | written with the cast | the bytes would change when the shape is registered |
| 30 | sync | nothing registered but the built-in shapes | an error | an empty sync | it is a forgotten `register`, and with orphans it would delete all |
| 31 | contexts | core resolves a context at the call, or in `remove` when serialized | a context is a value: a query keeps the one it was given | a global store | the cases about later changes are written with the context that results; requests cannot mix |
| 32 | transactions | a step after `in_transaction` | keeps the transaction, also when it makes a count or a grouping of the query | a type of its own without steps, as before | contract 1.10.5 |
| 33 | public types | adding to them later | data and enums are `#[non_exhaustive]`; traits that are only for use are sealed | open | room for the next contract |
| 34 | patterns | the engine folds cases by Unicode; JavaScript compares upper case | the pattern is written out, `[kK]`, before it is compiled | another engine | a pattern that refers back to a group, `\1`, keeps the folding of the engine: with `i` it takes the Kelvin sign for `k` |
| 35 ⚠ | patterns | `regress` loops without end on a repeat of a part that can be empty inside another repeat: `(?:(?:b\|)?)*Q` with the value `b` takes all memory; 0.12 does too | refused when the shape is checked, also where the engine would have ended | a step limit, which the engine does not have | the value comes from users, and one could stop the process. Core accepts these patterns |
| 36 | contexts | `user.friends().size()` | written in conditions and refused when selected, both as in core; `max()` and `min()` of its values are refused | | contract 1.10.5 |
| 37 | depth | a function that calls itself inside closures, `some` in `some`, fills the stack before anything is built | closures of queries nest `MAX_DEPTH` deep, counted for each thread; the next one is not called | leave it | the same error as for other deep input |
| 38 ⚠ | conditions | a path of an outer node inside `some`, `every` or `none` is read off the member (`where.quantifiers/outer-path`), so the query is about other nodes than it says | refused everywhere, as core does now, also with shapes known at run time and at any depth | | it would ask something else. Every closure's node has a number that its paths carry until the query is written |
| 39 | selections | two fields with one name in the result, `(p.name().named("x"), p.age().named("x"))`, or a name that another field has as its property: one value is lost | refused, naming both; the same property twice without a name stays, as in `select.fields/duplicate` | leave it | K-g 2: core's named fields are the keys of an object, which cannot repeat |
| 40 | contexts | a property of a context, `user.name()` | written by name, with a value or without one, with a cast when the shape of the query lacks the property | refused without a value, as before | contract 1.10.5: the shape is enough |
| 41 | sync | only the built-in shapes are registered | refused with `Orphans::All` alone, which would delete every other shape; the other scopes delete nothing and do what core does | refuse every sync | the same rule in every library |
| 42 | graphs | the contract writes `text` before `mediaType` when the caller does | `Content::turtle(…).text_first()` | not expressible | every envelope of the contract can be made |
| 43 | patterns | with `i` and `u`, the engine leaves U+017F and U+212A out of `\w`, and with `v` folds nothing beyond ASCII | `\w`, `\W`, `\b` and `\B` are written out, and `v` is compiled with `u` | another engine | the same data as core |
| 44 | names | core has optional and overloaded arguments | `order_by_desc`, `substr_len`, `matches_with_flags`, `minus_shape`, `query()` for a select without fields | builders for arguments | plain methods, found by completion |
| 45 | ontologies | a module of terms per vocabulary | the macro `ontology!`, which writes constants; its data files become part of the program | a struct with a method for each term; reading files at run time | constants work in attributes, and a wrong term does not compile |
| 46 | rows | what a select answers | `Row` with `id` and the selected types: a tuple, or a struct with the names of `fields!`; `T`, `Option<T>`, `Vec<T>` as the shape says; a path through a relation is one flat `Vec` | nested rows as in JSON | reads like the closure that selected it |
| 47 ⚠ | rows | an answer lacks what the shape requires, or has another type | an error that names the field | a default, or `Option` everywhere | data that breaks its shape must not look like data that keeps it. Select `.untyped()` to read it all the same |
| 48 | rows | an answer about another node than the one asked for | an error, for `for_` in selects, updates and upserts. For a create, decision 91 | believe it | it would be taken for the right node |
| 49 | writes | what a write to many answers | `()`, as a server does not know how many | its JSON | nobody reads a count that is not there |
| 50 | routing | shapes as arguments | type arguments, `set_dataset_for_shapes::<(A, B)>(dataset)` | a list of `Person::shape()` | a type is no value in Rust, and this cannot name what is no shape |
| 51 | routing | one state for the program | `LinkedStorage`, and `Storage` as a value | only one of them | tests run side by side, tenants stay apart |
| 52 ⚠ | transactions | a store breaks off before it answers a commit, or a write that no transaction covers | `TransactionState::Unknown`, with an error that says so | rolled back, as core | it may have been carried out, and a program that tries again would write twice |
| 53 | remote | which HTTP client | `reqwest` 0.12 with `rustls`, `ring` and the certificates of the system | 0.13, which needs a C compiler and CMake; `ureq`, which blocks | 95 crates with it, 20 without |
| 54 | remote | time limits, which core has not | 60 s for a query and 10 s for connecting, both can be set | none | a program should not wait for ever |
| 55 | remote | a url with a user name or a password | every query is refused | sent as given | each message shows the url |
| 56 | remote | the token of the signed-in user | a function that is asked before each request | a value | the proof with it is good for one request only |
| 57 | config | the file names a kind of store | only names that the program knows, `StoreLoader::with_store` | loading code by its name, as core | who can write the file cannot choose which code runs; Rust cannot either |
| 58 ⚠ | catalogs | core has a scope, `withShapeCatalog` | a catalog is a value, and a query starts from one of its shapes | a scope for a thread or a task | a scope is lost between tasks without a word |
| 59 ⚠ | catalogs | how long shapes live | until the program ends; equal ones are kept once | counted references in every query | shapes refer to each other in circles, and types and catalogs share the code. A program that makes different ones without end needs more memory |
| 60 | catalogs | reading a query from JSON | there is no reader; the cases are met by building the same query | write one | nothing in a client needs it |
| 61 | example | it needs data servers | two stand-ins of a hundred lines inside, with prepared answers, which print what they get | the server of the contract, which needs Node | one command from a clean checkout |
| 62 | shape graphs | core sees that a store has no method for graph queries | the store is asked, and refuses: one read more before the shapes go to the default graph. The test of that case expects the read | a second method on `Dataset` that says so | a dataset states a thing once |
| 63 | shape graphs | `syncShapeGraphs` and its routed form | one builder with `run`, `run_on`, `run_routed` | two functions with options | the options are the same |
| 64 | shape graphs | a package that is not registered, in `packages` | an error; also `drop_unregistered` with `packages` | ignored, as core | in one shared graph a typing mistake deletes the shapes of a package |
| 65 | shape graphs | a store answers shapes that nobody asked for | they are not deleted | deleted, as core | an answer is not trusted |
| 66 | shapes | a data server refuses single shapes | the error says to use `sync_shape_graphs()`, with what the server said | the error of the server alone | "keepIncoming is not accepted" helps nobody |
| 67 | rows | a row where a node is named | `for_(&row)`, `delete(&rows)`, `equals(&row)`, `set(&row)` | `&row.id` | core takes any object with an id |
| 68 | remote | which failures leave a commit open | no whole answer, 502, 504, a 5xx that is no JSON object, a success that cannot be read; not a server that could not be reached at all | every failure | the first is what is not known, the second is known |
| 69 | remote | secrets in messages | those of eight letters or more are taken out | all | a short one garbles the words |
| 70 | remote | limits | the user token function shares the timeout; an answer has at most 100 MiB; control characters become spaces | none | a server is not trusted |
| 71 | warnings | a program without a logger | the warnings about lost promises go to standard error | the log alone | nobody would see them |
| 72 | transactions | a write in the function that is not sent to the transaction | a warning | nothing | easy to write, and it stays when the transaction fails |
| 73 | writes by name | a number for a `String` field without a datatype | refused | sent, as core | the field could not be read again |
| 74 | transactions | a future that is dropped | the query makes the transaction fail; a commit is unknown; a rollback can be called again, with the state `Ending` until then; a dropped function and a transaction nobody holds are rolled back by a task of Tokio | say nothing of it | dropping a future is how Rust cancels |
| 75 | transactions | a query that was started and is not polled | whoever ends the transaction goes on with it, so nothing waits for ever | refuse the commit | the query counts, as its owner still has it |
| 76 | transactions | a query that is not valid, whose error the program catches | not sent, and it ends the transaction, as an answer that does not fit does. A context without a value leaves it open | leave it open in both, as before | as core: the rest would be stored without it |
| 77 | transactions | an unknown commit after one that counted | `Failed`, and the error names both stores | `Unknown` | contract 01516a5 |
| 78 | remote | a context in a query | its node is sent. The value is the one that `with_value` gave, as there is no store of contexts. A property of a context is refused | the name | the server has contexts of its own |
| 79 | contexts | a select about a context without a value | an empty list or `None`; a count is 0, an ask `false` | `null` for a list, as core | the types of the rows. A program that must tell the two apart looks at the context first |
| 80 | writes | the answer of a create or update | `Stored`: `read(\|p\| …)` gives typed values, and it is the JSON as well | a row with an `Option` for every property | only what was written is in it, and this says so |
| 81 | shapes | patterns from data | at most 10,000 bytes, 500 alternatives, 50 groups in each other, 5 that look around; a chain of `extends` has at most 100 shapes | no limit | the engine overflows the stack, which ends the process |
| 82 ⚠ | catalogs | they stay in memory | one that is refused no longer does; one that is made takes about 1 KB for each property, for good | a way to drop one | queries hold plain references to its shapes. Freeing one safely needs counted references in every path and shape, a change of the whole API |
| 83 | shapes | `min_length` or `pattern` on a number, `min_inclusive` on a text | an error of the shape | ignored, as core | it was never checked |
| 84 | delete | an answer without any of the nodes to delete | an error. Others next to them are fine: they belonged to them | accept it | it answers another query |
| 85 | remote | a server on this machine | no proxy | what the environment says | a proxy cannot reach it |
| 86 | remote | the user of a request in a transaction, where one future goes on with the query of another | the function for the user token is asked in the future of the query itself. When that was dropped, the query is not sent | ask where the request is made | the token of one user went out with the query of another. Without a token the program would act with its own rights |
| 87 | transactions | the rollback after a dropped future | for no user | keep the token | a proof is good for one request, and nobody is there to make one. A server that refuses it lets the transaction expire |
| 88 | transactions | taken back, and a store without transactions keeps a write | `Failed`; `rollback()` is still `Ok` | `RolledBack`, as core | the rule for libraries of contract 1.10.6 |
| 89 | transactions | one inside the function of another | independent, with a warning | refuse it | `begin()` gives no error, and a second storage may be meant. A `Transaction` itself has no `begin` |
| 90 | remote | a user token or proof with letters outside ASCII or white space around it | not sent, as when there is none, with a warning | send it as it is | it would arrive as another. White space around the token of the program is dropped, as the contract says |
| 91 | writes | a create with an id of its own, answered with another | an error in every dataset, as for an update; the write was carried out | accept it | it is about another node |
| 92 | dates | a moment for a property that holds days, `birthDate = 2020-01-01T10:00Z` | refused, in data and in comparisons; midnight UTC is that day | cut the time off, as core | the caller has two facts and one would be lost |
| 93 | shapes | which prefixes count in a path that is stored | those that are loaded, then the well-known ones the library brings (`rdf`, `rdfs`, `owl`, `sh`, `xsd`) | loaded ones only | they are written that way in declarations, and mean one thing |
| 94 | contexts | what the error for a context without a value is | `UnresolvedContextError`, with `context()` and the words of core | an error of the dataset | the program can ask for a login |
| 95 | shapes | `language_in` and `unique_lang` on a property that is no text | an error of the shape | recorded | they could never hold |
| 96 | routing | core says `rolledBack` where a store without transactions keeps a write | `Failed`, which the cases state as `library` since 1.10.6 | as core | the write is still there |
| 97 | contract | the 82 cases for the sync of ontologies, which came later | listed as `later` in `FEATURES.md` until the sync was there; the word is gone with it | leave them out in silence | nobody should have taken them for done |
| 98 | sync | an IRI that no store takes, `https://example.org/not one`, in a shape | refused before the delete of its task is sent | found by the store, after the delete | the shape would be gone |
| 99 | catalogs | a shape extends one that the catalog lacks | it has its own properties, a warning in the log, and the store of that parent | refused, as before | contract 1.10.5 routes such shapes |
| 100 | ontology sync | who reads Turtle | `oxttl`, of the Oxigraph project, behind the feature `ontology-sync`, which is off by default | a reader of our own; the feature on by default | it passes the cases, is maintained, and brings some ten small crates that most programs do not need |
| 101 | ontology sync | `oxttl` gives nodes without a name labels at random, and the triples of a list in another order than core | labels are numbered over all files. The order stays, and the one case with a list is compared as a set of lines | sort like core | SPEC allows it, and it is the same graph |
| 102 | ontology sync | a graph in braces in a data file, which core reads by dropping the triples | refused, and the package is left out with a warning | drop them | nothing should be lost without a word, and SPEC allows it |
| 103 | ontology sync | when a store is tried | once for each store and prepared sync, and only before a write | keep it for the whole program | nothing is global, and an unchanged second run sends nothing of it |
| 104 | ontology sync | the name of the graph of a package | from the base IRI that its shapes have, and the usual one without shapes. Two packages with one graph are an error | the usual one always | shape graphs are named so. Two packages would replace each other in each run |
| 105 | ontology sync | `.packages([…])` with a package without ontologies | nothing to do | an error, as for shapes (decision 64) | a case of the contract wants it |
| 106 | ontology sync | `.packages([…])` with `.drop_unregistered()` | drops nothing | an error, as for shapes | a case of the contract wants it |
| 107 | ontology sync | the superclasses that core also keeps in memory after a sync | not kept | the same | core needs them for its store in memory, which is not here |
| 108 | ontology sync | the file of the words of Linked | a copy in `linked-core/data`, and a test that it is that of the contract | include it from the contract | the crate has to hold it when it is published |
| 109 | ontology sync | case `failures/no-method` | the three reads that come before the first graph query are allowed there | a method that says whether a dataset takes graph queries | here every dataset has the method, and it refuses |
| 110 | contract | `catalogs.decode/contradictions` | not applicable: it is about reading DSL-JSON, and nothing here does. The suite names it and `FEATURES.md` counts it | leave it out in silence | the contract asks it of libraries that decode |
| 111 | remote | a write that may have been carried out | `outcome_unknown()` on `RemoteDatasetError` and on `ExecError`, and the message says it. Never for a read | count it as `is_unreachable()` | a gateway that answers 504 was reached, and a program that sends again stores twice |
| 112 | shapes, ontologies | one package for a crate, when it is not the name of the crate | `linked_core::package!("…")` in the root of the crate, for both; a declaration can say another. Elsewhere than in the root it does not compile | `[package.metadata]` in `Cargo.toml`, a variable in `build.rs`; only `#[ontology(package = …)]` in the README | the compiler sees it, and nothing has to be read or rebuilt by hand |
| 113 | contexts | a select with `for_all` of a context without a value | it runs and gives an empty list, and nothing is sent; `to_json()` refuses it. `Context::has_value()` tells it from a select without a match | an error, as before | SPEC 15, and the other libraries |
| 114 | contexts | a write, count or question that needs the value of a context | always `UnresolvedContextError`, also for `remove(…)` and a count after `for_all`, which were an `ExecError::Query` | two kinds of error | one thing to test for, and the README already said so |
| 115 | contexts | a store of your own that finds a context without a value | it gives `UnresolvedContextError::new(name)`; the library answers as above and a transaction goes on | only `RemoteDataset` could do it | `routing.transactions/unset-context` |
| 116 | remote | opening or taking back a transaction without an answer | `outcome_unknown()` is false | true, as before | the contract names the calls that store something, and these do not |
| 117 | ontology sync | the statement of a trial is refused | the two graphs go and nothing is taken back. With an unknown outcome it is taken back first, and the graphs stay when that fails, so that the next trial finds it | the graphs stay, as in core | contract 1.10.7 |
| 118 | contract | four more cases of `catalogs.decode` | not applicable, as decision 110. Since 1.11.0 it is 17 of its 22 cases | | they are texts to read |
| 119 | targets | an empty list | `for_all([])` is nobody and `.all()` is everyone. On a write `for_all()` has no argument | `for_all(())` for everyone, as before | contract 1.11.0; a list that happens to be empty must not reach every node |
| 120 | errors | a write without a clear answer | `ExecError::Unknown`, and a transaction that may have left something gives `TransactionError::Unknown` with the text of the function's own error | the function's own error | `outcome_unknown()` must tell, whatever the function returned |
| 121 | dataset | who knows that a write may have happened | `may_have_happened` finds a `RemoteDatasetError` also as the cause of another error; a dataset can write its own | `false` unless written | a dataset that wraps another must not lose it |
| 122 | names | quantifiers without a condition | `some_exist()` and `none_exist()` | `some(())`; an optional argument | a method has one signature in Rust, and these read as what they ask |
| 123 | names | `match` is a keyword | `match_(condition)`, `match_all()`, and `match_shape(shape)` for a shape known at run time | `find`, `nodes` | who knows core finds it, as with `where_` |
| 124 | answers | two values of a select under one key | written as in core, refused when sent, with `.named(…)` as the fix | sent | one of them would be lost, and the types would read the wrong one |
| 125 | outer nodes | which form they have | the closure uses the parameter of the outer one: handles are borrowed where they are used, so there is no `clone` and no lifetime to write. A path knows the scope it starts in, and `encode.rs` counts the steps | named scopes; a second parameter | it reads as in core |
| 126 | outer nodes | as a field of a sub-select | one literal or a computed value, else refused; a path of a finished or other query is refused | | contract 1.11.0 |
| 127 | field sets | two sub-selects of one relation with different paging | refused when merged | the first counts | what is dropped would not show |
| 128 | shared names | core's `.as("x")` and `.matches(…)` | `shared_as("x")` and `shared_with(&path)`, and `shared("friends.hobby", "x")` in a list of names. Refused where the wire has no place for the name | `as_`, `matches` | those are the cast and the regular expression here; Python and PHP have the same names |
| 129 | literals | a datatype that the library does not know | `TypedLiteral`, for the property and for values. A `String` property with `datatype = …` reads the text alone | a tuple; a number | the text stays as it is, so no digit and no zero gets lost |
| 130 | literals | types of an application | `#[derive(Literal)]` with `Display` and `FromStr` | a trait with methods to write; functions given to `register` | the two traits that Rust has for it already |
| 131 | literals | a stored text that the type cannot read | that value is `Err(TypedLiteral)`, and the rest of the answer is read | the whole read fails | one bad literal in a store must not hide all others |
| 132 | extensions | how users add methods | an `Extension` in a static, and a trait of their own over `OneValue<T>` or `Operand<T>`. A call checks the name of its function | methods found at run time by name | the compiler checks receiver and arguments, completion shows them, and no step of registration can be forgotten |
| 133 | extensions | comparisons of a type whose `equals` is replaced | `equals` of one value calls the function; `not_equals`, `one_of` and `equals` on several values are refused, with `!a.equals(b)` or `some` as the fix | plain comparisons of the text, as core | the same word would mean two things |
| 134 | transactions | a function sends a write without `exec_on(&tx)` | a warning in the log more than core has; the suite expects just that one | silence | it stays when the transaction is taken back |
| 135 | extensions | a call in a create | refused | written, as core | SPEC: a create has values only |
| 136 | minus | `Article::match_all()` as a path | refused, with `some_exist()` as the fix | core's path | SPEC has no such form |
| 137 | registry | a shape that widens its parent | not registered, and refused in Turtle, in a hash and in every sync, with the names of shape and property. Registration is the first moment, as a macro sees one struct at a time | a compile error; only `check()` and queries, as before | what is published must hold. SPEC 2 |
| 138 | answers | `label()` of a node, which core gives no least number | `Option<String>`, on every path. All other properties of the built-in shapes are optional or lists already | required, as before | one node without a label failed the whole read |
| 139 | upsert | a computed value | written and sent, as in core, and the server refuses it; the README says so | refused here | core refuses it where the store turns it into SPARQL, not when it is written |

### Beyond core

Core's builder refuses these or fails on them. Its `fromJSON` reads what this library writes and writes the same bytes again.

- `condition & quantifier` and `condition | quantifier`.
- A property of a context in a list, `one_of((user.name(), "z", p.hobby()))`, and arithmetic with a count in front, `p.friends().size() + 1`.
- A filter on the values of a literal property: `p.nick_names().where_(|n| n.equals("x"))`.
- A property of nodes and literals compared with a literal: `p.sources().literal().equals("x")`.

### Found in core and in the contract

Run with core of contract 1.11.0. What was fixed before is not listed.

- An unnamed value of an outer node next to a property with the same label, or two computed values without a name, share one key in the answer: `p.friends.select(f => [f.name, p.name])` answers one `name`. The JSON is the same here, but it is not sent (decision 124).
- Where an extension replaces `equals`, core still writes `=` for `equals` on several values, and the plain `!=` and `IN` for `neq` and `oneOf`. Refused here (decision 133).
- A shared name on a sort key, in `minus`, in a count, in a computed value or on an outer path of a sub-select is dropped in silence. Refused here (decision 128).
- `minus(p => Article.match())` writes a path with `Shape.$match`, which is not in SPEC, and a create that calls an extension is written without `requires`. Both are refused here.
- `match(Person)` names a shape by its label, and a reader refuses a label that two of its shapes have. The reference server knows a `Person` of its own, so an app with a shape of that name gets "Invalid query" with status 400 there, and nothing tells why.
- A filter in a nested field set, `[{friends: FieldSet.for(Person, (p) => [p.friends.where(…).name])}]`, is written with `"whereIndex":2`, the segment `name`; it is on 1. SPEC lists it under "What a library may refuse", and it is refused here.

### Known limits

- An `xsd:decimal` is an `f64` here, so an answer keeps about 15 digits of it.
- An answer with a number that no `f64` holds, `1e400`, is refused with its place in the text and not with the name of its field.
- A property of a context cannot be sent through a data server: the server knows its own contexts only.
- A pattern that repeats a part that can be empty inside another repeat is refused (decision 35). Of 66,428 random patterns with nested repeats, 35,783 are refused, and none of the others ran away on seven short texts under a limit of 600 MB.
- A pattern such as `(a+)+$` takes exponential time on a value that does not fit, as it does in JavaScript. The engine has no limit of steps to stop it.
- With the flag `i` and one of `u` and `v`, a property class that is about case, such as `\p{Lu}`, takes the listed characters only; JavaScript takes their other case too, so data that core accepts can be refused. `[A-Z]`, `\w` and `\p{L}` are right.
- With the flag `i`, a pattern that refers back to a group compares by the case folding of the engine (decision 34), so it can accept a few characters that core refuses.
- Queries nest at most `MAX_DEPTH` levels (decision 26), measured on a stack of 2 MB.

### Left for later

- A way to drop a shape catalog (decision 82).
- A sync of whole graphs without `async`. What it sends next depends on each answer; a dataset whose futures are ready at once does it.
- Names for publishing on crates.io (`publish = false` now).

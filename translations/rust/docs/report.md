# Rust: queries and shapes

## PR

**Shapes and queries on linked data in Rust, as DSL-JSON**

`translations/rust` holds a library in which you declare shapes as structs and write queries that the compiler checks. They become the same JSON, byte for byte, as the queries of `@_linked/core`.

```rust
#[derive(Shape)]
#[shape(target_class = "https://example.org/Person")]
struct Person {
    #[property(path = "https://example.org/name")]
    name: String,
    #[property(path = "https://example.org/friends")]
    friends: Vec<Person>,
}

let json = Person::select(|p| (p.name(), p.friends().name()))
    .filter(|p| p.name().eq("Semmy") & p.friends().any(|f| f.name().eq("Moa")))
    .to_json()?;
```

- Everything core can ask or write: selects, sub-selects, computed fields, grouping, counts, creates, updates, upserts, deletes, triples, named graphs, field sets, contexts, and shapes known only at run time.
- Shapes as data: list the registered shapes and find them by IRI, class or package; write them as SHACL in Turtle; sync them to a store, which writes only those whose hash changed. Sync works through the one trait that sends queries, or step by step without `async`; no runtime is forced on you.
- One crate to add, with one dependency besides its derive (`regress`, for patterns with the rules of JavaScript). No `unsafe`. Rust 1.88 or later.
- All 1,349 cases of contract 1.10.4 are covered, queries and shapes; one of them holds a string that Rust cannot. `FEATURES.md` has the list.
- Three things differ from TypeScript on purpose. A second `.filter()` adds a condition, where core replaces the first. Any other second target of an update or delete is refused. And what core would lose without a word, such as a filter in some places, is an error that says how to write it instead.
- Not in this change: an HTTP client and typed answers.

To try it: `cd translations/rust && cargo test --all-features`.

## Details

### Results

| | |
| --- | --- |
| Contract | 1.10.4, digest pinned in `contract.lock.json` |
| Query cases with JSON | 1,007: 1,006 identical, 1 not expressible (`values.strings/lone-surrogate`: a Rust string is valid Unicode) |
| Refused query cases | 167: 119 errors of `to_json()`, 46 do not compile, 2 are allowed (`where.quantifier-logic/condition-first`, `condition-first-or`, rule K-g 4) |
| Shapes cases | 175: 158 identical, 17 refused (16 at run time, 1 does not compile) |
| Features | 104 of 104 |
| Shape metadata | identical for every shape in `shapes.json` and `shapes-layer.json` |

Besides the corpus, an independent reviewer wrote 262 queries and shape checks against shapes of their own. 207 give the bytes of core, 19 are refused by both, and 16 do not compile here. 10 are refused here only: a count as an operand, a filter or an empty name that core would lose, empty ids, a fractional `order`. 8 are what core's builder cannot express, listed below, and 2 clear a required property, which core writes for `undefined` and refuses for `null`. None gives other bytes than core. Two of them name a node by a string that is no IRI, `"x"`, which is refused now; they are counted as written with `iri("x")`.

Patterns were compared with JavaScript on 20,000 random expressions and 240,000 texts, with the characters where the flag `i` is peculiar. A second comparison tried every pair of 43 parts such as `\w`, `[^\W]` and `\b` with the flags `i`, `u`, `iu` and `iv` on 423 texts. Besides the limits named below it left a lookbehind of `\W` together with `\B`, which misses a match before a character above U+FFFF.

The shapes layer was compared with core on 43,000 random shapes with odd values (empty and non-ASCII texts, IRIs that Turtle cannot shorten, large and negative numbers, nested paths): Turtle, generated constraints and hash were equal, or both refused. That found two mistakes, now fixed: of two properties with one label the first counts, and an empty IRI is written where core writes it. A sync of four declared shapes against a store with changed, unchanged and orphaned shapes sent the same queries as core; the built-in shapes come in the order of the contract, which core only has when its modules are loaded in that order.

### How it is built

- `linked-core-derive` turns a struct into a `ShapeMeta` and a typed handle, `PersonFields`, with a method for each property. Handles dereference to those of the shape they extend, which gives inheritance, and at the end to `Node`.
- Handles build a small tree (`ast.rs`), and `encode.rs` is the one place that writes conditions and expressions. A mistake that is found while building goes into the tree and comes out of `to_json()`.
- `ShapeData` is a shape as plain data, made from a declaration or by hand. `ShapeData::to_node` is the one description of a shape as nodes: the Turtle, the hash and the create query are all written from it.
- `sync.rs` has no input or output of its own. `SyncPlan` says what to read and takes the answers; `tasks` and `run` are the loop over it for a `Dataset`.
- The SHA-256 is our own (`sha256.rs`, tested with the published vectors).

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | shapes | struct as data or as declaration | a declaration, never filled | instances with values | answers are not in scope, and partial answers do not fit a full struct |
| 2 | names | `where` and `for` are keywords | `filter`, `for_node`, `for_nodes`, `for_all` | `where_`, `r#for` | the words of iterators; no escapes in code |
| 3 | errors | builders that can fail | builders never fail; `to_json()` tells | `Result` at each step | chains stay readable, all mistakes at once |
| 4 | registry | no code runs on import | `registry::register::<T>()` at the start; brings what the shape needs | `inventory`, `linkme`; registering a shape when a query uses it | linker sections fail silently on some targets; registration by use would make the bytes depend on which query ran first |
| 5 | registry | a condition on a relation with a `class` is written with or without a cast, as the class has a registered shape or not | refused while no shape of the class is known; `registry::class_without_shape` says that there is none | as core, in silence | forgetting to register must not change the bytes |
| 6 | dates | no date crate in the standard library | small `DateTime` and `Date`; `chrono` and `time` as features | force one | the library stays light |
| 7 | patterns | JavaScript patterns in validation | `regress` | `regex`, no look-around | another engine would refuse other values than core |
| 8 | order of conditions | `condition & quantifier` | works; the quantifier is written first | compile error | rule K-g 4 |
| 9 ⚠ | filter inside a path | core drops it in conditions, counts of conditions and computed values | refused, with the fix in the message | write what core writes | a lost filter gives wrong answers (K-g 2) |
| 10 | count in an update | core writes the path in place of the count | refused | core's bytes | the stored value would be wrong (K-g 1) |
| 11 | nested field sets | core drops computed values, counts, sub-selects and names, and misplaces a filter | refused, with a sub-select as the fix | core's bytes | K-g 1 and 2 |
| 12 | merged field sets | core keeps one computed value or sub-select per path and drops the others | refused when what is dropped differs | core's bytes | K-g 2 |
| 13 | set and add at once | an object cannot have both in core | refused | the last wins | silent loss of data |
| 14 | boolean property alone | `filter(\|p\| p.retired())` | does not compile; the message says `.eq(true)` | written as `retired = true` | core refuses it, and the contract asks to |
| 15 | ids | prefixes | an `Iri` is written as given; a string has to be a whole IRI, and one without a scheme or with a registered prefix is refused, in every place that takes an id; `prefixed()` expands | expand strings in targets, as core | nobody means `ex:moa` as an id once the prefix is registered |
| 16 | reserved names | a property called `filter` or `count` hides the method | an error of the derive; `label` keeps the name on the wire, `hides_method` accepts it | the property wins in silence | the mistake shows far from its cause |
| 17 | compiler | oldest version | 1.88 | 1.85 for the library alone | the tests run on it with all features |
| 18 | compiler messages | they differ between versions | tested on one, 1.97.0 | on all | a new compiler must not break the build |
| 19 ⚠ | filters | a second `.filter()` | adds, joined with and, written as core writes one `a.and(b)` | replaces, as core | what users of iterators and diesel expect; a lost filter is worst on a delete. The case of the contract about replacing is written as the query that results |
| 20 ⚠ | update, upsert, delete | two targets: a condition and a node, two nodes, a node and all | refused, whichever comes first; two conditions add up | the last wins, as core | the one that is dropped could change or delete far more |
| 21 | names | a property or field called `0` or `12` | refused | written | JavaScript moves such keys to the front of an object, so core cannot write the same bytes |
| 22 | sync | async or blocking | a plan that sends nothing, and a thin async loop on it | a second, blocking trait | one trait to implement, and no runtime is forced |
| 23 | sync | an answer that is no list of rows | an error, and nothing is written | taken as empty | it would rewrite the whole store, and an error page of a proxy must not count as one |
| 24 | sync | orphans | stay unless asked; asking it of the sync of one shape is refused | silently ignored | deleting is explicit |
| 25 | patterns | which text matches | as JavaScript does without the `u` flag, on UTF-16 | on characters | equal answers in all libraries |
| 26 ⚠ | depth | a query that nests without end overflows the stack | refused beyond `MAX_DEPTH`, 256 levels, and 100,000 operations | iterative code everywhere | an error in place of a crash, on a thread of 2 MB in a debug build; lists of values have no limit |
| 27 | counts | a count after a property, `m.count() + m.scores().count()`, is lost in core | refused; the count goes first | core's bytes | K-g 1 |
| 28 | registry | two shapes with one IRI | an error that names both types, when registering, syncing and writing Turtle | the first or the last wins | a sync would replace one by the other |
| 29 | registry | a cast to a shape for the class that is not registered | refused | written with the cast | the bytes would change when the shape is registered |
| 30 | sync | nothing registered but the built-in shapes | an error | an empty sync | it is a forgotten `register`, and with orphans it would delete all |
| 31 | contexts | core resolves a context at the call, or in `remove` when serialized | a context is a value: a query keeps the one it was given | a global store | the cases about later changes are written with the context that results; requests cannot mix |
| 32 | transactions | a step after `in_transaction` loses the transaction in core | there is none: it is the last step | an error at run time | seen while typing |
| 33 | public types | adding to them later | data and enums are `#[non_exhaustive]`; traits that are only for use are sealed | open | room for the next contract |
| 34 | patterns | the engine folds cases by Unicode; JavaScript compares upper case | the pattern is written out, `[kK]`, before it is compiled | another engine | a pattern that refers back to a group, `\1`, keeps the folding of the engine: with `i` it takes the Kelvin sign for `k` |
| 35 ⚠ | patterns | `regress` loops without end on a repeat of a part that can be empty inside another repeat: `(?:(?:b\|)?)*Q` with the value `b` takes all memory; 0.12 does too | refused when the shape is checked, also where the engine would have ended | a step limit, which the engine does not have | the value comes from users, and one could stop the process. Core accepts these patterns |
| 36 | contexts | `user.friends().count()`, and `max()` and `min()` of several values: core writes the path without the context, so it counts for each node found | refused | core's bytes | K-g 1 |
| 37 | depth | a function that calls itself inside closures, `any` in `any`, fills the stack before anything is built | closures of queries nest `MAX_DEPTH` deep, counted for each thread; the next one is not called | leave it | the same error as for other deep input |
| 38 ⚠ | conditions | a path of an outer node inside `any`, `all` or `none` is read off the member (`where.quantifiers/outer-path`), so an update or a delete touches other nodes than it says | core's bytes in a select, with a warning in the README; refused in the condition of an update or a delete, also at run time shapes and at any depth | core's bytes everywhere | a wrong delete cannot be undone. Every closure's node has a number that its paths carry until the query is written |
| 39 | selections | two fields with one name in the result, `(p.name().named("x"), p.age().named("x"))`, or a name that another field has as its property: one value is lost | refused, naming both; the same property twice without a name stays, as in `select.fields/duplicate` | leave it | K-g 2: core's named fields are the keys of an object, which cannot repeat |
| 40 | contexts | a property of a context without a value, `user.name()` | refused, as in core | written by name | the receiver knows neither the node nor its shape |
| 41 | sync | only the built-in shapes are registered | refused with `Orphans::All` alone, which would delete every other shape; the other scopes delete nothing and do what core does | refuse every sync | the same rule in every library |
| 42 | graphs | the contract writes `text` before `mediaType` when the caller does | `Content::turtle(…).text_first()` | not expressible | every envelope of the contract can be made |
| 43 | patterns | with `i` and `u`, the engine leaves U+017F and U+212A out of `\w`, and with `v` folds nothing beyond ASCII | `\w`, `\W`, `\b` and `\B` are written out, and `v` is compiled with `u` | another engine | the same data as core |

### Beyond core

Core's builder refuses these or fails on them. Its `fromJSON` reads what this library writes and writes the same bytes again.

- `condition & quantifier` and `condition | quantifier`.
- A property where core takes literals or computed values only: `is_in((user.name(), "z", p.hobby()))`, `concat((p.name(), "a"))`, `contains(p.hobby())`, `m.count() + 1 - m.rating()`, and a count among them, `is_in((p.friends().count(), 1))`.
- Two counts compared: `p.friends().count().gt(p.nick_names().count())`.
- A filter on the values of a literal property: `p.nick_names().filter(|n| n.eq("x"))`.
- A cast after a filter or below another multi-valued relation: `p.friends().pets().cast::<Dog>()`.
- A property of nodes and literals compared with a literal: `p.sources().literal().eq("x")`.

### Found in core and in the contract

- `Article.update((a) => ({wordCount: a.wordCount.plus(a.sections.size())}))` writes `["+",{"@path":"wordCount"},{"@path":"sections"}]`: the count is gone. In a condition it is written.
- `fromJSON` cannot read `{"@path":"isRealPerson"}` as a condition ("Property '@path' not found"), which core writes for `p.isRealPerson.not()` and which `where.logic/boolean-property-not` and `boolean-property-or` record.
- `p.friends.pets.as(Dog).some(…)` and `p.pluralTestProp.where(…).pets.as(Dog)` fail with "Cannot read properties of null (reading 'getLeastSpecificShape')".
- `FieldSet.for(Person, [{friends: FieldSet.for(Person, (p) => [p.friends.where(…).name])}])` writes `"whereIndex":2`, the segment `name`; the filter is on 1. Computed values, counts, sub-selects and names in the inner set are dropped. Both are refused here.
- `FieldSet.merge` and `.add` tell fields apart by path, so of `name.strlen()` and `name.ucase()`, or of two sub-selects on `friends`, the second is dropped.
- Computed fields leave `as(Dog)` out of the path (`expr.fields/cast`), conditions keep it (`where.cast/computed`).
- `select.size/label`: the label given with `.size().as('howMany')` is dropped.
- A context path of two steps, `user.bestFriend.name`, is written as `"@path":"name"`.
- SPEC says of a node comparison that it takes "a path"; core refuses `p.bestFriend.equals(p)` and takes paths in `oneOf` only.
- `fixtures.counts/count-by-context-subject` needs the context `user` to be `p3`, which the case does not say.
- A property with `pattern: /x/i` is synced as `sh:pattern "x"` without `sh:flags`, so the store has a stricter rule than the declaration. The contract records it, and this library writes the same.

### Known limits

- A property of a context, `user.name()`, is looked up by the reader of core on the shape of the query, not on that of the context, so a server may refuse the query or read another property when the two differ. The README says so.
- A pattern that repeats a part that can be empty inside another repeat is refused (decision 35). Of 66,428 random patterns with nested repeats, 35,783 are refused, and none of the others ran away on seven short texts under a limit of 600 MB.
- A pattern such as `(a+)+$` takes exponential time on a value that does not fit, as it does in JavaScript. The engine has no limit of steps to stop it.
- With the flag `i` and one of `u` and `v`, a property class that is about case, such as `\p{Lu}`, takes the listed characters only; JavaScript takes their other case too, so data that core accepts can be refused. `[A-Z]`, `\w` and `\p{L}` are right.
- With the flag `i`, a pattern that refers back to a group compares by the case folding of the engine (decision 34), so it can accept a few characters that core refuses.
- Queries nest at most `MAX_DEPTH` levels (decision 26), measured on a stack of 2 MB.

### Left for later

- Typed answers, and names for publishing on crates.io (`publish = false` now).

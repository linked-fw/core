# Rust: the query layer

## PR

**Queries on linked data in Rust, as DSL-JSON**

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

- Everything core can say: selects, sub-selects, computed fields, grouping, counts, creates, updates, upserts, deletes, triples, named graphs, field sets, contexts, and shapes known only at run time.
- One crate to add, with one dependency besides its derive (`regress`, for patterns with the rules of JavaScript). No `unsafe`. Rust 1.88 or later.
- All 1,075 cases of the contract are covered; one of them holds a string that Rust cannot. `FEATURES.md` has the list.
- Not in this change: listing shapes as Turtle and syncing them to a store, sending queries over HTTP, and typed answers.

To try it: `cd translations/rust && cargo test --all-features`.

## Details

### Results

| | |
| --- | --- |
| Contract | 1.10.0, digest pinned in `contract.lock.json` |
| Cases with JSON | 923: 922 identical, 1 not expressible (`values.strings/lone-surrogate`: a Rust string is valid Unicode) |
| Refused cases | 152: 103 errors of `to_json()`, 47 do not compile, 2 are allowed (`where.quantifier-logic/condition-first`, `condition-first-or`, rule K-g 4) |
| Features | 87 of 87 |
| Shapes | the metadata of every shape in `shapes.json` is identical |

Besides the corpus, more than 130 queries that combine features were run against core. Core and this library give the same bytes or both refuse in all but the queries of the two sections below: what is refused here on purpose, and what core's builder cannot express.

### How it is built

- `linked-core-derive` turns a struct into a `ShapeMeta` and a typed handle, `PersonFields`, with a method for each property. Handles dereference to those of the shape they extend, which gives inheritance, and at the end to `Node`.
- Handles build a small tree (`ast.rs`), and `encode.rs` is the one place that writes conditions and expressions. A mistake that is found while building goes into the tree and comes out of `to_json()`.
- `registry` and `Dataset` are ready for the next layer: `registry::shapes()` lists `ShapeMeta`s, `ShapesGraph::iri_for` names the graph, and `NodeShape`/`PropertyShape` can be declared with the derive.

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | shapes | struct as data or as declaration | a declaration, never filled | instances with values | answers are not in scope, and partial answers do not fit a full struct |
| 2 | names | `where` and `for` are keywords | `filter`, `for_node`, `for_nodes`, `for_all` | `where_`, `r#for` | the words of iterators; no escapes in code |
| 3 | errors | builders that can fail | builders never fail; `to_json()` tells | `Result` at each step | chains stay readable, all mistakes at once |
| 4 | registry | no code runs on import | `registry::register::<T>()` at the start; brings what the shape needs | `inventory`, `linkme` | those rely on linker sections, which fail silently on some targets |
| 5 ⚠ | registry | a relation with a `class` compared with a node is written with or without a cast, as the class has a registered shape or not | as core | always one form | the bytes have to be equal; forgetting to register changes them |
| 6 | dates | no date crate in the standard library | small `DateTime` and `Date`; `chrono` and `time` as features | force one | the library stays light |
| 7 | patterns | JavaScript patterns in validation | `regress` | `regex`, no look-around | another engine would refuse other values than core |
| 8 | order of conditions | `condition & quantifier` | works; the quantifier is written first | compile error | rule K-g 4 |
| 9 ⚠ | filter inside a path | core drops it in conditions, counts of conditions and computed values | refused, with the fix in the message | write what core writes | a lost filter gives wrong answers (K-g 2) |
| 10 | count in an update | core writes the path in place of the count | refused | core's bytes | the stored value would be wrong (K-g 1) |
| 11 | nested field sets | core drops computed values, counts, sub-selects and names, and misplaces a filter | refused, with a sub-select as the fix | core's bytes | K-g 1 and 2 |
| 12 | merged field sets | core keeps one computed value or sub-select per path and drops the others | refused when what is dropped differs | core's bytes | K-g 2 |
| 13 | set and add at once | an object cannot have both in core | refused | the last wins | silent loss of data |
| 14 | boolean property alone | `filter(\|p\| p.retired())` | written as `retired = true` | compile error | reads naturally, and core reads it back |
| 15 | ids in data | prefixes | written as given | expanded | rule K-g 1 |
| 16 | reserved names | a property called `filter` or `count` | the property wins; `p.this().count()` is the method | an error | the data decides its names |
| 17 | compiler | oldest version | 1.88 | 1.85 for the library alone | the tests run on it with all features |
| 18 | compiler messages | they differ between versions | tested on one, 1.97.0 | on all | a new compiler must not break the build |

### Beyond core

Core's builder refuses these or fails on them. Its `fromJSON` reads what this library writes and writes the same bytes again.

- `condition & quantifier` and `condition | quantifier`.
- A property where core takes literals or computed values only: `is_in((user.name(), "z", p.hobby()))`, `concat((p.name(), "a"))`, `contains(p.hobby())`, `m.count() + 1 - m.rating()`.
- Two counts compared: `p.friends().count().gt(p.nick_names().count())`.
- A filter on the values of a literal property: `p.nick_names().filter(|n| n.eq("x"))`.
- A cast after a filter or below another multi-valued relation: `p.friends().pets().cast::<Dog>()`.
- A boolean property as a condition of its own, written as `= true`.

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

### Left for later

- The `shapes` layer: `todo` in `FEATURES.md`.
- Moving the pin to contract 1.10.1.
- Typed answers, and names for publishing on crates.io (`publish = false` now).

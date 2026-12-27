# DSL-JSON — the Linked query wire format

> **An introduction, not the specification.** The exact format is the wire contract:
> [`translations/contract/SPEC.md`](../translations/contract/SPEC.md) has every rule and key order,
> `translations/contract/cases/` more than two thousand cases, and
> `translations/contract/schema/dsl-json.schema.json` a schema. They are generated from core or tested
> against it, and where this page says something else, they are right. Build a reader, a writer or a
> library in another language on them. Whoever changes the format in core changes the contract with it:
> `AGENTS.md`, "The wire contract".

DSL-JSON is the representation of a Linked query as plain data. It is the
format queries take when they cross a boundary — process to process, service to service,
or JavaScript to any other language. If you are building an endpoint, a cache, a router, a
non-JS backend, or anything that needs to send, store, or inspect a Linked query, this is
the structure you target.

The wire version is **1.13**. An example here with an older `v` shows a form that version already had;
core writes `"1.13"` in every envelope. Most examples are also run by
`src/tests/dsl-json-spec.test.ts`; change its fixtures with them.

A Linked query exists in three tiers:

| Tier | What it is | Role |
|---|---|---|
| **Builder** | the live, fluent object you construct (`Person.select(...)`, `SelectBuilder`/`CreateBuilder`/`UpdateBuilder`/`DeleteBuilder`) | the in-process working form |
| **DSL-JSON** | a plain, lossless JSON object | **the standardized wire/interop format — the subject of this document** |
| **IR** | a shape-resolved algebra | an *internal* lowering target some stores use (e.g. the built-in SPARQL store). See [intermediate-representation.md](./intermediate-representation.md). |

The builder and the IR are implementation details of the JavaScript runtime. **DSL-JSON is
the contract.** It mirrors the DSL as closely as JSON allows: property *labels* (not IRIs),
filters that read like the `.where(...)` you wrote, and lossless round-tripping back into a
builder.

```ts
import {fromJSON} from '@_linked/core';

const json = query.toJSON();           // builder → DSL-JSON (outbound)
const rebuilt = fromJSON(json);        // DSL-JSON → builder (inbound)
await rebuilt.exec();                  // run it on whatever dataset is configured
```

## Versioning

Every envelope carries a wire-format version under `v`:

```json
{ "v": "1.13", ... }
```

`fromJSON` checks it with `assertWireVersion`: a mismatched **major** is rejected; a missing
`v` is tolerated (treated as the current major). Bump the major only for breaking wire changes.
The current version is 1.13: `{@ctx}` among `subjects` and `@remove`, and the reference for a [context](#context-references-ctx) that has a value.
1.12 added paths of any length on a query context, quantifiers on one, and `{@id, @path}`. 1.11 added paths of the scopes around one (`^.name`), the `match(Shape)` segment,
`sharedAs` (feature `sharedNodes`), literals with their datatype (`@value`/`@type`), and the
functions of query extensions. 1.10 gave the terms read its own kind (a terms read is `kind: "triples_terms"`, and every read goes to
`readQuery`; see [Triples reads](#triples-reads)); 1.9 let a triples read list `objects` or
`predicates` (the terms read, now its own kind); 1.8 carried a quantifier key's relation cast, `pets.as(Dog).some`,
`as(X)` casts in condition and `sortBy` paths as fields carry them, and a `sortBy` filter on any
relation segment; 1.7 added `sortBy` entries for a computed expression and a filtered path, and a quantifier
as the condition of another; 1.6 added the `$type` path segment (see Paths), 1.5 `txId` (see [Transactions](#transactions-txid)), 1.4 triples reads by object and predicate.

## Envelopes

Two families, distinguished structurally:

- **Mutations** carry an `op` discriminator: `"create"`, `"update"`, `"upsert"`, or `"delete"`.
- **Selects** carry no `op`, unless they need a feature beyond the baseline (grouping, `min`,
  `max`): then `"op": "select"` and `"requires": ["groupBy", "max"]`. A reader that predates
  those features and reads envelopes through `fromJSON` has no `"select"` op and refuses the
  envelope instead of answering without them (one that calls `SelectBuilder.fromJSON` directly
  bypasses the `op` and would not notice); a current reader refuses a `requires` entry it does
  not know. A count, an ask, an update, an upsert and a delete carry `requires` only for the query extensions
  they call (`"requires": ["geo"]`).

`limit`/`offset` page over the root subjects, not over result rows: a page is `limit`
subjects after the first `offset`, each with all its values. On a grouped select they count
groups.

`sortBy` (and `groupOrderBy`) never removes a subject or a group, and one without a value for a
key sorts after every one with a value, in both directions, whether the path is direct
(`name`) or nested (`bestFriend.name`). A `sortBy` on a multi-valued or nested path sorts each
subject by its first value in that direction (lowest `ASC`, highest `DESC`), of the values it
has; keys are taken one by one, and ties are broken by the subject IRI when paging.

A `sortBy` entry is a path, `{ "bestFriend.name": "ASC" }`; a path with a filtered segment, written
as a field's is (`where` on segment `whereIndex`; an index that names no segment of the path is
refused, in a field too):
`{ "friends.hobby": { "direction": "ASC", "where": { "name": "Anna" }, "whereIndex": 0 } }`, which
sorts each subject by the hobbies of the friends the filter keeps and keeps the others, last. The
filter may sit further down (`"bestFriend.friends.hobby"` with `"whereIndex": 1`, since 1.8): a
subject without a best friend, or whose best friend has no friend the filter keeps, is kept and
sorts last; or a
computed expression, `{ "value": ["STRLEN", { "@path": "hobby" }], "direction": "DESC" }` (two keys,
so never read as a path; an expression holding an aggregate is refused). A key reads its path on its
own: a filter elsewhere in the select does not narrow it. A reader before 1.7 does not take the two
newer forms. A `where`
holding an aggregate (`[">", ["count", …], 2]`) holds or fails per subject. A store that
answers envelopes itself must sort, filter and page the same way.

`fromJSON(json)` routes on `op` (and throws on an unrecognized `op` rather than silently
treating it as a select). It ignores a member it does not know, so a misspelled filter is lost without
a word: check an envelope you did not write yourself against the schema. Only `v` and `shape` are always present; everything else is optional.

```jsonc
{
  "v": "1.13",
  "shape": "https://linked.cm/shape/core/Person",  // target shape IRI — the routing key
  "fields": [ "name", "hobby" ],                    // projection (see Projection)
  "where":  { "name": "Alice" },                    // filter (see Conditions)
  "limit": 10, "offset": 0,
  "sortBy": [ { "name": "ASC" } ],                  // array — element order is sort precedence
  "subject": "https://ex.org/p1",                   // .for(id) — id, {@ctx}, or omitted
  "subjects": ["https://ex.org/p1"],                // .forAll([...]); .forAll([]) is [] with "nullSubject": nobody
  "one": true,                                      // .one()
  "minusEntries": [ { "shapeId": "https://linked.cm/shape/core/Employee" } ],  // .minus(Employee)
  "nullSubject": true                               // .for(null), .forAll([]) — resolves to no results
}
```

### Grouped selects

A grouped select (`.groupBy(…)`, see the README) is a select envelope with `op`/`requires`, its
fields in object form (every field named), and three more keys:

```jsonc
{
  "v": "1.2", "op": "select", "requires": ["groupBy", "max"],
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    { "bestFriend": { "customKey": "friend" } },               // a key
    { "customKey": "last", "value": ["max", { "@path": "birthDate" }] },  // an aggregate
    { "customKey": "n", "value": ["count", { "@path": "" }] }  // Expr.count(): the members
  ],
  "where": { "hobby": "Reading" },                             // filters the members
  "groupBy": ["friend"],                                       // key fields, by name
  "having": [">", ["count", { "@path": "" }], 1],              // filters the groups
  "groupOrderBy": [ { "field": "last", "direction": "DESC" } ]
}
```

A grouped envelope cannot also carry `sortBy`, `subject`, `one` or `nullSubject`.
Aggregates are computed fields: `["count", x]` (a count always counts distinct values),
`["min", x]`, `["max", x]`. `.size()` on a relation stays `{ "<path>": { "aggregation": "count" } }`,
with `where` and `whereIndex` when it counts a filtered relation;
any other `aggregation` value is refused.

Members without the value are left out of an aggregate, except of `["count", {"@path": ""}]`, which counts
the members. With no value at all a count is 0 and `min` and `max` are `null`. An envelope may also hold
`["sum", x]` and `["avg", x]`, which are `null` then too: they take each value once for a member and the path
to it, so a value that two members reach is in the sum twice.

In a condition or a computed value a count is the S-expr `["count", {"@path": "friends"}]`, for each
row's own node: `"where": [">", ["count", {"@path": "friends"}], 1]`. It may stand in the `where` of
a select, count, ask, update or delete, and in a quantifier's condition. It has no form for a
filtered relation there.

A comparison with a missing value is false, and its `not` is true: a reader keeps the nodes without
a hobby for `{"not": {"hobby": "Chess"}}`, and `every` fails for a member without the value.

## Paths

A **path** is a dotted string of property labels: `"name"`, `"bestFriend.name"`,
`"friends.friends.name"`. It holds no calls: `name.strlen()` is a computed value,
`["STRLEN", {"@path": "name"}]`.

A path is written **bare** wherever its slot can only be a path:

- a **condition key** — `{ "name": "Alice" }`
- a **projection field** — `"friends.friends.name"`

A path is **wrapped** as `{ "@path": "a.b.c" }` only in **operand / value** slots, where a bare
string would otherwise be a **literal** (see Values). The `@`-sigil on the wrapper (and on every
other value-tag) is what frees property labels: a property literally named `path`, `id`, `date`,
`list`, … never collides with a value-tag, because the tags are `@path` / `@id` / `@date` / … (see
Reserved words).

The **empty path** `""` is the subject itself. `"sortBy": [ { "": "ASC" } ]` orders by the
subject IRI (`.orderBy((p) => p)`), and `{ "@path": "" }` is the subject as an operand:
`[">", ["STR", { "@path": "" }], "https://ex.org/p2"]` is `.where((p) => p.str().gt(…))`, the
cursor of a list paged by subject.

**`$`-prefixed segments are facts about the node, not shape fields** (version 1.6). `$type` is the
node's `rdf:type` values: multi-valued IRI nodes, each answered as `{id}` like any relation. It
resolves the same on every shape, never against a property of the shape, and may end a
path or sit inside one:

```jsonc
"fields": ["name", "$type", "bestFriend.$type"]          // t.$type(), t.bestFriend.$type()
"fields": [{ "$type": { "customKey": "kind" } },          // a group key: one group per type
           { "customKey": "n", "value": ["count", { "@path": "" }] }], "groupBy": ["kind"]
"where":  { "$type": { "@id": "https://ex.org/Robot" } }  // some type is Robot (implicit some)
"where":  { "$type.none": { "": { "@id": "https://ex.org/Robot" } } }
"sortBy": [ { "$type": "ASC" } ]
```

The types are whatever the store answers for `rdf:type`: on a store that infers classes, the
stored and the inferred ones. A node with two types is in two groups of a `groupBy` on `$type`.
A reader before 1.6 does not know the segment and refuses the path. `$graph` is reserved for a
node's named graphs.

A path that crosses a **plural** relation in a condition is an **implicit `some`** (existential):
`{ "friends.name": "Moa" }` means *"has some friend named Moa"*. Use an explicit quantifier for
compound predicates or for `every`/`none` (see Conditions).

A path segment may also **narrow type** with `as(<ShapeLabel>)`, mirroring the DSL's `.as(Dog)`:
`"pets.as(Dog).guardDogLevel"`. The shape is given by its short **label**, not its IRI, to keep
the path readable. (This is the one place an argument-bearing call rides inside a path string;
it is allowed because a cast is a path operation. The same inline `as(...)` form is used in a
projection key — `{ "pets.as(Dog)": ["guardDogLevel"] }` — and, since 1.8, in condition and `sortBy`
paths and at the end of a quantifier's relation, `{ "pets.as(Dog).some": { "guardDogLevel": 2 } }`.)
An unknown shape label is refused.

**A path of a scope around this one** starts with `^`, one per scope out (version 1.11). A scope is
the select, a nested select, a relation's `where` or a quantifier's condition; `^` alone is that
scope's node.

```jsonc
// p.friends.where((f) => f.hobby.equals(p.hobby))
{ "friends": { "where": { "hobby": { "@path": "^.hobby" } } } }
// p.friends.where((f) => f.bestFriend.equals(p))
{ "friends": { "where": { "bestFriend": { "@path": "^" } } } }
```

In a condition key it is written the same: `{ "^.name": "Moa" }`. A `^` past the outermost select
is refused.

**`match(<ShapeLabel>)`** is every node of a shape, a set in the place of a relation (version 1.11;
`Shape.match(…)` in the DSL). It follows no property; its `where` says which nodes fit the row:

```jsonc
{ "match(Event)": { "as": "events", "where": { "date": { "@path": "^.birthDate" } }, "fields": ["title"] } }
"where": { "match(Event).some": { "date": { "@path": "^.birthDate" } } }
```

An unknown shape label is refused, and so is one that two registered shapes have.

## Projection (`fields`)

`fields` is an array; an **omitted** `fields` is the `select()` default. Each array entry is one
of exactly three shapes — a **string** leaf path, a **relation-keyed** object, or a **computed**
`{ as, value }`:

```jsonc
"name"                                   // a leaf path (string)
"friends.friends.name"                   // a deep linear path — one chain, dotted
{ "friends": ["name", "hobby"] }         // a relation with sub-fields (array = its fields)
{ "friends": {                           // a relation with options
    "as": "buddies",                     //   alias the result key
    "where": { "hobby": "Chess" },       //   filter the related set
    "fields": ["name"] } }               //   sub-projection
{ "pets.as(Dog)": ["guardDogLevel"] }    // .as(Dog) type narrowing rides inline in the key
{ "name": { "as": "displayName" } }      // a leaf with options (alias only, no sub-fields)
{ "as": "isBestie",                      // a COMPUTED field — no single underlying property
  "value": ["=", { "@path": "bestFriend" }, { "@id": "…/p3" }] }  // value is an expression (see Values)
```

Rule of thumb: **aliasing/optioning a real path** is relation-keyed (`{ "<path>": { "as": … } }`);
a **computed expression** uses `{ "as": …, "value": <expr> }`. A count of a relation is
`{ "friends": { "aggregation": "count" } }`. The DSL writes the name of a field as `customKey`, which
gives a sub-select and a computed value their key too. Name every computed field: without a name it
answers as `expr`, and two of them are refused.

`sharedAs` names the node a field ends at: fields with one name, at any depth of the select, end at
the same node (`.as('hobby')` in the DSL; `as` is the result key). Such a query has
`"op": "select", "requires": ["sharedNodes"]`:

```jsonc
"fields": ["name", { "bestFriend.hobby": { "sharedAs": "hobby" } }, { "hobby": { "sharedAs": "hobby" } }]
```

Because `fields` is an array, the **same relation may be projected more than
once** (different filters/aliases) without a key collision.

## Conditions (`where`) — the path-keyed object tier

A condition is an object. Its keys are **paths** (or the combinators `and`/`or`/`not`); its
values say what to test.

```jsonc
{ "name": "Alice" }                      // implicit equals
{ "name": { "equals": "Alice" } }        // explicit, same thing
{ "age":  { ">": 18 } }                  // comparison operator
{ "age":  { ">": 18, "<": 65 } }         // multiple ops on ONE path = AND (range)
{ "name": "Alice", "age": { ">": 18 } }  // multiple keys = implicit AND
{ "name": { "!=": "Bob" } }
{ "hobby":  { "oneOf": ["Chess", "Go"] } }          // membership — SPARQL IN
{ "hobby":  { "notOneOf": ["Golf"] } }              // SPARQL NOT IN
{ "bestFriend": { "oneOf": [ {"@id":"…/p1"}, {"@id":"…/p2"} ] } }   // named-node membership
```

Comparison keys use **symbols** (`=`, `!=`, `>`, `>=`, `<`, `<=`) — or the word aliases
`equals`/`notEquals`/`gt`/`gte`/`lt`/`lte`. **Membership** uses `oneOf`/`notOneOf` with an array
(literals for a literal property, `{@id}` refs for an object property); an empty `oneOf` matches
nothing, an empty `notOneOf` matches everything. Quantifiers end the path (`friends.some`, below).

**Combinators** are reserved keys:

```jsonc
{ "or":  [ { "name": "Alice" }, { "name": "Moa" } ] }
{ "not": { "hobby": "Chess" } }
{ "and": [ { "age": { ">": 18 } }, { "age": { "<": 65 } } ] }   // explicit AND when keys would collide
{ "and": [ { "friends.some": { "name": "A" } },                 // two `some` on one relation
           { "friends.some": { "name": "B" } } ] }              //   → explicit AND (keys can't repeat)
```

**Quantifiers** over a relation — the value is a sub-condition scoped to the related node:

```jsonc
{ "friends.some":  { "name": "Moa" } }
{ "friends.every": { "name": { "!=": "Bob" } } }
{ "friends.none":  { "hobby": "Chess" } }
{ "friends.some":  { "name": "Moa", "hobby": "Chess" } }        // compound predicate
{ "friends.some":  { "friends.some": { "name": "Moa" } } }      // nested
{ "friends.some":  { "$type": { "@id": "https://ex.org/Robot" } } }  // a member's type
{ "pets.as(Dog).some": { "guardDogLevel": 2 } }                 // members read as a cast shape
```

The sub-condition reads the member's shape: the relation's `sh:node`, the shape targeting its
`sh:class`, or the cast (`pets.as(Dog)`, version 1.8). A relation with none of them reads core's root
`Shape`, so the member itself (`""`) and `$type` can be tested and any other path is refused, never
read on the outer shape. An empty condition `{}` is refused (in a where, a quantifier or a filter).
In an `and`/`or`, a quantifier may be any operand.

A quantifier's condition may itself be a quantifier on the member's paths (an EXISTS inside the
EXISTS; version 1.7). `every` of a quantifier is written as `none` of its negation, which holds for
the same subjects.

**Functions and counts** are no keys: a condition on one is an S-expr (next section).

```jsonc
[">",  ["STRLEN", { "@path": "name" }], 5]
[">=", ["count", { "@path": "friends" }], 2]
```

A condition **value** is: a bare scalar (literal), a recognized value-object (`{@id}`, `{@ctx}`),
an **operator map** (`{ ">": 18 }`, or `oneOf`/`notOneOf` with an array), or an
**S-expr array** (a computed expression — next section). A value-object with a tagged value-key
(`@id`, `@ctx`, `@path`) is an implicit-equals **target**; an object of operator keys is the
operation to apply. Apart from the members of `oneOf`/`notOneOf`, an array is always an expression.

The elements of an `and`/`or` list may each be a path-keyed object **or** an S-expr array (an
S-expr evaluates to a boolean and is a valid condition). A boolean property that is itself the
condition has no keyed form, so what combines it is an S-expr:
`["and", { "@path": "isActive" }, ["=", { "@path": "name" }, "Moa"]]`, `["not", { "@path": "isActive" }]`. Conditions on the **same path** can't
repeat as keys (JSON keys are unique) — combine them under one operator map (`{ ">":18, "<":65 }`)
or an explicit `and`.

## Expressions — the S-expr array tier

Anything that isn't a single-step condition — chained calls, arithmetic, functions-of-functions,
nullary functions — is an **array headed by an operator symbol or function name**, with operands
following. The array shape never collides with the path-keyed object tier.

```jsonc
["NOW"]                                   // Expr.now()  (nullary function)
["STRLEN", {"@path":"name"}]              // strlen(name)
["+", {"@path":"count"}, 1]               // count + 1
["<", ["+", ["STRLEN", {"@path":"name"}], 10], 100]  // strlen(name) + 10 < 100
{ "birthDate": { "<": ["NOW"] } }         // an S-expr as a condition value
```

**Operands** are: a bare scalar (**literal**), `{ "@path": "…" }` (a **property**), a nested
`[…]` (sub-expression), or `{@id}` / `{@ctx}` (refs). The "bare = literal, `{@path}` = property"
rule is the same as everywhere; it just appears in array form here.

Use this tier when the path-keyed tier can't express the shape (a receiver that is itself an
expression, or a chain whose intermediate steps take arguments). For the common single-step
case, prefer the path-keyed object — it reads like the DSL.

### Functions of a query extension

A package can add functions and aggregates (`registerQueryExtension`). They are operators named
`<extension>.<name>`, and the query's `requires` lists the extension:

```jsonc
"requires": ["geo"],
"where": ["<=", ["geo.distance", { "@path": "location" }, { "@value": "POINT(4.9 52.37)", "@type": "…/geosparql#wktLiteral" }], 500]
```

A reader that does not have the extension refuses the query.

## Values

`JSON.stringify` is lossy for some values, so value slots use these forms. Every non-native tag is
`@`-sigiled, so it can never collide with a user property label. In **value position** a bare
scalar is always a **literal** (there is no property-vs-literal ambiguity — a property is marked
`{@path}`):

| Form | Meaning |
|---|---|
| `"Alice"`, `42`, `true` | a literal string / number / boolean |
| `{ "@path": "a.b.c" }` | a property / computed-path value |
| `[ "op", … ]` | a computed expression (S-expr tier) |
| `{ "@id": "<iri>" }` | a node reference |
| `{ "@id": "<iri>", "@path": "a.b" }` | a path read off that node (1.12) |
| `{ "@ctx": "user" }` / `{ "@ctx": "user", "@path": "a.b" }` | a context reference (see below) |
| `{ "@date": "<ISO-8601>" }` | a `Date` (marked — an ISO string ≈ a literal string) |
| `{ "@value": "<lexical form>", "@type": "<datatype iri>" }` | a literal of any other datatype (1.11), such as an extension's |
| `{ "@list": [ <value>, … ] }` | a list (marked — a bare array ≈ an S-expr) |
| `{ "@add"?: [<value>], "@remove"?: ["<iri>" \| {"@ctx"}] }` | add/remove on a set relation |
| `{ "@unset": true }` | clear the property (`undefined`/`null`) |
| `{ "name": "…", … }` | a nested node description (a create) |

The tags — `@path`, `@id`, `@ctx`, `@date`, `@value` with `@type`, `@list`, `@add`, `@remove`, `@unset` — appear
**only in value position**. A nested node description uses plain property labels plus the
structural keys `__id` / `__shape` (below), which stay `__`-prefixed, not `@`-prefixed.

### Computed values (mutation fields, projected `value`)

Because a mutation field is written `{ propBeingSet: value }`, the **key is the property being
written**, so a computed value must be a **self-contained expression** with its own explicit
receiver. Use a literal or an S-expr — **not** the path-keyed condition form:

```jsonc
{ "guardDogLevel": ["+", {"@path":"guardDogLevel"}, 1] }  // count = count + 1
{ "hobby":        ["UCASE", {"@path":"bestFriend.name"}] } // p.bestFriend.name.ucase()
{ "birthDate":    ["NOW"] }                               // Expr.now()
```

## Context references (`{@ctx}`)

A query may refer to a node not known when it is authored, most commonly "the current user". The
reference travels as a marker: `@ctx` holds the name, and `@path` what is read off it, in the same
dotted syntax as every path:

```json
{ "@ctx": "user" }                                    // the node
{ "@ctx": "user", "@path": "bestFriend.name" }        // getQueryContext('user').bestFriend.name
{ "@ctx": "user", "@path": "as(Person).name" }        // the same, in a query on another shape
["some", { "@ctx": "user", "@path": "friends" }, { "name": "Moa" }]   // user.friends.some(…)
```

The marker carries no shape, so its path starts at the shape the query (or the quantifier) reads; a
property that is not of that shape is written with a cast to its own. The quantifier form
(`some`, `none`, `every`) is a condition, never a value.

**Who fills it in.** A query that goes to a data server has its contexts filled in by the client,
before it is sent: the server does not know the client's contexts. Only a store that is called
directly, in the process that has them, resolves them itself, at lowering time.

A **server context** (`defineServerContext`: who is signed in) is the other way round. The client sends
it as `{@ctx}`, and the server fills it in for the request, before it checks access. A server refuses
every other name, and one it has no `provideServerContext` for, with a 400. When it has no value there,
a select answers `null`; everything else is an `UnresolvedContextError`.

A filled in reference is the node by its IRI, with the path as it was:

```json
{ "@id": "https://my.app/alice", "@path": "bestFriend.name" }
```

`fillQueryContexts(json)` does that for a whole query, with the values the contexts have now.
`fillQueryContexts(json, resolve)` asks `resolve(name)` for the id of each; one that returns
`KEEP_CONTEXT` leaves that reference as it is, as the default does for a server context that this
process does not provide. A server that receives a query calls `await fillServerContexts(json)`. A context without a value is an
`UnresolvedContextError`.

`{@ctx}` and `{@id}`, with or without `@path`, may stand as a condition value, an expression operand and
a mutation field value. The places that name the nodes of a query take a node only, without `@path`:
the select `subject` and `subjects`, the update `targetId`, a delete's `ids` and `@remove`, where a known node is its bare IRI. Any
other member beside `@id` or `@ctx` is refused, and so is a path that is empty, starts with `^` or
ends at a cast.

**What a path reads.** The node must be an instance of the shape the path starts at, as with
`.for(id)`. If it is not, its values are missing. Later steps are read as in every path: the link is
followed, and the type of the node at its end is not asked for.

Resolution at lowering:

- **Mutations** must hit a concrete node — an unresolved context throws `UnresolvedContextError`.
- **Selects** never throw — an unresolved context makes `exec()` resolve to `null` (a reactive
  layer re-runs once the context lands via `subscribeQueryContext`).

A context is a reference in every place, `subjects` and `@remove` included, whether it has a value or not:
the value counts that it has when the query runs, not when it was built.

## Mutations

### Create

```json
{
  "v": "1.13", "op": "create", "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Alice",
    "hobby": "Chess",
    "bestFriend": { "name": "Bestie" },
    "friends": { "@list": [ { "@id": "https://ex.org/p2" } ] }
  }
}
```

`data` is a **node description**: property keys are labels (resolved against the shape), values
use the Value forms above. A nested object is a nested create; `{ "@id": … }` is a reference; a
set relation is a `{ "@list": [ … ] }`; the optional structural key `__id` on `data` fixes a
predefined id (and `__shape` records a concrete subclass — see mutation node data).

### Update

```json
{
  "v": "1.13", "op": "update", "shape": "…/Person",
  "mode": "for", "targetId": "https://ex.org/p1",
  "data": { "hobby": "Go", "guardDogLevel": ["+", {"@path":"guardDogLevel"}, 1] }
}
```

`mode` is `"for"` (single target — `targetId` is an id or `{@ctx}`), `"forAll"` (every instance),
or `"where"` (a `where` condition, same as select's). A target and a condition do not combine; a
condition can name the node: `{ "": { "@id": "…/p1" }, "status": "inactive" }`. Decoding refuses an
update, upsert or delete whose `mode` is unknown, lacks its member, or stands beside a `targetId`,
`ids` or `where` it does not use (`null` included), so no filter is ever dropped from a write.

**An `update` against an id that does not exist writes nothing.** The lowered `WHERE` requires the
subject's type (`FILTER(EXISTS { <id> rdf:type ?t })`, any type), so an absent id, or an id with properties but no
type, matches nothing. The result still echoes the id and the fields sent: a SPARQL update does not
report what it changed. Outside production (`NODE_ENV` is not `production`) a SPARQL store then asks
whether the subject is typed where the update looked, and `console.warn`s when it is not; the result
is the same either way. Use `upsert` when the node may be absent.

**`__id` in `update` — only for *new* nodes.** Use `__id` to fix the id of a node being
**created**: in a `create` `data`, or when **adding** a node to a relation
(`{ "someRel": { "@add": { "__id": "…", … } } }` — the added node self-identifies). Do **not**
put `__id` on the value of a plain single-valued property *replace*
(`update({ image: { __id, contentUrl } })`): it re-targets that *same* node and **adds** another
value instead of replacing (violating `sh:maxCount 1`, so reads become ambiguous). For a replace,
**omit `__id`** — the engine drops the old edge and writes a fresh node, so the value replaces
cleanly. (For a `contains`/owned relation that declares a value shape, the old node itself is
deleted on replace, with its owned subtree; re-sending the current `{ "@id": … }` keeps it. See the
README section "Owned properties".)

### Upsert

Create the node if absent, replace the named properties if present — one request.

```json
{
  "v": "1.13", "op": "upsert", "shape": "…/Person",
  "mode": "for", "targetId": "https://ex.org/p1",
  "data": { "hobby": "Go" }
}
```

`mode` is always `"for"` — an upsert targets one known id. There is no `forAll`/`where` form:
those select existing nodes, and there is nothing to create when they match nothing.

The target id is `targetId`, never a field of `data` — unlike `create`, where an `id`/`__id` in
`data` names the node being created. In an upsert, `data` is properties only.

It lowers to the `DELETE/INSERT/WHERE` an `update` does, with two differences: the `INSERT` adds
`?id rdf:type <targetClass>`, and the `WHERE` does not require the node's type. Its `WHERE` is a
bare `OPTIONAL`, so it matches — and therefore inserts — when the node is absent, and the type
triple makes what it inserts a node shape-scoped selects find.

Expression-valued fields are **rejected**. An expression reads the node's current value; when the
upsert is creating the node that reference is unbound, and SPARQL drops any `INSERT` triple
containing an unbound variable — the write would report success and store nothing for that
property.

A distinct `op` rather than `"update"` with a new `mode` is deliberate: a consumer that did not
know about upsert would fall past `mode === "for"` and `mode === "where"` into the update-where
path with no condition — an update applied to *every instance of the shape*. A distinct `op` hits
the unknown-op guard instead and throws.

### Delete

```jsonc
{ "v":"1.13", "op":"delete", "shape":"…", "mode":"ids",
  "ids": [ "https://ex.org/p1", { "@ctx": "user" } ] }   // ids and/or {@ctx}
{ "v":"1.13", "op":"delete", "shape":"…", "mode":"all" }
{ "v":"1.13", "op":"delete", "shape":"…", "mode":"where", "where": { "hobby": "Chess" } }
```

A delete by ids may carry `"keepIncoming": true`. It deletes only each id's own description (its
triples, its blank values and its owned subtree) and keeps the links other nodes hold to it
(`?s ?p <id>`). Absent or `false` is a plain delete; any other value, or the flag on `"all"` or
`"where"`, is refused. It removes strictly less than a plain delete, so a receiver applies the same
access rules as for any delete. Core's shape-graph sync uses it to clean shapes out of the default
graph, also over a remote dataset.

Because it leaves links to a deleted node in place, a receiver accepts the flag only from trusted
service callers. A receiver that decodes mutations from clients passes `{refuseKeepIncoming: true}`
to `fromJSON`, `DeleteBuilder.fromJSON` or `lowerMutationJSON`, and a delete that carries the flag
is then refused; without the option the flag is accepted.

```jsonc
{ "v":"1.13", "op":"delete", "shape":"…", "mode":"ids", "ids": [ "https://ex.org/shape" ],
  "keepIncoming": true }
```

A **shapeless delete** (`Shape.delete(ids)`, version 1.3) names no shape: `"mode": "shapeless"`
and its ids (absolute IRIs, or `{@ctx}`). The receiving store deletes every triple of each id and
every link to it in every data graph of the dataset, the default graph included (never the graph
registry or a graph it records as a shapes or ontology graph). `keepIncoming` keeps the
links, under the same receiver rule as above. A `shape` on it is refused, and a reader before 1.3
refuses the envelope (it has no shape). A receiver that executes it for a client decides who may
send it; a store sent it must list `shapelessDelete` in `supports`.

```jsonc
{ "v":"1.3", "op":"delete", "mode":"shapeless", "ids": [ "https://ex.org/a", "https://ex.org/b" ] }
```

## Triples reads

A triples read (`TriplesBuilder`, `NamedGraph.readContent`) is plain data, not a builder envelope:
its wire form is the read itself, checked with `parseTriplesQuery` and sent to
`IDataset.readQuery` (`fromJSON` refuses it and names `parseTriplesQuery`).

```json
{ "v": "1.4", "kind": "triples", "object": "https://ex.org/ont/Term", "graphs": ["https://ex.org/graph/ontology"] }
{ "v": "1.4", "kind": "triples", "predicate": "https://ex.org/ont/p", "graphs": ["https://ex.org/graph/data"], "limit": 1 }
```

| Field | Meaning |
|---|---|
| `subject`, `predicate`, `object` | The pattern's fixed positions, absolute IRIs (the object is a node, never a literal). Absent = open. |
| `graphs` | The graphs read, as `.from()` takes them (portable names included). |
| `limit` | At most this many triples; no order. |
| `recordClass` | A graph read's routing key (`DraftGraph.readContent(g)`). |

A read needs a node (`subject` or `object`) or `graphs`; a `predicate` without a node needs
`graphs`; all three positions fixed is refused. `predicate` and `object` arrived in **1.4**: a read
that uses one needs the `triplesPattern` feature on the dataset it is sent to, because a reader
before 1.4 keeps only the fields it knows and would answer a wider read.

A **terms read** (`TriplesBuilder.toNode([…])` or `withPredicate([…])`, then `.whichExist()`) is
its own kind, `"triples_terms"` (1.10), checked with `parseTriplesTermsQuery`. It lists the terms
of one position (`objects` or `predicates`, a list of absolute IRIs, one list per read, in place of
`object` or `predicate`) and asks which of them occur; its answer is a JSON array of the listed
IRIs some triple of the read has. A list of `objects` is a node read (graphs optional); a list of
`predicates` needs `graphs` unless the subject is fixed. It has no `limit` or `recordClass`, and
needs the `triplesTerms` and `triplesPattern` features on the dataset it is sent to. A
`"triples"` read with `objects` or `predicates` (the 1.9 form) is refused.

```json
{ "v": "1.10", "kind": "triples_terms", "predicate": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type", "objects": ["https://ex.org/ont/A", "https://ex.org/ont/B"], "graphs": ["https://ex.org/graph/data"] }
{ "v": "1.10", "kind": "triples_terms", "predicates": ["https://ex.org/ont/p", "https://ex.org/ont/q"], "graphs": ["https://ex.org/graph/data"] }
```

## Transactions (`txId`)

From version 1.5, any query envelope (select, count, ask, create, update, upsert, delete) may
carry `"txId"`: the id of the store transaction it runs in, as the store answered
`beginTransaction()` (see the README, "Transactions"). It is a non-empty string; anything else is
refused.

```jsonc
{ "v":"1.5", "op":"create", "txId":"mem-a#tx-1", "shape":"https://ex.org/shape/AppConfig", "data": { "name":"x" } }
```

`fromJSON()` decodes the envelope and returns the query with `txId` set (`query.txId`), so the
store it is routed to answers it inside that transaction. A builder's own `fromJSON` (e.g.
`CreateBuilder.fromJSON`) refuses an envelope with a `txId` rather than drop it, and a store that
does not declare `'transactions'` in `supports` is never sent one. Graph-query and triples-read
envelopes carry no `txId`.

## Reserved words

The **value-tags** are all `@`-sigiled — `@path`, `@id`, `@ctx`, `@date`, `@value`,
`@type`, `@list`, `@add`, `@remove`, `@unset` — and so are in a namespace no user property label can reach. This is the whole
point of the sigil: a property literally named `path`, `id`, `date`, `list`, `add`, `remove`,
`unset`, or `ctx` round-trips as its own bare key without any escape.

The **node-metadata segments** are `$`-sigiled — `$type` (and `$graph`, reserved) — and are path
segments, not value-tags: they name a fact about the node on every shape (see Paths). Registration
refuses a property whose label starts with `$`. `$`-prefixed names and `and`/`or`/`not` throw; the
other reserved names warn.

The remaining reserved keys are the **structural / grammar** words, not value-tags: `and`, `or`,
`not`, `as`, `value`, `where`, `fields`, `one`, `some`, `every`, `none`,
`minusEntries`, `sortBy`, `subject`, `subjects`, `op`, `shape`, `data`, `mode`, `targetId`, `ids`, `keepIncoming`, `v`,
and the operator symbols.

**Key** position (a condition key) has no wrapper, so a property labelled after one of the three
boolean **combinators `and` / `or` / `not`** cannot be keyed: registration throws for such a label
(a shape loaded as data is only reported, and the serializer writes a condition on it as an S-expr, `["=", { "@path": "and" }, "x"]`). The
other structural words only matter as path suffixes, envelope fields, or option keys and do not
collide with bare property labels. In **value / operand** position a property is always written
`{ "@path": "<label>" }`, so even a label matching a structural word is unambiguous there.

## Producing and consuming DSL-JSON

| Direction | Call |
|---|---|
| builder → JSON | `query.toJSON()` |
| JSON → builder | `fromJSON(json)` (kind-detecting) or `SelectBuilder.fromJSON` / `CreateBuilder.fromJSON` / … |
| run an inbound query | `fromJSON(json).exec()` |
| JSON → IR (a store that wants the algebra) | `lowerMutationJSON(json)` for mutations; `lower(fromJSON(json))` for selects |

## Generating DSL-JSON with an LLM

DSL-JSON is deliberately LLM-authorable: property **labels** (not IRIs), path-keyed conditions, and
a shape that reads like the DSL. To have a model generate queries, hand it two things: a system
prompt with the grammar + rules, and the **shape context** in scope (each shape's IRI and its
properties as `label — literal(datatype) | relation(→ Target) [set]`).

A ready, copy-paste system prompt (the condensed algebra + all caveats, minus the shapes) lives at
**[dsl-json-llm-prompt.md](./dsl-json-llm-prompt.md)** — paste it, append your shapes, and the model
emits a single DSL-JSON object. Validate the output with `fromJSON(json)` before executing; the
receiver rejects unknown shapes/labels, unknown `op`, and bad wire versions. It ignores unknown members and keeps
unknown functions, so check the output against `translations/contract/schema/dsl-json.schema.json` as well.

## Implementing DSL-JSON in another language

Start from the wire contract, [`translations/contract`](../translations/contract/README.md). DSL-JSON is
plain data — a non-JS service can read and write it directly. To **execute** a query
it needs the registered shapes (to resolve labels → predicates and recover cardinality) and a
translation to its own query language. The JavaScript core ships one such translation (to SPARQL,
via the IR — see [intermediate-representation.md](./intermediate-representation.md)); another
language can lower DSL-JSON straight to SQL, a graph API, etc. The IR is one reference lowering,
not part of the contract — **DSL-JSON is.**

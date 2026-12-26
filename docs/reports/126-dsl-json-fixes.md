---
date: 2026-12-24
summary: >
  Fixes 29 findings of the DSL-JSON encoder list (backlog 121): lost filters, targets, counts and
  transaction ids, outer paths read as the member's, envelopes core could not read back, wrong rows
  for counts, computed fields and missing values, what shape sync stores, and validation depth. The wire has no new form; `SHAPE_HASH_VERSION` is 6. Released as a minor version (see "The merge with 5.2").
packages: [core]
---

# 126 — Fixes for the DSL-JSON findings

The findings are numbered as in `docs/backlog/121-dsl-json-encoder-findings.md`, which comes with the
wire contract (its case names are used below). Each was reproduced by a test that fails on `main`
before it was fixed; all of them reproduced. Findings about answers were run on an in-process
SPARQL engine (`oxigraph`, a new dev dependency), and conditions are compared with a plain JavaScript
evaluator over generated queries (`src/tests/conditions-against-javascript.test.ts`, seeded).

## PR

**Title:** Queries keep every filter, target and count, and answer them right; envelopes read back; shapes are stored as declared

### Summary

A query could lose part of what it said without a word. A second `.where()` replaced the first, `.for`
and `.where` replaced each other on a write, a filtered `.size()` counted everything, a path of an outer
node was read from the member, and a step after `inTransaction` left the transaction. Each of these is
now written correctly, or refused when a query has no form for it. Envelopes core wrote and could not
read back now read back.

Some queries were written well and answered wrongly. A count in a condition mixed with other conditions
found nothing, a computed field of a sub-select stood on the root with one value for all members, two fields
on one relation lost values, and a missing value made `not`, `or` and `every` wrong. A count in a condition,
in a computed value or beside a field of its relation is now computed per node, apart from the rows. A
comparison with a missing value is false and its negation true, as `InMemoryDataset` has it. The negation of a
condition on several values holds when none fits. A decoded query for nobody is answered without asking the store; one for a query context the store does not know is refused. Shape sync stores the paths, pattern flags, language constraints and
disallowed properties the code declares, and no longer deletes a shape it then fails to write.
Validation checks nested data at every level.

No member is added to the wire (version 1.11, from core 5.1), and envelopes of older versions read as before.
`SHAPE_HASH_VERSION` is 6, so the next sync rewrites every stored shape once. A minor
release in which queries that ran with a silently wrong meaning now throw or return other results: the changeset
marks each of these as breaking, with the migration.

### Changes

- Builders: several `where` calls are joined with AND; a target with a filter is refused on update and
  delete; `inTransaction` holds for every later step; `.for(id)` and `.forAll()` take back `.for(null)`;
  `limit` and `offset` are checked.
- Encoding: filters and counts in computed values, conditions, quantifiers and preloads; casts in computed
  fields, sort keys and mutation values; boolean properties as conditions; a context's own shape.
- Shape sync, Turtle, validation: see the changeset.
- IR: `entity_aggregate_expr` (an aggregate as a value of one entity), `entity` on a projected computed field,
  `member` on `exists_expr`; every alias names one thing. A store that lowers the IR itself must handle them.
- Results: fields on one relation, computed fields of members, `{added, removed}` of a set change.
- Catalogs: a shape of a catalog reads the dataset pinned for its IRI, or for one it extends.
- README, `documentation/dsl-json.md`, `dsl-json-llm-prompt.md`, `intermediate-representation.md`,
  `sparql-algebra.md`.
- Reads of nobody: `answerForNobody`, asked by both datasets, the router and `resolveRead`.
- Backlogs 042, 079 and 108 are resolved and removed.

### Verification

- `npm test`: 181 suites passed, 19 skipped; 3328 tests passed, 631 skipped, 0 failed (`main`: 162 and
  2929). The skipped ones are the live Fuseki tests, which were not run. The shared fixture queries were run on
  the in-process engine instead, and their expectations updated where an answer changed.
- `npm run build`, `npm run check:dts` and the test typecheck pass.
- The wire contract (`ba27a9f`, 1866 cases) was generated against this build: 31 cases differ, each explained
  under "Contract cases that change"; 74 more differ only in the hash.
- Every `dsl` case was run on the contract's reference server. Five that failed there now answer; none that
  answered fails.

### Follow-ups

- The contract branch must be regenerated (`npm run contract:update`, a new `CONTRACT_REVISION`), and the
  language libraries follow the changed cases.
- The backlog under "Left".

## Per finding

### 46. Steps that replace each other

A second `.where()` replaced the first on every builder. On an update or delete, `.for(id)` dropped an
earlier `.where()` and the reverse, so more nodes were written than the code said.

Several `where` calls now hold together, also after `fromJSON`. On a write, a target together with a filter
is refused in either order. The wire's `mode` is one of `for`, `forAll` and `where`, and the lowered
mutation has no form for an id with a condition, so nothing downstream could carry both. The message names
the form that works: `.where((p) => p.equals({id}).and(…))`. `.forAll().where(fn)` is that filter, as before.
No caller or document in the repository relied on replacement.

### 45. A step after `inTransaction`

`inTransaction(query, id).limit(3)` and every other step returned a query without the `txId`. The
transaction view now wraps each query a step returns.

### 56. A property of a query context

`{"@ctx":"user","@path":"name"}` carries no shape and is read on the shape the query reads. When the
property is not of that shape, the path now starts with a cast: `"@path":"as(Person).name"`. That is
existing grammar, read since 1.8, so no member and no version were added. When the property is of that
shape, the bytes are as before. A cast names a shape by its label, as everywhere on the wire.

An older envelope that lacks the cast still reads as it always did, on the query's shape.

Three more of the same kind, found on the way:

- `getQueryContext('user').bestFriend.name` kept its last step only and was compared as `user`'s own `name`
  (`context/path-nested`). The wire has one property there, so a longer path is refused.
- A context's property selected as a field read the selected node's own property. It is now a computed field
  with the context's value.
- `user.friends.some(…)` was written as a path of the queried node, so a delete could match wrong nodes. It is
  refused; `user.as(Employee).department` keeps its context.

### 6, 31, 32. Lost filters and counts

- `p.friends.where(…).size()` is written as the relation's `aggregation: "count"` with `where` and
  `whereIndex`. The field already had all three members.
- `.size()` as an argument (`p.age.gt(p.friends.size())`, `oneOf`) is written as a count.
- A filter before `some`, `every`, `none` or an implicit `some` becomes part of the quantifier's condition; one
  before `preloadFor` is kept.
- A filter with no form where it stands is refused: a filtered path or a filtered `.size()` in a condition, a
  computed value, an update or `minus`, a filter before an implicit `some` on a further path
  (`p.friends.where(…).hobby.equals('Go')`), and one on an earlier relation of a quantifier. An aggregate as
  an update's value is refused too, as before.
- `where` on a relation returns a filtered copy. It changed the relation object itself, so a filter leaked to
  every other use of `friends` in `({friends}) => …`.
- In SPARQL, a filtered relation is counted over its own traversal, so an unfiltered count or field beside
  it is not filtered.

**How a count is answered.** `where(a.and(p.friends.size().gt(1)))` put the whole condition in `HAVING`, where the
other properties are not bound, and found nothing; two `where` calls did the same. `p.age.gt(p.scores.size())`
and a count in a quantifier or a computed value were wrong or invalid SPARQL. An aggregate outside a grouped select
is now a value of one entity (`entity_aggregate_expr`), computed in a sub-select of its own. So it also works
in `minus` and in the condition of a count or an ask, where it was refused.

An older reader accepts a filtered count and counts everything, as it did when the filter was not sent.

Left of 6: `.size().as(label)` still ignores the label.

### 15. A path of an outer node

`p.friends.some((f) => f.name.equals(p.name))` was written as `{"name":{"@path":"name"}}`: true for every
friend with a name. The same held for the `orderBy` callback of a sub-select, which also read a path of
several steps as its last one; both are refused. The wire and the IR have no reference to an outer node, so the path is refused in the
callback of a quantifier, an inline filter and a sub-select. The callback's own paths, its casts and query
contexts are allowed.

### 23, 25, 43, 14. What shape sync stores

- 23: prefixed names inside a path (`ex:next*`) and in a single-owner constraint are expanded. An unknown
  prefix throws `UnknownPrefixError`, so a sync or build of such a shape needs the prefixes loaded.
- 25: a pattern's flags that SHACL has (`i`, `m`, `s`) are written as `sh:flags`.
- 43: `@disallowProperty` marks its `maxCount: 0` as stated, so the inherited value no longer replaces it.
  Validation refuses a list and an `{add}` for such a property too.
- 14: `languageIn` and `uniqueLang` reach the property shape, the sync and Turtle.

All four change stored data, and share `SHAPE_HASH_VERSION` 6.

#### Disallowing a required property

A property that is required in the parent and disallowed in the sub-shape can never conform, since the parent's shape applies to the same
node. A sub-shape may only narrow, so this throws when the shape is declared, as any other widening does (`tightenOnly.ts`). So does an
override with a `maxCount` below the `minCount` of any shape it extends. The error names the least specific shape that requires the
property. A shape known only as data is registered with a warning, and `checkShapeHierarchy` reports it. A second decorator on the
same accessor is compared with the parent as well; it was merged unchecked, so it could widen anything.

A shape that cannot be written (an unknown prefix, a negated path) is now named in the error, since one of
them stops the whole plan of `syncShapes`.

### 1, 2, 47 (and 5 in part, 57). Envelopes core could not read back

- 1: the shape a path starts from is now a required argument of the value encoder, and was missing for computed
  fields, sort keys and mutation values. `firstPet.as(Dog).guardDogLevel` keeps its cast. The exported
  `encodeValue` and `encodeNodeData` keep their signatures; `encodeValue` has a new optional last argument, and
  throws for a computed value without it.
- 2: a boolean property as a condition makes the `and`, `or` or `not` that holds it an S-expr:
  `["and",{"@path":"isRealPerson"},["=",{"@path":"name"},"Moa"]]`. Older readers know S-expr conditions, so
  they read these envelopes too.
- 47, 57: `.for(id)`, `.for(context)` with a value and `.forAll(…)` clear `.for(null)`. An older envelope with
  `nullSubject` beside a target still reads nobody.

Left of 5: an empty selection is still written again without `fields`.

### 61, 53, 55. Shape sync and validation

- 61 (found by reading; confirmed with a fractional `order`): the create is built and serialized, which validates
  it, before the delete is sent. Building does not check IRIs, so those of `class`, `in`, `hasValue`, `equals` and the target class are
  checked too.
- 53: a store that answers `null` has no orphans.
- 55 (found by reading; confirmed at 11 levels): the default depth is unbounded. An object that contains itself
  is entered once, and so is a description that several others share, for each shape it is checked against: its
  results are reported once. The walk does not recurse, so depth costs no stack. A `maxDepth` the caller gives still bounds the descent; what it leaves out is reported as
  `sh:Info`, and `conforms` stays true.

### 13, 38, 36. Small ones

- 13, 38: a context without a value in `{remove}` or `.forAll([…])` throws `UnresolvedContextError` when the
  query is serialized or lowered, also by a count and an ask; a read run with `exec()` resolves to `null`, as for a context elsewhere. The
  wire has room for an id only in those two places; carrying the reference would need a new wire version.
- 36: `limit` and `offset` must be integers of 0 or more, on a select, a sub-select and in `fromJSON`. An older
  envelope with an invalid number is therefore refused where it is read; most stores refused it when it ran.

### 62, 63, 64, and fields on one relation

- 62: a computed field of a sub-select, `p.friends.select((f) => ({long: f.name.strlen()}))`, stood on the root
  row with one value for all members. It belongs to its member now, and so does a count.
- 63: a computed field over a nested path dropped the rows without that relation. They stay, with `null`.
- `[p.friends.name, p.friends.size()]` lost a value under the shared key `friends`. A count or a computed field
  beside a field of the same relation has its own variable. Two fields that would stand under one key, such as
  two filters on one relation or a field named like the relation, are refused with a message that says what to do.
- 64: the `expr.aggregates/arithmetic` cases, `where.size/in-quantifier` and `count/aggregate-where` were counts
  without a group (see 6). `select.fields/duplicate`: the same field twice is one field.
  `expr.fields/unnamed-list` has two computed fields with the one name `expr`: still refused, and the message
  now says to name them.
- Lowering used one alias (`a1`) for a path step and for a computed field, and the SPARQL layer renamed one of them
  afterwards. The alias is unique in the IR now: a computed field is `a1_expr` or `a1_agg` where `a1` is a node.

### 85. Missing values in `not`, `or` and `every`

`not(name = 'Moa' and hobby = 'Go')` left out a person without a hobby, and `every` counted a member without the
value as fitting. SPARQL makes a comparison with a missing value an error, whose negation is an error again.

The meaning is now that such a comparison is false, and its negation true. A negated condition that can miss a
value is written `!(COALESCE(…, false))`, and only what a condition cannot do without is required. The rule holds
in a `where`, an inline filter, a quantifier, `having`, and the `where` of an update or delete, which therefore
match the same nodes as the select. A computed value of a select stays `null`.

This also ended two older wrong answers: an `or` or `not` over a relation dropped the nodes without that relation,
and an inline filter that reads a further relation (`p.friends.where((f) => f.bestFriend.name.equals('Jinx'))`) could
give a node members that were not its own.

**Several values.** `p.nickNames.equals('n1')` holds when one value fits. Its negation held when one value did *not*
fit, unlike `some(…).not()`, and `every` over it inherited that. A negated condition that reads a path with several
values is now lowered to `NOT EXISTS` with paths of its own, so it holds when none fits, and a field that reads the same path keeps
all its values. The generated comparison with JavaScript covers these too. The property's `maxCount` decides; a path of
single values keeps the form above.

**What an EXISTS begins with.** An inline filter that needs nothing for certain (`f.name = 'Moa' or f.bestFriend.name = 'Moa'`)
gave an EXISTS that began with an OPTIONAL. Jena evaluates that on its own, so the filter held or failed for every member
at once; the engine of the tests does not show it. Every EXISTS now begins with the step to its member or with the
node's type, and a test checks the text.

**Counts in a quantifier.** Jena computed the count's sub-select for the whole store, for each row: 30 s for 2,000 people with
eight friends each. The counts now stand in one sub-select that starts with the step to the member and projects the outer
node, as the first thing in the EXISTS. Jena then fills in the outer node: 0.2 s. Both halves are needed; with a triple in
front of the sub-select, or with it in an OPTIONAL, Jena is as slow as before. oxigraph evaluates any sub-select on its own
and still needs about 30 s; the README and the changeset say so.

**Contexts on a store with shape graphs.** A write read the property of a query context in the graph of the node it writes. The context's
node was not found there, the comparison was false, and its negation matched every node. It is now read in every graph the
routing names, as a select does, also in `none` and `every`.

**Counts beside a sub-select of counts.** `({total: p.friends.size(), s: p.friends.select((f) => ({n: f.friends.size()}))})` gave
`total: 1`: a sub-select that holds only counts was not seen as reading the relation, so `total` was counted per friend. So was
`({total: p.friends.size(), b: p.friends.friends.size()})`, and the same one level down.

### 90. A read of nobody

`Person.select(…).for(null)`, sent as JSON and handed to a dataset as a server does, answered an arbitrary person; the count and the
ask failed. `exec()` answered before the dataset, a decoded query did not. `answerForNobody(query)` now holds the answer
(`null`, `0`, `false`), and `SparqlDataset`, `InMemoryDataset`, `LinkedStorage` and `resolveRead` ask it first, so no engine gets a request. The lowering of
such a select throws, as it did for a count and an ask, so a store that lowers without asking cannot answer an arbitrary node.

A subject that is a query context without a value is not nobody in a store: the server does not know the context, and `0` would hide
that mistake. A count and an ask are refused with `UnresolvedContextError`, as on `main`; a select answered an arbitrary node there and
is refused the same way now. `exec()` in the app still answers `null`, `0` or `false`.

A grouped select has no subject: the builder and
`fromJSON` refuse the combination. A context without a value in a condition is unchanged (`UnresolvedContextError`).

### 65. `add` with `remove` answers `null`

Such a change now answers `{added, removed}`, both always arrays, as the types say.

An overwrite still answers the plain array, while the README and the types name `updatedTo`. Changing it would
break callers that read the array; left open.

### 71, 74. Catalogs, and a term of OWL

- 71: a shape of a `ShapeCatalog` goes to the dataset pinned for its IRI, or for the nearest shape it extends.
- 74: `owl.DatatypeProperty` is added; `owl.DataProperty` stays for those who use it.

### Found in review of the pull request

Numbered as in the review. Each has a test that failed before.

- 1: a negated comparison with a query context's property that has several values holds when none fits, as for a property of the node.
- 2: `fromJSON` and `lowerMutationJSON` refused nothing when a write's envelope said more than its `mode` uses, so
  `{mode: 'all', where: …}` deleted every instance and an unknown mode updated all. Both check mode, target and filter in one place now.
- 3: `@disallowProperty` refuses a computed value and a query context too. `undefined`, `null` and `{remove}` still pass.
- 4: a plain node with a field named `property` is a target again.
- 5: the `orderBy` of a sub-select refuses an inline filter, which it dropped.
- 6: two inline filters were taken for one when they differed only in a text that looks like an internal placeholder.
- 7: a computed field `a1_expr` and a property labelled `expr` of the same member had one variable.
- 8, 9: an ask and a count refuse a context without a value in `.forAll([…])`, as a select does.
- 10: with an inverse relation both selected and counted, only the first was read in the graph that stores the links. An update or delete
  by a count of an inverse relation in another graph matched nothing; it is read there now.
- 11: `minus` shared variables with the selected fields, so a negated condition could remove every node.
- 12: a count or a path in the list of `oneOf` and `notOneOf` is read, and can be written there.
- 13: the same computed field or count twice is one field.
- 14: a count in a quantifier has a live test beside the one in process.
- 15: a prebuilt condition in a nested quantifier could hold a path of the outermost node; it is refused.
- 16: an `exists_expr` with `member` keeps a type check joined to its path. The builders write no such form.
- 17: not changed, see the backlog.
- 18: `{"@ctx", "@path"}` as the value of a decoded write was read as the context node and written. It is the property now, in both readers.
  The builders write it only inside a computed value (`user.name.ucase()`), and lowering refused that as a context that is not set.
- 19: an id given twice in `forAll` or `subjects` doubled a `sum` or an `avg` of an envelope. The ids are read once.
- 20: two counts in one quantifier of properties with one label (`f.tags`, `f.as(Other).tags`) shared a variable.
- 21: `["count", 1]` in an envelope failed to compile. It counts one row.
- 22: `p.bestFriend.hobby.isDefined().equals(false)` left out a node without a best friend, also in a write.
- 23: an `exists_expr` with `member` keeps a `union` or `optional` beside its path. The builders write no such form.
- 24: two inline filters, on a `Date` and on its text, were taken for one.
- 25: the changeset says to upgrade readers with writers.
- 26: on a store with shape graphs, an update by id of the query context's own node read the context's property in the graph it wrote. With the
  property in another graph, the old value was deleted and nothing was written. The context is now read in every graph, whether or not it is
  the target. Updates and deletes by a condition, and of all, did so already.
- 27: not changed, see the backlog.
- 28: `{"@ctx", "@path"}` with a `@path` that is no text was read as the context node, and could be written. It is refused.
- 29: traverse patterns that lead back to themselves, which only hand-written IR can hold, never ended. They are refused.
- 30: a validation report of 200,000 results threw a `RangeError`. Results are added one by one.
- From a comparison of the language libraries: `max()` in a grouped select was `null` when one member had no value, as on `main`. SPARQL
  makes a `MIN`, `MAX`, `SUM` or `AVG` over an unbound value an error. The groups with their counts are one sub-select now, and the values of
  each argument another, over distinct rows with a value, joined on the keys. A group without any value gives `null`; a count gives 0.
  Checked against plain JavaScript on 2,500 random grouped selects, on oxigraph and Jena, with `having`, order, several keys and `sum`/`avg`.
  With 2,000 groups such a query takes about 1.4 seconds on Jena in memory (0.4 to 0.8 before).
- From the review of that fix: all properties of one query context shared one graph variable, so of two in different graphs only one was
  found. An update computed from both deleted the old value and wrote nothing; a select, a delete and a `minus` by both matched nobody. The
  variable is per property now. A query with one property of a context keeps its SPARQL.
- From the pull request review of that: with nickname A of a context in one graph and B in another, `equals('A').and(equals('B').not())`
  held, because the `NOT EXISTS` looked in the graph where the first comparison had found A. An update or delete then reached the wrong
  nodes. The graph variable is now per value that is read; a value read twice under one variable is still one. 28,000 random queries
  and writes with the values of two contexts in one graph and spread over three give the same answers in oxigraph, and 750 in Jena.
- The same review: a group without a key and a group whose key is `urn:linked:no-key` shared a join key. The join also compares whether there
  is a key; with 4,000 groups this costs nothing measurable. A computed value in `@list` or `@add` is refused with a message that says so.
- Computed updates were then compared with plain JavaScript on random routed stores (19,000 on oxigraph, 1,050 on Jena): one to three
  fields, computed from the node's own, linked nodes' and two contexts' properties, each context property in any graph. All match; before, 282
  of 5,000 did not. One case of the same kind remains, backlog item 16.
- 31: a second decorator on one accessor was compared with the property it had just changed, so a wider one passed and a
  refused one stayed. It is merged into a copy, checked against the nearest ancestor, and then registered. The property also
  lost its IRI: it became empty, or the parent's with `@disallowProperty`.
- 32: `updateWhereToAlgebra` and `deleteWhereToAlgebra` kept only the links of `wherePatterns`. Anything else in
  hand-written IR is refused, and so are links without a `where`. A `where` without `wherePatterns` was dropped by the update, and is kept.
- 33: `syncShapes` deletes and creates a shape in two requests, as on `main`. A transaction does not fit: `SparqlDataset`
  has none, `InMemoryDataset` cannot delete a stored shape and refuses the second of two parallel transactions, and the thunks
  may run in parallel. The next sync repairs a refused create. Documented in the README; backlog 018 has the wish for one update.
- 35: the condition of an update and each computed field named their SPARQL variables apart, so two reads could share one, and a field got
  the value of the other. It took one label over two predicates (`user.name` and `user.as(Other).name`, also of the node itself and of a linked
  node), or two context ids that differ in a replaced character (`c-1`, `c_1`). One query now has one set of names (`VariableNames`), by node and property.
  The same cause stood in three more places. The result mapper guessed the name of a selected field, so `{a: p.name, b: p.as(Other).name}`
  answered `name` twice, in a sub-select and a grouped select too, and a field beside an inline filter on the other property was `null`; it
  asks the same names now, and two such fields without names are refused. Two labels that differ in a replaced character (`a-b`, `a_b`)
  shared a variable everywhere. A count kept its own names, which could mix up graphs on a store with shape graphs. A SPARQL text changes only where names met.
  Checked against plain JavaScript on routed stores in oxigraph: 28,000 computed updates and 36,000 selects, `minus`, counts, deletes, sorts and
  groups with shared labels and such ids, and 300 updates in Jena. The commit before gets 251 of 6,000 updates and 808 of 12,000 of the others wrong.
- 36: a second decorator without a `nodeKind` replaced the one the first stated by its default (`BlankNode` became `IRI`), and gave a list
  one. The other defaults of a decorator are absent keys, which replace nothing.
- 37: `@disallowProperty` copied `deactivated: true` from the parent, so nothing checked it. The prohibition is active, and drops what
  would ask for a value: `minCount`, `hasValue` and `equals`. The stored data, hash and Turtle of such a shape change; no contract case has one.
- 38: a filtered `minus` in hand-written IR with a link beside another pattern kept the link only. It is refused; the DSL makes links, or a single type check.
- 39: with the labels `expr` and `expr-`, a computed field of a sub-select had the variable of a property, and the store refused the query (also
  `agg`, `agg-`). Computed names are reserved first, in the result mapper too, and so are the names of a list's cells.
- 40: `p.hobby.equals('Go').equals(false)` left out a node without a hobby, as on `main`, and with several values it held when one did not fit.
  `InMemoryDataset` and `.not()` say otherwise. A condition compared with a boolean is now that condition or its negation.
- 41: two conditions compared (`p.tags.equals('c').equals(p.tags.equals('b'))`) are compared by truth: `EXISTS {…} = EXISTS {…}` with paths of
  their own for several values, `COALESCE(…, false) = COALESCE(…, false)` for single ones. The first fix for 40 asked for one value that
  fits both, and copied each side, so that a chain of 14 made 2.8 MB of SPARQL. The size is now linear.
- 42: `[p.name, p.as(Sub).name]`, where `Sub` redeclares `name` over the same predicate, was refused as a duplicate key by the fix for 35. It is
  one field again, with all its values when one of the two allows several. Over another predicate it is refused, and the message says to
  name the fields. Not changed, and refused on `main` too: fields through a relation that `Sub` redeclares (`[p.items.name, p.as(Sub).items.name]`).
- 43: a plain link in hand-written `wherePatterns` that the `where` does not read became optional, so the write reached nodes without it. It is
  refused, and so is one in a filtered `minus`, which took away more nodes. Core lowers each link from a path of the condition, so it makes none.
- From the last independent review: `null` in `where`, `targetId` or `ids` no longer counts as absent, and each builder's `fromJSON` checks
  `op`. `DeleteBuilder.fromJSON` made a delete of an update's envelope.
- An inline filter on a property with several values also limited a count of that property
  (`p.friends.where((f) => f.nickNames.equals('n1')).select((f) => ({n: f.nickNames.size()}))`). The count is computed apart now.

## What changes for callers without an error

- Rows: `every` and `not` as in 85; `isNotDefined()` on a path through a missing relation now includes the node;
  `or` and `not` keep nodes that lack a relation. An update or delete by such a condition matches those nodes too.
- Shape of the answer: computed fields and counts of a sub-select stand on their member, also without a plain field
  beside them (`countLabel`). `p.friends.select((f) => ({n: f.friends.size(), name: f.name}))` gave `friends: []` and one
  `n` on the root.
- A root condition on a property that is also selected behind an inline filter no longer limits that field.
- A nested count (`p.friends.friends.size()`) and a computed field answer for every node: 0 or `null`, not a missing row.

## Wire version and hashes

| | Before | Now |
|---|---|---|
| `WIRE_VERSION` | 1.10 | 1.10 |
| `SHAPE_HASH_VERSION` | 5 | 6 |

There is no new form on the wire. What has none is refused.

## The merge with 5.2

Core 5.1 and 5.2 came out while this branch was open. What is written below about them, and in finding 15, is as it stood before:

- Outer paths (finding 15) are a feature of 5.1, written `^.name` on the wire. They are supported, not refused, and follow this
  branch's rules for missing values, several values and counts. `src/tests/outer-paths-in-callbacks.test.ts` compares their
  answers, and the nodes a delete with them reaches, with the same condition in JavaScript. The refusal in the `orderBy` of a
  sub-select stays.
- The wire version is 1.11, from 5.1. This branch adds nothing to it.
- The member a computed field or a count stands on is `scope` on the projection item, as 5.1 named it (here it was `entity`).
- A filtered count beside a computed field that reads an outer node lists that node in `around` of its `entity_aggregate_expr`.
- An inline filter reads the values of other nodes in its own block, as 5.1 does, not in an `EXISTS`. A negation over several
  values in it is still a `NOT EXISTS`.
- A filter on a relation before a quantifier further on (`p.friends.where(…).friends.some(…)`) is supported since 5.1.
- Two sub-selects of one relation, each with a name of its own, are two answers since 5.1.
- The release is minor, at the owner's request; the changeset marks each change of behaviour.

## Contract cases that change

1866 cases, none missing. Queries, results and catalogs:

| Case | Finding |
|---|---|
| `select.builder/where-replaced` | 46: both conditions |
| `update.bulk/one-after-where` | 46: refused |
| `context/path-other-shape` | 56 |
| `context/path-nested` | 56: refused |
| `select.inline-filter/count` | 6 |
| `where.quantifiers/outer-path` | 15: refused |
| `expr.fields/cast`, `expr.fields/sort-cast` | 1 |
| `where.logic/boolean-property`, `-not`, `-or` | 2 |
| `select.target/after-null`, `/several-after-null`, `/all-after-null`, `context/subject-set-after-null` | 47, 57 |
| `results.writes/update-add-remove` (the answer) | 65 |
| `catalogs.routing/same-iri`, `catalogs.routing/extends` | 71 |

Shapes:

| Case | Finding |
|---|---|
| `shape-hash.shapes/Trail`, `shape-sync.data/Trail`, `turtle.shapes/Trail`, `turtle.options/blank-nodes` | 23 |
| `shape-sync.failures/negated-path`, `-all`, `-force` | the error names the shape |
| `shape-hash.shapes/Entry`, `shape-sync.data/Entry`, `turtle.shapes/Entry`, `turtle.packages/package` | 23, 25 |
| `shape-hash.shapes/Sealed`, `turtle.shapes/Sealed`, three `maxCount: 0` in `shapes-layer.json` | 43 |
| 74 other `shape-hash.*` and `shape-sync.*` cases | the hash only: `SHAPE_HASH_VERSION` 6 |

On the reference server these move from failing to answering: `count/aggregate-where`, `expr.aggregates/arithmetic`,
`expr.aggregates/arithmetic-all`, `select.fields/duplicate`, `where.size/in-quantifier`. The answers of `where.logic/not-and`,
`where.logic/not-or` and `fixtures.queries/where-expr-not` now include the person without a hobby (85).

The contract branch at `d51554c` (1.10.5, already on the first part of this branch) passes unchanged with the later fixes: no case
changes its bytes. `count/nobody` now answers 0 on the reference server, so it leaves the test's `NOT_LOWERED` list, and
`select.target/null` answers `null` there, not a row.

## Decisions

| Decision | Alternatives | Why |
|---|---|---|
| Major release (minor in the end, at the owner's request) | Minor, as fixes | Code that ran now throws, or returns other rows: a second `where`, a target with a filter, an outer path, a deep invalid create |
| Refuse a target with a filter | Turn it into `where` with `equals` | The result of `.for(id)` is one node, that of `.where()` a bulk write; changing one into the other would hide it |
| Cast in a context's path | A new `@shape` member (wire 1.11) | The grammar has it, and readers since 1.8 understand it |
| Filter joined into the quantifier | Refuse | It is the same question, and the wire has that form |
| Refuse outer paths | A new outer reference on the wire and in the IR | No reader has one; it is a feature, not a fix |
| S-expr for a boolean condition | Teach the reader `{"@path": …}` as a condition | Older readers understand the S-expr |
| An older envelope with `nullSubject` and a target reads nobody | Read the target | It keeps the meaning it had |
| A comparison with a missing value is false, its negation true | SPARQL's error, which is neither | `InMemoryDataset` and JavaScript have it so, and `not` and `every` then mean what they say |
| An aggregate is a value of its entity in the IR | Split the conjuncts over FILTER and HAVING | HAVING cannot hold an `or` or a quantifier, and counts are multiplied by other joins |
| A negated condition over several values is `NOT EXISTS` | Document it and point to `some(…).not()` | It stayed within one step of the lowering, and it is what the select, the delete and `InMemoryDataset` should agree on |
| `answerForNobody` in each dataset and in the router | In the lowering only | A lowering cannot answer; it can only refuse, and a request would become an error |
| No new wire forms for a filtered count in a condition, a target with a filter, or an outer path | Add them, with version 1.11 | Each needs the builders, reader, IR and every language library. A small one for later: `["count", {"@path": "friends", "where": …, "whereIndex": 0}]` |
| Two filters on one relation in a select are refused | Answer the second under its label | The answer has one key per relation; a second one is a feature |
| `where(undefined)` adds nothing to a select and throws on a write | One rule for both | `main` ignored it on a select; on a write it could widen the match |
| Unset context among ids throws | Carry `{"@ctx"}` in `subjects` and `@remove` | That needs a new version for a case that never worked |
| Validation depth unbounded by default | Keep 10 with an `sh:Info` | A create or update looks at `conforms` only, so the bad data would still be written |
| `sh:Info` for an explicit `maxDepth` | A violation | The caller asked for the bound |

## Left

Not fixed, as agreed: 3, 4, 7–12, 16–22, 24, 26–30, 33–35, 37, 39–42, 44, 48–52, 54, 58–60, 66–70, 72, 73, 75–84, 86,
87, and the rest of 5 and 6 named above.

### For the backlog

Seen while fixing; none of them gives a wrong answer that is new.

1. `Person.update(…).for('p1')`: an id that is no absolute IRI is written as it stands and is invalid SPARQL
   (`update/plain-id`, the rest of 64). It should be refused where it is given.
2. `expr.arithmetic/power-one` answers a list for one value (the rest of 64).
3. An overwrite answers an array, not `updatedTo` (the rest of 65).
4. A filtered relation with a name, `({chess: p.friends.where(…)})`, is answered under `friends`; without the filter the
   name is used (67).
5. `({m: p.friends.friends.size()})` is one total on the root, but beside any other field it is a count per friend.
6. A field named like a relation another field reads, and a filtered beside an unfiltered read of one relation, are
   refused; they could be answered under their own names.
7. `p.name.equals('Moa').or(p.friends.some(…))` and `p.name.strlen().gt(p.friends.size())` throw "Invalid expression
   input", as on `main`: a computed value takes no quantifier or count as its argument. The other order,
   `p.friends.some(…).or(…)`, works, and so does a count as the argument of a property (`p.age.gt(p.friends.size())`).
8. A `where` with a count on a grouped select is refused, though the lowering could answer it now.
9. A cast names a shape by its label; two registered shapes with one label resolve to the first.
10. `p.nickNames.equals('n1').and(p.nickNames.equals('n2'))` asks a SPARQL store for one value that fits both, so it finds nothing;
    `InMemoryDataset` tests each apart. Two `some(…)` on a relation work. The README says what the store does.
11. A condition on a relation also limits a field that reads the same relation
    (`select((p) => p.friends.name).where((p) => p.friends.name.equals('Moa'))` answers only the friends called Moa). Its negation
    does not. As on `main`. The same holds for an inline filter and a field on the property it reads. The README says so.
12. A count inside a quantifier is slow on an engine that evaluates each sub-select on its own (oxigraph). Such an engine needs the
    count joined once outside the EXISTS, which Jena needs the other way round.
13. Resolved: a sub-shape cannot disallow what its parent requires (see "Disallowing a required property").
14. `forAll([])` on a select, count or ask reads every instance, as on `main`, and the wire has no form for "none of them". An empty list
    should read nobody.
15. An `exists_expr` whose `member` is the outer node drops every `shape_scan` of that node when its filter needs a property of it. The
    lowering writes only the query's own type check there, which the query makes outside as well (a cast writes none). A type check of another
    shape, which only hand-written IR can hold, is lost.
16. On a store with shape graphs, a linked node is read in one graph of its shape's read set, by the rule that a node's data stands in one
    graph. Core writes it that way. Where other software has spread one node over two of these graphs, a query that reads two of its properties
    finds one. An update computed from both (`{hobby: p.bestFriend.name.concat(p.bestFriend.hobby)}`) then deletes the old value and writes
    nothing; a select shows the missing one as `null`. The same holds for the written node's own properties outside the graph of its type.
    Reading each property in every graph, as for a context, must be decided for reads and writes together: a delete by a condition would
    otherwise match more than the select shows.
17. `{add: […]}` for a relation in a create, which only an envelope or an untyped call holds, is dropped without an error.
18. A property is no argument of an already computed value: `p.name.ucase().concat(p.hobby)` throws "Invalid expression input", while
    `p.name.concat(p.hobby)` works.
19. A comparison inside a function still has no value when its property is missing: `.where((p) => Expr.ifThen(p.hobby.equals('Go').not(), 'y', 'n').equals('y'))`
   leaves out a node without a hobby, as on `main`.
20. A cast to the shape a path already has loses the path: `p.bestFriend.as(Person).name.equals('x')` throws "Cannot read properties of undefined",
    as on `main`. `as` returns the bare query shape there, not its proxy.
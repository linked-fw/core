---
date: 2026-12-24
summary: >
  Fixes 21 findings of the DSL-JSON encoder list (backlog 121): lost filters, targets, counts and
  transaction ids, outer paths read as the member's, envelopes core could not read back, what shape
  sync stores, and validation depth. Wire stays 1.10; `SHAPE_HASH_VERSION` is 6. Major.
packages: [core]
---

# 126 — Fixes for the DSL-JSON findings

The findings are numbered as in `docs/backlog/121-dsl-json-encoder-findings.md`, which comes with the
wire contract (its case names are used below). Each was reproduced by a test that fails on `main`
before it was fixed; all of them reproduced.

## PR

**Title:** Queries keep every filter, target and count; envelopes read back; shapes are stored as declared

### Summary

A query could lose part of what it said without a word. A second `.where()` replaced the first, `.for`
and `.where` replaced each other on a write, a filtered `.size()` counted everything, a path of an outer
node was read from the member, and a step after `inTransaction` left the transaction. Each of these is
now written correctly, or refused when a query has no form for it. Envelopes core wrote and could not
read back now read back. Shape sync stores the paths, pattern flags, language constraints and
disallowed properties the code declares, and no longer deletes a shape it then fails to write.
Validation checks nested data at every level.

The wire version stays 1.10: no member was added, and envelopes of older versions read as before.
`SHAPE_HASH_VERSION` is 6, so the next sync rewrites every stored shape once. Major, because queries
that ran with a silently wrong meaning now throw or return other results.

### Changes

- Builders: several `where` calls are joined with AND; a target with a filter is refused on update and
  delete; `inTransaction` holds for every later step; `.for(id)` and `.forAll()` take back `.for(null)`;
  `limit` and `offset` are checked.
- Encoding: filters and counts in computed values, conditions, quantifiers and preloads; casts in computed
  fields, sort keys and mutation values; boolean properties as conditions; a context's own shape.
- Shape sync, Turtle, validation: see the changeset.
- README, `documentation/dsl-json.md`, `dsl-json-llm-prompt.md`, `intermediate-representation.md`.
- Backlog 108 is resolved and removed.

### Verification

- `npm test`: 170 suites passed, 19 skipped; 3021 tests passed, 624 skipped, 0 failed (`main`: 162 and
  2929). The skipped ones are the live Fuseki tests, which were not run.
- `npm run build`, `npm run check:dts` and the test typecheck pass.
- The wire contract's 1349 cases were generated against this build: 14 query cases differ and 10 shape
  cases differ, each explained under "Contract cases that change"; 71 more differ only in the hash.

### Follow-ups

- The contract branch must be regenerated (`npm run contract:update`, a new `CONTRACT_REVISION`), and the
  language libraries follow the changed cases.
- `user.bestFriend.name` on a query context reads `user`'s own `name` (see "Newly found", item 1).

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

### 6, 31, 32. Lost filters and counts

- `p.friends.where(…).size()` is written as the relation's `aggregation: "count"` with `where` and
  `whereIndex`. The field already had all three members.
- `.size()` as an argument (`p.age.gt(p.friends.size())`, an update's new value, `oneOf`) is written as a count.
- A filter before `some`, `every`, `none` or an implicit `some` becomes part of the quantifier's condition; one
  before `preloadFor` is kept.
- A filter with no form where it stands (a computed value, a comparison, `minus`, an earlier relation of a
  quantifier) is refused.
- In SPARQL, a filtered relation is counted over its own traversal, so an unfiltered count or field beside
  it is not filtered.

An older reader accepts a filtered count and counts everything, as it did when the filter was not sent.

Left of 6: `.size().as(label)` still ignores the label.

### 15. A path of an outer node

`p.friends.some((f) => f.name.equals(p.name))` was written as `{"name":{"@path":"name"}}`: true for every
friend with a name. The wire and the IR have no reference to an outer node, so the path is refused in the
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

A property that is required in the parent and disallowed in the sub-shape can never conform. That was so
already when `maxCount` was stated.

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
  it, before the delete is sent.
- 53: a store that answers `null` has no orphans.
- 55 (found by reading; confirmed at 11 levels): the default depth is unbounded. An object that contains itself
  is entered once. A `maxDepth` the caller gives still bounds the descent; what it leaves out is reported as
  `sh:Info`, and `conforms` stays true.

### 13, 38, 36. Small ones

- 13, 38: a context without a value in `{remove}` or `.forAll([…])` throws `UnresolvedContextError` when the
  query is serialized or lowered; a read run with `exec()` resolves to `null`, as for a context elsewhere. The
  wire has room for an id only in those two places; carrying the reference would need a new wire version.
- 36: `limit` and `offset` must be integers of 0 or more, on a select, a sub-select and in `fromJSON`. An older
  envelope with an invalid number is therefore refused where it is read; most stores refused it when it ran.

## Wire version and hashes

| | Before | Now |
|---|---|---|
| `WIRE_VERSION` | 1.10 | 1.10 |
| `SHAPE_HASH_VERSION` | 5 | 6 |

## Contract cases that change

1349 cases, none missing. Queries:

| Case | Finding |
|---|---|
| `select.builder/where-replaced` | 46: both conditions |
| `update.bulk/one-after-where` | 46: refused |
| `context/path-other-shape` | 56 |
| `select.inline-filter/count` | 6 |
| `where.quantifiers/outer-path` | 15: refused |
| `expr.fields/cast`, `expr.fields/sort-cast` | 1 |
| `where.logic/boolean-property`, `-not`, `-or` | 2 |
| `select.target/after-null`, `/several-after-null`, `/all-after-null`, `context/subject-set-after-null` | 47, 57 |

Shapes:

| Case | Finding |
|---|---|
| `shape-hash.shapes/Trail`, `shape-sync.data/Trail`, `turtle.shapes/Trail`, `turtle.options/blank-nodes` | 23 |
| `shape-hash.shapes/Entry`, `shape-sync.data/Entry`, `turtle.shapes/Entry`, `turtle.packages/package` | 23, 25 |
| `shape-hash.shapes/Sealed`, `turtle.shapes/Sealed`, three `maxCount: 0` in `shapes-layer.json` | 43 |
| 71 other `shape-hash.*` and `shape-sync.*` cases | the hash only: `SHAPE_HASH_VERSION` 6 |

## Decisions

| Decision | Alternatives | Why |
|---|---|---|
| Major release | Minor, as fixes | Code that ran now throws, or returns other rows: a second `where`, a target with a filter, an outer path, a deep invalid create |
| Refuse a target with a filter | Turn it into `where` with `equals` | The result of `.for(id)` is one node, that of `.where()` a bulk write; changing one into the other would hide it |
| Cast in a context's path | A new `@shape` member (wire 1.11) | The grammar has it, and readers since 1.8 understand it |
| Filter joined into the quantifier | Refuse | It is the same question, and the wire has that form |
| Refuse outer paths | A new outer reference on the wire and in the IR | No reader has one; it is a feature, not a fix |
| S-expr for a boolean condition | Teach the reader `{"@path": …}` as a condition | Older readers understand the S-expr |
| An older envelope with `nullSubject` and a target reads nobody | Read the target | It keeps the meaning it had |
| Unset context among ids throws | Carry `{"@ctx"}` in `subjects` and `@remove` | That needs a new version for a case that never worked |
| Validation depth unbounded by default | Keep 10 with an `sh:Info` | A create or update looks at `conforms` only, so the bad data would still be written |
| `sh:Info` for an explicit `maxDepth` | A violation | The caller asked for the bound |

## Left

Not fixed, as agreed: 3, 4, 7–12, 16–22, 24, 26–30, 33–35, 37, 39–42, 44, 48–52, 54, 58–60, and the
rest of 5 and 6 named above.

### Newly found

Seen while fixing, older than this work, not fixed:

1. **A nested path of a query context keeps its last step only.** `getQueryContext('user').bestFriend.name` is
   written as `user`'s own `name` (`context/path-nested`): a wrong comparison without a word.
2. A property of a query context selected as a field reads the selected node's own property.
3. A cast names a shape by label; two registered shapes with one label resolve to the first.
4. `.minus((p) => p.friends.size().gt(2))` gives invalid SPARQL.
5. Two unnamed fields on one relation, `[p.friends.name, p.friends.size()]`, share the result key `friends`, and
   the count is lost. Two fields on it of which one is filtered share one traversal.

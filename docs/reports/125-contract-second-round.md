---
summary: The wire contract beyond JSON - ontologies, results, routing, the store protocol, the datasets file, Turtle reading, syncs of whole graphs and shape catalogs, with a reference server; how the cases are made, the decisions, and what is open.
packages: [core]
---

# 125 — The contract, second round

## What was added

All of it is under `translations/contract`, made from core by `npm run contract:update` unless it says otherwise.

| Layer | SPEC | Features | Cases | Where the outcome comes from |
| --- | --- | --- | --- | --- |
| `ontologies` | 25 | 5 | 52 | core's registry and prefix map; the naming rule of the ontology generator |
| `results` | 26 | 14 | 183 | core's `SparqlDataset` on an in-memory SPARQL engine; 20 are rules of the libraries, marked `authored` |
| `routing` | 27 | 8 | 99 | core's `LinkedStorage` and `Transaction`, on recording stores |
| `store` | 28 | 9 | 116 | `RemoteDataset` of the coming `@_linked/server` against a local server |
| `config` | 29 | 4 | 52 | `parseDatasetsConfig`, `graphTargetOptionsFromEnv` |
| `turtle` | 30 | 4 | 33 | core's Turtle reader |
| `sync` | 31–32 | 14 | 80 | `syncOntologies`, `syncShapeGraphs` and their routed forms |
| `catalogs` | 33 | 5 | 45 | `ShapeCatalog`, `withShapeCatalog` |

Also `ontologies.json`, `results-data.json`, `store.json`, `data/core.ttl`, and by hand `server/server.mjs`, SPEC sections 25 to 33 and a stricter schema. `dsl` has 1460 cases and `shapes` 182, with those of the revisions below.

The generator is in `src/test-helpers/wire-contract/`; nothing in core's runtime was changed. The contract version is 1.11.0.

## Decisions

1. **Answers come from a real SPARQL engine** (`oxigraph`, a development dependency), not from `InMemoryDataset`, which refuses most queries. No case is written from the README, whose comments on results are partly wrong.
2. **The store is kept as a copy** in `src/test-helpers/wire-contract/published/` with a check of its hash, since core cannot depend on `@_linked/server`. It is the build of the branch `fix/remote-dataset-gaps` (commit `f570a57`), whose package still says 4.0.2. The files of `@_linked/server-utils` it reads answers with are copies as well.
3. **The new layers are data**: no TypeScript text per case and no Markdown copy.
4. **Values are written with their datatype** (`{"@type", "@value"}`) where JSON does not tell types apart.
5. **Dates on the wire are `{"__dt": ISO}`**; SPEC section 26 names the code that writes them. Libraries also read plain ISO text, and refuse an answer that does not fit, by field. Core does neither, so those cases are `authored`.
6. **The namespace of a vocabulary is taken from its terms**, not from the IRI of the ontology: that of OWL has no `#`. The prefixes of all but `core` are the usual ones, as core states none.
7. **Calls only an untyped language can write** have `untyped: true`, so a library can leave them out by the flag.
8. **The digest leaves Markdown out**, as before: a better sentence breaks no pin. The rule did not change.
9. **Portable graph names are sent unexpanded** by the libraries. The store of `@_linked/server` expands two of them from a cache.
10. **Random names in the sync cases are `{token}`**, and nodes without a label are numbered in the order of the text, so the files are the same on every run.
11. **The ontology mode `default` is refused by the libraries**: it needs an operation that has no envelope.
12. **Loading stores by name is described and has no cases.** A library maps names to stores and never loads code by the text of a file.
13. **The reference server decodes with a shape catalog**, since core cannot follow relations of shapes registered as data only. It leaves out the fixture `PathNode`, whose IRI is that of a shape of core. `/reset` and `--until-stdin-closes` are extras for test runs.
14. **The review comments on PR 443** were checked against the code. Taken over: operand counts, dates, nested lists, labels and grouping in the schema; the case folding of patterns; the order of delete and create in a sync. A key of several steps can be grouped by, so that sentence in SPEC was wrong.
15. **Grouping, `min` and `max` go through the store of a data server.** It always lists `ask`, `groupBy`, `min` and `max`, by the owner's decision, and the server refuses what its own store lacks (501, `unsupported-query-feature`). The generator fails when the store lists anything else. `transactions` waits for `ping`. Everything is upgraded together, so there are no rules for older servers.
16. **The reference server takes ids the client chose**, where the real one answers 403: tests need known ids. SPEC and its README say so.
17. **The reference server runs core's SPARQL store on `oxigraph`**, so that example apps work on it; `--store memory` keeps `InMemoryDataset` for transactions. An app gives its shapes and data as files. It gives a node the classes above its own itself, since the engine infers nothing and core counts on a store that does.
18. **An `xsd:date` is a calendar day in the libraries**: midnight UTC of it on the wire. An instant for such a property is refused or gives the day of its own zone. The two `dsl` cases that write a time of day there show what JavaScript does and have `untyped: true`.

## Checks

The drift test compares every file with what core writes, checks each envelope in every layer against the schema, and the namespace of each vocabulary. A second test runs every query of the corpus through the reference server and lists those core cannot run, and compares the answers of its two stores with those recorded. `npm test` runs both.

## Revision 1.10.5

Made on the fixes of report 126. The wire version stays 1.10, and by its rule the contract version is that plus a revision, so this is 1.10.5 and not 1.11.0. What a library has to change is a list in `translations/contract/README.md`.

- **Compared with the corpus before**: 31 cases differ beyond the hashes, the ones report 126 lists and no other; 74 more differ in a shape hash only; none is gone. Two of `store` changed: `store.transactions/commit-unknown` got two answers (408, 524), and in `store.answers/empty` an empty body is an error of the store itself.
- **Queries the reference server can run**: five more, as report 126 says (`count/aggregate-where`, `expr.aggregates/arithmetic`, `-all`, `select.fields/duplicate`, `where.size/in-quantifier`).
- **New cases**: 70 of `dsl` for what is written now and what core refuses instead of dropping, two of `shapes` (`Translated`: languages and pattern flags), 15 of `results` (`results.conditions` for missing values, computed fields of members), 24 of `store`.
- **Query contexts through a data server.** The server refuses `@ctx`, so its store fills in the value when it sends. The cases record a new copy of that store (commit `f570a57`). They were first written with a stand-in made from the rules alone, and the store sent the same bytes.
- **408 and 524** count as 502 and 504: after a commit or a write the outcome is unknown.
- **The schema** takes an `and` or `or` of one operand, which core writes for `none(p => p.active.not())`.
- **SPEC section 19** is shorter by nine rows of what a library may refuse.
- **The coverage list** read no declaration of `moreShapes.ts`, and gave a reason for `languageIn` and `uniqueLang` that no longer held. Both are tested now.

## Revision 1.10.6

On the last commits of report 126, up to those from the review of its pull request. Compared with 1.10.5, 22 cases of `routing` changed and 44 are new; core's commits changed no byte of an existing case.

- **The made-up answer to a create in `routing`** had another id than the query asked for, which a library that checks it refuses. It has that id now.
- **A write that a store without transactions kept**: after a rollback, a failed query or a failed commit the libraries say `failed`, core says `rolledBack` (finding 101). Eight new cases of `routing`, five steps in all with `library: "failed"`; the others show when `rolledBack` is right.
- **A read of nobody** gives `null`, 0 or false, also when it reaches a server as JSON: finding 90 is fixed in both stores. Three `dsl` cases and five of `results`.
- **A negation over several values** holds when none of them fits, in both stores. Six `dsl` cases and six of `results`, most with an answer the earlier reading would not give.
- **The number of values of a context's property** in a condition had no case: three of `context/path-size*`.
- **Four points the author of a library could not find**: count and ask in a transaction, a select with an unset context, a boolean property alone or last, and sorting by a property of a context. SPEC says each, seven cases show them.
- **From the review of the core fixes**: a count in the list of `oneOf` is written; a filtered path in the sort of a sub-select, a condition made before with a path of an outer node, and a computed value or a context for a disallowed property are refused. Five `dsl` cases. Writes that contradict their mode are refused by the reader, and by the schema: one case of `catalogs`, with 13 envelopes.
- **A list read with an unset context** may be an empty list in a library.

## Revision 1.10.7

After running the five libraries side by side on live servers. Five cases of `store.answers` have a new mark, five of `routing` a made-up answer to a delete that names the ids, and 26 cases are new. The reference server takes the update of the inference trial.

- **Datatypes of native types**: a table in SPEC 2 and a shape with its hash. Java and C# gave `long` the datatype `xsd:long`, the others `xsd:integer`, and Java and C# gave `float` `xsd:float`, so services in two languages rewrote each other's shape graph.
- **A 5xx that is not the server's** leaves a commit or a write unknown. A 502 and 504 stay unknown even with JSON that has an `error`, as before, since the server gives neither. A 501 without a code to a whole-graph query stays a refusal.
- **A query that is not valid ends its transaction.** Core did so already; the libraries committed the rest. Queries core refuses on sending can stand in a case of `routing` for that.
- **An unknown outcome can be tested by code** in a library. For that every write in `store` that may have been carried out has the mark now.
- **Aggregates over members that lack the value**: core gave `null` when one member had none (fixed in `7748d1c`). Six queries with their answers show the values, the conditions and the order. `sum` and `avg`, which no method writes, are in SPEC only.
- **What a reader refuses**: `null` for a target or filter, an unknown operation, and a `@path` beside `@ctx` that is no text.

## Revision 1.10.8

From the open review comments on PR 443, checked one by one. Two cases of `results` did not show what their title says and have another query now; two cases are new.

- **The schema** took two forms that are never written: a grouped select without fields, which core refuses, and `requires` without `op`.
- **The reference server** followed a chain of classes within one graph at a time, cut the connection of a client that sent too much instead of answering 413, and began to count transactions anew at `/reset`, so an old id could end a new transaction.
- **The checks** compared lists and sorted rows without their order. They keep it now, and the schema test also reads what decoding writes again and what the store of a data server sends. The schema check of nested expressions no longer multiplies: 11 seconds became one.
- **Line endings** of the files whose bytes are hashed are fixed for a checkout on Windows.

## Revision 1.10.9

- **A sub-shape cannot disallow what a shape above requires**, nor state a `maxCount` below an inherited `minCount` (finding 108, fixed in `3ebe63e`): a shape that extends another may only narrow it, and no data conformed to both. SPEC said that the inherited `minCount` stays. Three cases of `shape.inheritance` are new.

## Revision 1.11.0

On core with 5.1 to 5.3 and the follow-ups of report 128, whose wire version is 1.11. It includes 1.10.9, which was never published. Against 1.10.8, beside `v`, 28 cases changed, 20 more only in the mark below, and 251 are new. `UPGRADE-1.11.md` is the way there for a library.

- **Written instead of refused**: paths of the nodes around (`where.quantifiers/outer-path`, `/outer-alone`, `/outer-prebuilt`, `select.inline-filter/outer-path`, `select.subselect/outer-path`, `/outer-computed`) and a filter before a later quantifier (`where.quantifiers/filtered-earlier`). `select.nested-paging/order-outer` stays refused, with another message.
- **Another answer**: `results.labels/subselect` and `/filtered`, under the name in the query.
- **An empty `.forAll([])` is nobody**: `select.target/several-none` and `/none-after-one` have another `wire`.
- **The mark `library` is gone**: core has the state `unknown`, and `failed` for a store that kept a write. `outcomeUnknown` is recorded from core's `isOutcomeUnknown`, and equals the mark in every case but one: core calls a 501 without a code to a whole-graph query unknown (finding 122), and that step is out.
- **A boolean property is a condition**, alone and as a part; what is refused beside it has cases of its own.
- **New**: `match`, `sharedAs`, literals of any datatype, quantifiers without a condition, one relation in several sub-selects, query extensions, paths to nodes, more arguments, field sets that keep what differs.
- **An extension made for the cases.** Core has the hook and no extension of its own; `@_linked/geo` is a package apart. `span` is small enough to register in every language, and `extension.json` describes it.
- **Versions** (SPEC 34). The rule is `assertWireVersion`: a writer stamps its own, a reader takes its major. What a 1.10 reader makes of 1.11 was tried with a build of 1.10.
- **The reference server** runs `match`, `sharedAs` and outer paths. It has no extension and answers 400 to those cases; three other new or changed ones it cannot lower.
- **No answer holds a literal of another datatype**: the published code of the data server writes it in a form nobody reads (finding 115).

## Open

- The findings that are left in `docs/backlog/121-dsl-json-encoder-findings.md`.
- Routes of shapes to graphs within a store (`setDatasetForShapes(…, {graph})`) are not covered: they act when a store writes SPARQL.
- When `@_linked/server` is released with this store, compare the released file with the copy and state its version in `STORE_SOURCE`.

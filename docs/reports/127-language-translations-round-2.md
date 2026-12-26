---
summary: Second round of the language libraries - what changed after the owner's review (function arguments, ontologies, restricted shapes, routing by shape, RemoteDataset, config file, catalogs, ontology sync), the comparison of all five on live servers, every autonomous decision, and what is open.
packages: [core]
---

# 127 — Language libraries, round 2: closer to core

Report 124 describes the first round. Where the two differ, this one holds. It replaces plan 125.

## Result

Python, PHP, Rust, .NET and Java write the same DSL-JSON as core for every query their language can express, and refuse the rest. New in this round, in all five:

- `select`, `where`, `orderBy`, `minus`, `update`, `some` and `every` take a function whose argument is the node, as in core.
- Ontologies as modules of terms: core's own vocabularies and those of the app, with the registry and prefixes.
- A runnable example app with its own ontology file and property shapes with real restrictions, run in CI.
- `LinkedStorage`: routing by shape to several backends, each with its own URL, and transactions.
- `RemoteDataset`, the client of `@_linked/server`, with typed results. No SPARQL and no in-memory store.
- Backends from `linked.datasets.json`, shape catalogs, shape sync and ontology sync.

| Part | Pull request |
|---|---|
| Fixes in core, to `main` | #450, report 126 |
| Contract 1.10.8, on #450 | #443, reports 122, 123 and 125 |
| PHP, Python, Rust, Java, .NET, on #443 | #444, #445, #446, #447, #448 |
| Data server | linked-fw/server #246 |

Merge order: #450, #443, then the languages in any order; server #246 stands alone. Use merge commits for #450 and #443: the branches above them hold their commits. Core, server and the libraries are meant to be released together.

## Verification

- Each library passes the 2051 cases of the contract that apply to it, was reviewed on its own, and ran against the reference server.
- All five and core were compared on live servers with the same app: 49 queries and writes gave the same bytes and the same results. Values written by one were read by all others the same, in three time zones. Shapes and ontologies synced by one were left alone by the others.
- The first comparison found six problems. They were fixed in core, in the contract (1.10.7) or in the libraries, and the comparison was repeated on those points.

What still differs between the libraries, each allowed by the contract:

| Point | Who |
|---|---|
| A mistake in a condition, caught inside a transaction: the rest can still be committed, because the mistake shows while the query is built | depends on the mistake; Rust refuses the commit |
| A list select with a query context without a value: `null` or an empty list | `null` in core and Java |
| Reading queries back from JSON | core only |

## Autonomous decisions

Numbers go on from report 124 (1-19). Each library lists its own in `translations/<lang>/docs/report.md`.

| # | Where | Problem | Choice | Alternative | Rationale |
|---|---|---|---|---|---|
| 20 | R1, Python | `Person.name` as the start of every condition | The function form replaces it | Keep both | The owner asked for core's form; two forms double the documentation |
| 21 | R1, Java | `Person.select` is impossible on an interface the user writes | `Person_` stays, as in JPA | Generate the public class from a declaration with another name | The user's own type keeps its own name |
| 22 | R5 | Expanding graph names from a cached registry | Send them as they are | Port the cache | The server resolves them; a stale cache is worse than none |
| 23 | R5 | Transactions were not asked for | Included | Leave out | They are methods of the same store, and `txId` is on the wire already |
| 24 | C | A second `.where` in core replaces the first | It adds; a target together with a filter on a write is refused | Refuse both | The libraries do this already; it can only narrow a query |
| 25 | K | How to test five clients against the real thing | A reference server on core's `InMemoryDataset`, plus recorded cases | Mock servers per language | One truth, and no Fuseki |
| 26 | Git | Fixing core needs a branch of its own | `fix/dsl-json-findings`, PR to `main`, #443 stacked on it | Put it in #443 | The owner asked for one PR below everything |
| 27 | R8 | The config names a store by its npm path | That name maps to the library's `RemoteDataset`; others are registered in code | Load a class by the name in the file | One file for all languages, and a file never decides which code runs |
| 28 | R5, contexts | The server refuses `{"@ctx": …}`, so no query with a context worked through `RemoteDataset` | The store fills in the caller's value when it sends, in core's store too (linked-fw/server PR 246) | Refuse before sending | The query works, and the server never uses its own user for the caller's |
| 29 | Contract | Version after the core fixes | 1.10.5 | 1.11.0 | By rule it is the wire version plus a revision, and the wire stays 1.10 |
| 30 | R5, transactions | The state after a rollback in a store without transactions, where a write was kept | `failed` in the libraries; core says `rolledBack` | Follow core | `rolledBack` would say that the write is gone |
| 31 | R5, transactions | A commit with no clear answer | `unknown` in the libraries; core says `rolledBack` | Follow core | It may have been carried out |
| 32 | C | A target together with a filter on a write, a filtered count in a condition, an outer path in a quantifier | Stay refused, with a clear message | New wire forms and a new wire version | The wire stays the same, and nothing is answered wrongly |
| 33 | R1, .NET | Core's names or those of LINQ | LINQ's (`Any`, `All`, `Count`, `Take`) | Core's, or both | A C# developer expects them, and one name per thing is easier to learn |
| 34 | Contract, datatypes | `long` was `xsd:long` in C# and Java and `xsd:integer` elsewhere, so services rewrote each other's shapes for ever | One table: whole numbers `xsd:integer`, floats `xsd:double`; a named datatype wins | Leave it to each language | The same shape must have the same hash everywhere |
| 35 | Contract, store | A 5xx page of a gateway after a commit: undone or unknown | Unknown, for every 5xx without the server's own JSON | Only 408, 502, 504 and 524 | A write that was kept must not be called undone |
| 36 | R4, transactions | A refused write that the program catches, then `commit` | The commit is refused, as in core. In .NET, Java, Python and PHP wrong data is therefore refused when the query runs, not where it is written | Commit the rest | Core is the reference, and half a transaction is worse than none |
| 37 | R5 | How a user learns that a write may have been carried out | A public flag in every library | A sentence in the documentation | A program has to decide whether to send again |
| 38 | R5, .NET | A list select with a context without a value threw | An empty list, and a way to ask for the value | Keep the exception | Same as the others; a page without a user should not break |
| 39 | C | Grouped `max` was `null` when one member lacked the value | Fixed in #450, though `main` had it too | Backlog | The owner asked that grouping with min and max works; such a query takes 1.5 to 4 times as long |
| 40 | C | A review bot kept finding points in #450 | Fix what a DSL query can reach or what writes wrong data; the rest to the backlog | Fix everything | The pull request has to end |
| 41 | R9 | Reading Turtle | A library where one keeps every value as written (Rust `oxttl`, Java RDF4J as an optional artifact), a reader of its own in .NET | One reader per language | Other .NET packages rewrite IRIs or numbers, so graphs would differ |

## Open, for the owner

1. **Python:** shapes are classes with annotated fields; core uses decorators.
2. **.NET:** LINQ's names (`Any`, `Count`, `Take`) instead of core's.
3. **Reading queries from JSON** is in none of the libraries. Only a server needs it.
4. **`.forAll([])`** reads everybody in core and in the libraries (backlog 121, finding 109).
5. **Core calls a commit without a clear answer `rolledBack`** (finding 89); the libraries say `unknown`.
6. **Core has one query context for the whole process**; the libraries keep one per request or task.
7. **Server #246** carries a minor changeset with a note on what changes; it could be a major.

Known defects of core that were left are in `docs/backlog/121-dsl-json-encoder-findings.md`, the most harmful first, and in the backlog of report 126. The first is a wrong page on Jena when a sorted, paged query compares with a property of a context.

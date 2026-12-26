---
summary: >
  Five libraries (Python, Rust, Java, .NET, PHP) that write core's DSL-JSON byte for byte and list, print and
  sync shapes, each with its own idiomatic DSL, tested against one contract generated from core: how they were
  built, the rules they follow, every decision, and what a next language must watch for.
packages: [core]
---

# 124 — Language translations

## PR

### Summary

Core's query DSL exists in Python, Rust, Java, .NET and PHP. Whatever the TypeScript DSL can express, each can
express, and the JSON is the same byte for byte; each can also list its shapes, write them as Turtle and sync
them to a store. The five share one contract, `translations/contract`, generated from core and pinned by
version and digest.

### Changes

| Part | Branch | PR |
|---|---|---|
| Contract, this report, core findings | `claude/fervent-hamilton-wc7scp` | 443, into `main`, goes first |
| PHP | `translations/php` | 444 |
| Python | `translations/python` | 445 |
| Rust | `translations/rust` | 446 |
| Java | `translations/java` | 447 |
| .NET | `translations/dotnet` | 448 |

The language PRs are stacked on the contract branch. Each touches only `translations/<lang>` and one workflow.

### Verification

Contract 1.10.4: 1174 query cases (1007 with JSON, 167 refused) and 175 shape cases.

| Language | JSON identical | Shape cases met | Tests | CI |
|---|---|---|---|---|
| PHP | 1006 of 1007 | 175 | 1709 | 8.2 to 8.5 |
| Python | 1007 of 1007 | 175 | 1806 | 3.11 to 3.14 |
| Rust | 1006 of 1007 | 175 | 217 (one test runs many cases) | stable and 1.88 |
| Java | 1007 of 1007 | 175 (2 by not compiling) | 1714 | JDK 17 and 21 |
| .NET | 1007 of 1007 | 175 (1 by not compiling) | 1568 | net8.0 and net10.0 |

The missing one is `select.size/label` in PHP and a string with a lone surrogate in Rust: neither can be
written there. Every library was reviewed by somebody who had not written it, with new queries compared with
core, and all five side by side: 233 checks per language, no other bytes than core.

### Deviations

- Decoding JSON, result mapping, ready-made datasets, validation of stored data, and the graph-routed and
  ontology syncs are not part of this (see Layers).
- Where core loses something without a word, the libraries refuse or differ on purpose: decisions 10, 11, 14, 15.

### Follow-ups

- Core's own 61 findings, with a "Fix first" list: `docs/backlog/121-dsl-json-encoder-findings.md`.
- No library has synced to a live store; the suites use recorded answers.
- Nothing is published. Package names and versions are placeholders to decide on.
- Contract: a case for a shape given as raw data with empty texts, empty lists and false marks. PHP and .NET
  had a wrong hash there. The others were checked for empty texts, not all for empty lists and false marks.
- Open review comments on PR 443 (24 December, 01:51 UTC), none about JSON a library writes: include `SPEC.md` and `README.md` in
  the digest; fail on a case without its `ts`; count every dispatch in `sent` cases; stricter schema for `@date`, operand
  counts, nested `@list`, a label `@id`, and `having` without `groupBy`; name Unicode case folding in SPEC section 14
  (the libraries were compared with Node itself); say in section 24 that a sync can delete before a create is refused (finding 61).
- An average: the wire has `avg`, but no DSL can write it, core's included.
- Moving to repositories: the contract's location is one setting per library (K-b).

## Details

### Layers

| Layer | Contents |
|---|---|
| **dsl** (first) | shape declaration (all property options, inheritance, complex paths, lists, owned, nodeKind), select/sub-select/filters/quantifiers/casts/expressions/`Expr`/sorting/paging/minus/`$type`/grouping/preload, count, ask, create/update/upsert/delete (all modes), graph and triples queries, `from`/`into`, query context, `txId`, dynamic builders, `FieldSet`; everything to DSL-JSON |
| **shapes** (second) | the registry (all shapes, by IRI, by target class, sub- and super-shapes), shapes to Turtle, `syncShapes`/`syncShape` with the hash skip, sent as DSL-JSON envelopes through a small dataset interface the user implements |

Deferred, not part of this plan: decoding DSL-JSON to builders, SPARQL lowering and result mapping,
ready-made datasets and storage routing, SHACL validation, graph-routed and ontology sync, live
queries. A `dsl` or `shapes` feature that only exists because of JavaScript is marked `n/a` with its
reason in the language's feature matrix; every `n/a` was checked.

### Contracts and rules

- **K-a Version.** The wire version is core's `WIRE_VERSION` (`src/queries/wireVersion.ts`, 1.10 now).
  `translations/contract/version.json` holds `{wireVersion, contractVersion, digest}`.
  `contractVersion` is `<wireVersion>.<revision>`; the revision goes up when the corpus changes and the
  wire format does not. `digest` is a sha256 over the corpus files, computed as the contract README says.
  A core test fails when `WIRE_VERSION`, the corpus or the digest disagree with what core produces.
- **K-b Pin.** Each library has a `WIRE_VERSION` constant it stamps as `v`, and a
  `translations/<lang>/contract.lock.json` `{contractVersion, digest}`. A test in the language fails when the
  lock differs from `version.json`. The contract's location is configured in one place, default
  `../contract`, override `LINKED_CONTRACT_DIR`, so moving it to a repository changes one line.
- **K-c Corpus.** Generated from the real TypeScript core, never typed by hand:
  - `shapes.json`: the fixture shapes, language neutral. Every language declares the same shapes in its
    own DSL, and a test compares its declared metadata with this file.
  - `cases/<layer>/<feature>.json` (layers `dsl`, `shapes`): an array of `{id, title, ts, wire, …}`. `ts` is the TypeScript source
    of the query (for humans), `wire` the exact `JSON.stringify(query.toJSON())` string. `shapes` cases
    add Turtle and sync scenarios (K-f).
  - `refusals`: cases with `error` instead of `wire`, for input that core refuses. A language refuses it
    too: at compile time where its types make it impossible (listed by id), else with an error.
  - `features.json`: every feature id with its layer and case ids; the source of each language's matrix.
- **K-d Equality** is byte equality with `wire`: key order, number formatting (`1`, not `1.0`),
  escaping and dates as `JSON.stringify` writes them. No normalising before comparing.
- **K-e Coverage.** Every language's suite loads the corpus and fails on a case id it has no
  implementation for and on one it implements that does not exist. An expected value is only ever read
  from the corpus by the assertion; library or fixture code never reads the corpus.
- **K-g Where a case is silent** (core and a language can disagree outside the corpus):
  1. For a query core writes, a library writes the same bytes or refuses; never other bytes, also when
     core's look wrong. Ids are written as given: prefixes are not expanded in them.
  2. It may refuse, with the fix in the message, a query of which core silently loses a part (a filter
     before `.some()`, a `null` subject), as long as no case shows core writing it.
  3. It may write a query that core's builder cannot express or crashes on, only when core's `fromJSON`
     reads the envelope and writes the same bytes again; the report lists these under "Beyond core".
  4. `condition and quantifier` works in either order in every language and writes what core writes for
     `quantifier.and(condition)`, the quantifier first; the same for `or`. The two refusal cases
     `where.quantifier-logic/condition-first*` are met this way.
- **K-f Sync scenarios**: the shapes to sync, the answers the dataset gives, and the exact envelopes it
  must receive, in order. No live store is needed for any suite.

### How each DSL reads

One query, run in all six with the same bytes:

```
TS      Book.select(b => [b.title, b.author.name]).where(b => b.coAuthors.some(a => a.name.equals('Bo')).and(b.pages.gt(300))).orderBy(b => b.price, 'DESC').limit(10)
Python  Book.select(Book.title, Book.author.name).where(Book.co_authors.any(Author.name == "Bo") & (Book.pages > 300)).order_by(Book.price, descending=True).limit(10)
Rust    Book::select(|b| (b.title(), b.author().name())).filter(|b| b.co_authors().any(|a| a.name().eq("Bo")) & b.pages().gt(300)).order_by_desc(|b| b.price()).limit(10)
Java    Book_.select(b -> fields(b.title, b.author().name)).where(b -> b.coAuthors().any(x -> x.name.eq("Bo")).and(b.pages.gt(300))).orderBy(b -> b.price, DESC).limit(10)
C#      Linked<Book>.Where(b => b.CoAuthors.Any(a => a.Name == "Bo") && b.Pages > 300).OrderByDescending(b => b.Price).Take(10).Select(b => new object?[] { b.Title, b.Author!.Name })
PHP     Book::select("title", "author.name")->where(fn($b) => $b->coAuthors->some(fn($a) => $a->name->equals("Bo"))->and($b->pages->gt(300)))->orderBy("price", "DESC")->limit(10)
```

Architecture in every library: shape metadata, a typed DSL, one immutable query model, one encoder with its own
JSON writer. Shapes are classes with typed attributes (Python), structs with a derive macro (Rust), annotated
interfaces from which a processor generates `Person_` (Java), attributed classes read through expression trees
(.NET), and attributed classes with closures over proxies (PHP). Each has `README.md`, `FEATURES.md` (every
feature of the contract and how it reads) and `docs/report.md` (its own decisions, "Beyond core", limits).

### Differences between the libraries that are kept

- .NET follows LINQ: `Take(3).Take(9)` is 3. In the others the last limit wins, as in core.
- Two counts compared: Python, Rust and PHP write what core can read back; Java and .NET refuse.
- PHP's `count()` and `exists()` run the query; `toCount()` and `toAsk()` build it.
- Contexts: a value in Rust and Java, per thread or task in Python, a `using` scope in .NET, process-wide `set`
  or scoped `with` in PHP.
- Rust registers shapes explicitly. A forgotten one that no query names cannot be noticed, and a sync that
  deletes orphans would remove it from the store.
- Regular expressions mean what they mean in JavaScript; each report lists the rare patterns its engine cannot do.

### Checklist for a next language

What the reviews found, each first missed by at least one library. Check each against core by running it.

1. A context given to for/forAll (select, update, upsert, delete) is resolved AT THE CALL: value known then → its id, else {"@ctx"}. A query kept and serialized later must not read a newer value. Check every other slot against core too. A process-wide mutable context store is dangerous in servers: offer a scoped form and document it.
2. `having` on a group key that is a many-relation, `$type` or a class-only relation writes the key's plain path ("having":{"friends":{"@id":…}}), never `.some`.
3. Field names that are array indexes ("2","1"): core writes them first, ascending. Same order or a refusal; groupings too.
4. Mutable inputs (dates, lists, maps, sets) are copied when given; changing them later must not change a built query.
5. On update and delete, a target and a filter together are refused, whichever comes first (also forAll after where). A corpus case like update.bulk/one-after-where is written as the query that results.
6. `pattern` has JavaScript's meaning (\s \d . classes, UTF-16 units): never refuse data core accepts because the host regex differs; document what cannot be matched.
7. A property whose nodeKind allows literals can be compared with a literal.
8. Docs: redeclaring a property does not inherit pattern, lengths, ranges, `in`; say to repeat them.
9. Iterating or truth-testing a query proxy by mistake must fail loudly.
10. Invalid Unicode in Turtle is refused as in JSON, except where core writes a lone surrogate raw into Turtle (Java does the same).
11. README shapes use full IRIs for paths: a prefixed path is stored unexpanded and matches no data after a sync.
12. Pin every CI action to a commit SHA with the version in a comment.
13. Two members mapped to one wire label: the declaration fails.
14. A bare boolean property as a condition: core writes `{"@path":…}` only in the forms the corpus shows (and cannot read them back). In every form core's builder refuses (e.g. `rank > 1 && onDuty`), refuse and name the fix (compare with true, which writes `{"onDuty":true}`).
15. A cast inside a computed value: core drops it in the forms it writes; where core refuses or crashes, refuse. Never write a cast-less path core does not write.
16. A native regex object as `pattern`: accept it only when it means the same in JavaScript, flags included.
17. The default package or namespace of a shape must not depend on how the program is started.
18. A builder step after "in transaction": core silently loses the txId; refuse the step.
19. One-shot iterables are materialised when given; unordered sets as values are refused or have a stable, documented order.
20. Converting an expression to a string (interpolation, toString in a value) must not become a literal silently.
21. A count as an operand (`a.count + readings.count()`, `a.count > readings.count()`): core writes the bare path. Same bytes or refuse; refuse.
22. A filter on a literal property before a count, and a filter before a further step then a count: refuse unless a case shows core writing it.
23. Two different shapes with one IRI: fail when registering, syncing or writing Turtle, naming both types. Syncing with only the built-in shapes registered is refused only with orphan scope `all` (decision 19).
24. Generated code must not shadow or capture the user's names, and a property named like a DSL method (`count`, `where`, `Equals`) must not silently change what a call means.
25. Deep or long input (a list of 10,000, 10,000 conditions) must not crash the process.
26. A graph patch keeps the caller's order of insert and delete. An empty result name is refused.
27. A disallowed property that is not the last one declared keeps its declared place: for `Doctor {boss; @Disallowed skills; field; patients}`, `selectAll()` in core is `["boss","skills","field","patients",…]`. Check selectAll, FieldSet.all, nested selectAll and the sync create. No contract case shows it.
28. The size of a context's set (`ctx.as(Patient).contacts.size() > 1`): core writes `["count",{"@path":"contacts"}]` and loses the context. Same bytes or refuse; refuse.
29. An expression joined into a NAME or an ID, not only a value (`as("n" + p.blood)`, `ref("urn:" + p.name)`, delete/for/with-id), must not become a literal silently.
30. A condition on a relation known by class only (`pastWards.as(Ward).some` or `pastWards.some`) depends on what is registered: a shape used in the query but not registered must be loud, not change the bytes.
31. Numbers are checked against min/max as the number that is written (float 0.1 against 0.1). Mutable values are copied when given.
32. Overflow errors on deep input come out as the library's own error from every entry point: not(), groupBy, toString/repr, nested create, any-in-any.
33. A path of the OUTER node inside a quantifier or filter (`p.friends.some(f => f.name == p.bestFriend.name)`): core writes it as a path of the member, so it means something else (SPEC, `where.quantifiers/outer-path`). Ruling (decision 14): on a SELECT write core's bytes where core writes them, and say so in the README (common mistakes); in the condition of an UPDATE or DELETE refuse it, since it can change or delete far too much. Where core's builder refuses or crashes (the outer node itself: `sequels.contains(v)`, `any(c => c == v.lead)`), refuse everywhere. A language whose syntax cannot tell outer from member (Python's class attributes) documents what a path inside `any` means.
34. A shape source that can only be read in part (a missing dependency, a file that fails to load) must be an error, never a shorter list: a sync with orphans would delete live shapes.
35. Two result fields with one name: refuse, naming both, unless a case shows core writing it.
36. An instance or record given as update data must not write a language's default values (`""`, 0, false) the user did not set.
37. Native semantics that cannot be sent (a set with its own comparer, order or arithmetic on an enum): refuse.
38. A property annotation that is ignored (non-public, static, default method): an error, not a shape without the property.

### What was done

| Step | Scope | Depends on | Status | Landed / report | Notes |
|---|---|---|---|---|---|
| K1 | contract, dsl corpus, core drift test | – | done | `1e749a5..8ba1e10`, docs/reports/122 | 923 JSON + 152 refused cases, 87 features; core suite green (2936); 22 findings in core, in docs/backlog/121 |
| K2 | shapes corpus | K1 | done | `6220c27..7a58f59`, docs/reports/123 | contract 1.10.1, then 1.10.2 (`97e6960`): 168 cases, and 1085 dsl; core suite green (2938); 44 findings in docs/backlog/121 |
| K4 | contract 1.10.3: the traps from the reviews as cases, review comments | reviews | done | `fcd4a6b`, reports 122, 123 | 1151 dsl and 172 shapes cases; the spec's rule for `xsd:date` was wrong and is corrected; 54 findings in docs/backlog/121, with a "Fix first" list; every language takes it over |
| X1 | side-by-side review of all five | all | done | 233 checks per language | no library wrote other bytes than core; 5 points aligned (decisions 15 to 18), one new core bug (finding 56) |
| K5 | contract 1.10.4: 16 more review comments | X1 | done | `966248e`, reports 122, 123 | all 16 valid; 26 new cases (1174 dsl, 175 shapes), seven corrections in SPEC; findings 57 to 60; every language takes it over |
| PY1, PY2 | Python | K1, K2 | done, PR open | PR 445, `7fb502b..77a282e`, translations/python/docs/report.md | contract 1.10.4: 1007 same, 152 refused, 13 cannot be written, 2 met by K-g(4); shapes 175 of 175; 1806 tests; CI green on 3.11 to 3.14; review findings (0 high, 5 medium, 9 low) fixed or documented |
| RS1, RS2 | Rust | K1, K2 | done, PR open | PR 446, `31f15c4..b752f9d`, translations/rust/docs/report.md | contract 1.10.4: 1006 same, 1 not expressible, 167 refusals covered; shapes 175 of 175; CI green, also on 1.88; review findings (3 high, 5 medium, 7 low) fixed; patterns that could exhaust memory are refused |
| JV1, JV2 | Java | K1, K2 | done, PR open | PR 447, `31f15c4..d2e5f21`, translations/java/docs/report.md | contract 1.10.4: 1007 same, the rest refused or not compiling, 2 met by K-g(4); shapes 173 of 175 and 2 do not compile; 1714 tests; CI green on JDK 17 and 21; review findings (2 high, 7 medium, 9 low) fixed or documented |
| NT1, NT2 | .NET | K1, K2 | done, PR open | PR 448, `5af5f06..e8f354f`, translations/dotnet/docs/report.md | contract 1.10.4: 1153 dsl cases written, 19 do not compile, 2 met by K-g(4); shapes 174 of 175 and 1 does not compile; 1568 tests; CI green on net8.0 and net10.0; review findings (3 high, 4 medium, 9 low) fixed or documented |
| PH1, PH2 | PHP | K1, K2 | done, PR open | PR 444, `31f15c4..2390531`, translations/php/docs/report.md | contract 1.10.4: 1006 same, 165 refused, 2 met by K-g(4), 1 not expressible; shapes 175 of 175; 1709 tests; CI green on 8.2 to 8.5; review findings (4 high, 6 medium, 5 low) fixed |

### Decisions taken without the owner

| # | Where | Problem | Choice | Alternative | Rationale |
|---|---|---|---|---|---|
| 1 | scope | "pho" in the request | PHP | – | the only language it can be |
| 2 | scope | "you will build them in rust" | read as "in this repo"; each library is written in its own language | one Rust core with bindings | the rest of the request asks for a native DSL and folder per language |
| 3 | scope | the request ends mid-sentence ("Make a branch that implements") | one branch per language, plus the contract branch | one branch for all | matches "build each in a branch" |
| 4 | scope | which features beyond DSL → JSON | listing shapes, shapes to Turtle, syncing shapes (the owner: DSL → JSON first, these are nice to have); the rest deferred | the graph-routed and ontology syncs too | plain `syncShapes` needs only DSL-JSON and a dataset interface |
| 5 | contract | keeping five libraries equal | a corpus generated from core, compared byte for byte, with a pinned version and digest | a prose spec per language | drift fails a test instead of being noticed later |
| 6 | contract | where it lives now | `translations/contract` on its own branch; language PRs are stacked on it | a copy per language | it becomes the shared repository unchanged |
| 7 | waves | pilots first or all languages at once | all five at once after K1 (the owner) | two pilots, then three | faster; contract gaps go to one contract agent, so the five never fix them differently |
| 8 | contract | core's encoder has oddities and bugs (docs/backlog/121) | the languages reproduce them; core is not changed | fix core first | identical JSON is the goal, and a wire change is the owner's call; ⚠ risky: a later fix in core means a contract revision in every language |
| 9 | contract | core and a language disagree where no case exists | rule K-g: same bytes or a refusal; more than core only when core can read it back; and/or with a quantifier in either order | every library exactly as strict as core | identical JSON stays absolute, and `a && b` that works only one way round is a trap |
| 10 | dsl | a second `.where()` replaces the first in core; SQLAlchemy, Eloquent, diesel, jOOQ and LINQ add | every language **adds** (joined with `and`, as one `.where(a.and(b))` in core), on selects, updates and deletes; README says that core replaces. A case about replacing is written as the query that results | replace, as in core (my earlier ruling) | safety first: a filter lost without a word on a delete is data loss, and the DSL is free while the JSON for the meaning is the same. The owner may want core to change too |
| 11 | dsl | in core, a target on an update or delete silently replaces its filter and the other way round | every language refuses the combination | the same bytes as core | a filter lost on a delete is data loss; nothing that core can express is lost, since the resulting query can be written directly |
| 12 | review | contexts in `{remove}`: PHP reads them at the call, core and Python when the JSON is written | when the JSON is written, as core does (contract 1.10.3 has the cases) | at the call | identical JSON |
| 13 | dsl | a bare boolean property as a condition (`rank > 1 and on_duty`) | only the forms core writes; others are refused with the fix `== true` | write `{"onDuty":true}` everywhere | that would change bytes core writes today; core cannot read its own form back, so the owner should fix it in core first (docs/backlog/121) |
| 14 | review ⚠ risky | a path of the outer node inside a quantifier reads as a path of the member (core finding 15) | selects write core's bytes, with a warning in each README; updates and deletes refuse it where the language can see it | refuse it everywhere | the contract has a case for the select; a delete with such a condition can remove far more than intended |
| 15 | cross-language review | a second target on an update or delete (`for(x).forAll()`) | refused in all five | the last one wins, as in core | forgetting a target can change every node; same reasoning as decision 11 |
| 16 | cross-language review | PHP inferred `xsd:string` for a plain string, so the same shape hashed differently | PHP gives no datatype, as core and the others | give `xsd:string` in all | two apps syncing one shape would overwrite each other; core's hash decides |
| 17 | cross-language review | Rust wrote string ids with a registered prefix unexpanded | refused, naming `prefixed()` | expand silently | the query would hit nothing; Rust keeps ids explicit |
| 18 | cross-language review | orphan scopes had four names | owned namespaces / all everywhere | leave each | nothing is published yet, so renaming is free |
| 19 | contract 1.10.4 | a sync with only the built-in shapes registered was refused everywhere | refused only with orphan scope `all`, where it would delete every shape in the store | refuse always | core allows the rest and nothing is lost by it; `all` stays a safeguard of ours |

---
summary: >
  Master plan: translate core to Python, Rust, Java, .NET and PHP. Each library lives in
  translations/<lang>, offers its own idiomatic shape DSL, produces DSL-JSON byte-identical to the
  TypeScript core, and can list and sync its shapes, all tested against one shared, version-pinned
  conformance corpus in translations/contract.
packages: [core]
---

# 122 — Language translations (master plan)

## Goal

- Five libraries: Python, Rust, Java, .NET, PHP. Each will become a repository of its own that depends on
  a shared contract repository; for now everything of a language is in `translations/<lang>` and the
  contract is in `translations/contract`.
- **Same**: which queries can be expressed, and the DSL-JSON they serialize to (byte for byte).
- **Free**: the DSL. Each uses the best features of its language to declare shapes and write queries;
  elegant and easy beats close to TypeScript.
- **Every DSL feature** core has today exists in every language, tested per feature.
- **Also**: listing the registered shapes, writing them as Turtle, and syncing them to a store.

## How to use this plan

The master spawns one background agent per step, waits, checks the landed commits and the report's
`## PR` part, has sensitive steps reviewed independently, updates the status table, and starts the
steps that became possible. After a restart, the status table plus `git worktree list` is the state.

## Where the steps land

| Work | Branch | Lands |
|---|---|---|
| Plan and contract (K steps) | `claude/fervent-hamilton-wc7scp` | its own PR into `main` |
| Language `<lang>` | `translations/<lang>`, cut from the contract branch | one PR per language, based on the contract branch (stacked) |

One PR per language, opened when all its layers are done. Agents commit and push to their own branch
after every phase (the machine is ephemeral). A contract change is merged into the language branches,
never rebased. Nobody merges a PR.

## Layers

| Layer | Contents |
|---|---|
| **dsl** (first) | shape declaration (all property options, inheritance, complex paths, lists, owned, nodeKind), select/sub-select/filters/quantifiers/casts/expressions/`Expr`/sorting/paging/minus/`$type`/grouping/preload, count, ask, create/update/upsert/delete (all modes), graph and triples queries, `from`/`into`, query context, `txId`, dynamic builders, `FieldSet`; everything to DSL-JSON |
| **shapes** (second) | the registry (all shapes, by IRI, by target class, sub- and super-shapes), shapes to Turtle, `syncShapes`/`syncShape` with the hash skip, sent as DSL-JSON envelopes through a small dataset interface the user implements |

Deferred, not part of this plan: decoding DSL-JSON to builders, SPARQL lowering and result mapping,
ready-made datasets and storage routing, SHACL validation, graph-routed and ontology sync, live
queries. A `dsl` or `shapes` feature that only exists because of JavaScript is marked `n/a` with its
reason in the language's feature matrix; the master approves every `n/a`.

## Contracts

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

## DSL direction per language

Settled so that agents start at tasks mode. The details inside each are the agent's.

| Language | Shapes | Queries |
|---|---|---|
| **Python** 3.11+, no runtime dependencies | classes with typed descriptors, `@linked_shape` | SQLAlchemy-like: `Person.select(Person.name, Person.friends.name).where(Person.name == "Semmy")`; operators `== != < > & \| ~ + -`; named fields as keyword arguments; type hints checked with mypy |
| **Rust** stable, workspace | structs with `#[derive(Shape)]` and `#[property(...)]` | generated typed paths: `Person::select(\|p\| (p.name(), p.friends().name())).filter(\|p\| p.name().eq("Semmy"))`; `& \| ! + -` overloads; wrong types do not compile |
| **Java** 17+ | annotated classes; an annotation processor generates the typed query model (the Querydsl / JPA metamodel convention) | `Person_.select(p -> List.of(p.name, p.friends.name)).where(p -> p.name.eq("Semmy"))`, immutable fluent builders |
| **.NET** (net8.0 + net10.0) | attributed classes with properties | LINQ-style expression trees: `Linked.Select<Person>(p => new { p.Name, Friends = p.Friends.Select(f => f.Name) }).Where(p => p.Friends.Any(f => f.Name == "Moa"))` |
| **PHP** 8.2+ | classes with attributes on typed properties | closures over typed proxies: `Person::select(fn ($p) => [$p->name, $p->friends->name])->where(fn ($p) => $p->name->equals('Semmy'))`; PHPStan at a high level |

All: builders are immutable; labels on the wire are the shape's labels (camelCase in the corpus), with
the language's own naming convention in code mapped to them and an explicit override; every query is
also expressible dynamically (shape IRI or class plus label strings).

## Rules for every step

- Work only in your own worktree and branch. Never switch the branch of `/home/user/core`.
- A language agent writes only under `translations/<lang>/` and one workflow,
  `.github/workflows/translations-<lang>.yml` (path-filtered, `contents: read`, no secrets).
- The contract is changed only by its own agent. A corpus case that looks wrong or a missing feature is
  reported to the master with a minimal example; it is not worked around.
- If core itself has a bug, the corpus records what core does. Report it; do not change `src/` behaviour.
- Tests first per feature: the corpus suite, plus unit tests of what the corpus cannot show (type errors,
  immutability, refusal messages, API ergonomics). Never skip, weaken or special-case a test to be green.
- No stubs that look finished: what is not implemented is `todo` in the matrix.
- `translations/<lang>/FEATURES.md` is the matrix: feature id, status, how it reads in this DSL, tests.
  A test checks it against `features.json`.
- Each library has a README (install, shapes, one example per feature group, testing) and `LICENSE`
  (MPL-2.0 headers only where core has them; the repository's licence applies).
- Idiomatic structure, naming, packaging metadata, formatter and linter of the language. No publishing.
- The step's report is `translations/<lang>/docs/report.md` (contract: `docs/reports/`), in two parts,
  `## PR` and `## Details`, extended per layer.
- Commit messages, reports and PR bodies never name the AI tooling; code comments never name steps.
- Independent review of every language before its PR (held-out queries written in both TypeScript and the
  language, compared byte for byte).

## Starter brief for a language step

1. Read this plan, then `translations/contract/README.md`, `SPEC.md`, `shapes.json`, `COVERAGE.md`, and cases
   as you reach their feature. When SPEC and a case disagree, the case wins. Core's source may be read to
   settle a doubt; a gap in SPEC found that way is reported.
2. **Design the DSL before the encoder.** Write the README's examples first, as a developer of the language
   would like to read them, covering: declaring shapes, fields, nested and filtered relations, sub-selects,
   named results, conditions with and/or/not and quantifiers, expressions, sorting, grouping, mutations
   with set changes and computed values, context, dynamic queries. Then build to those examples.
3. **The bar is a library people choose to use**: discoverable by autocomplete, checked by the compiler or
   type checker as far as the language allows, errors that name the shape, the property and the fix, no
   ceremony in the common case, no TypeScript accents (no `equals` where the language has `==`).
4. Architecture: shape metadata → typed DSL → one internal query model (plain immutable data) → one
   encoder with its own JSON writer. The DSL never builds JSON strings, and the encoder knows no DSL.
5. Core's oddities (SPEC section 19) are reproduced, because the JSON must be identical. Keep each in one
   place with a comment that says it follows the wire, so it is easy to remove when core changes.
6. The corpus suite: every case written as a query in this DSL, in readable test code by feature (these
   double as documentation), never generated from the expected JSON and never by a generic interpreter of
   `ts`. Use the idiomatic typed DSL wherever it can express the case; the dynamic API is for the cases
   about dynamic building. A case the types make impossible is on the "not expressible" list with its reason;
   where the language can prove that (compile-fail tests, type-checker tests), it does.
7. The query model and envelopes are exposed as `to_json()` or the language's equivalent, returning the exact
   string; a query is run through a small dataset interface the user implements (envelope in, JSON out). No
   dataset implementation ships except a recording one for tests.
8. Commit and push after each phase. The machine is shared by five agents (4 cores, 15 GB): limit build
   parallelism to 2 jobs, and stop build daemons when done.

## Steps and waves

| Wave | Steps |
|---|---|
| 0 | K1 contract: dsl |
| 1 | PY1, RS1, JV1, NT1, PH1 in parallel · K2 contract: shapes |
| 2 | `<lang>`2: the shapes layer, matrix complete, review, PR; per language, as each is ready |
| 3 | cross-language review, wrap-up |

## Status

| Step | Scope | Depends on | Status | Landed / report | Notes |
|---|---|---|---|---|---|
| K1 | contract, dsl corpus, core drift test | – | done | `1e749a5..8ba1e10`, docs/reports/122 | 923 JSON + 152 refused cases, 87 features; core suite green (2936); 22 findings in core, in docs/backlog/121 |
| K2 | shapes corpus | K1 | done | `6220c27..7a58f59`, docs/reports/123 | contract 1.10.1, then 1.10.2 (`97e6960`): 168 cases, and 1085 dsl; core suite green (2938); 44 findings in docs/backlog/121 |
| K4 | contract 1.10.3: the traps from the reviews as cases, review comments | reviews | done | `fcd4a6b`, reports 122, 123 | 1151 dsl and 172 shapes cases; the spec's rule for `xsd:date` was wrong and is corrected; 54 findings in docs/backlog/121, with a "Fix first" list; every language takes it over |
| X1 | side-by-side review of all five | all | done | scratch harness, 233 checks per language | no library wrote other bytes than core; 5 points aligned (decisions 15 to 18), one new core bug (finding 56) |
| K5 | contract 1.10.4: 16 more review comments | X1 | done | `966248e`, reports 122, 123 | all 16 valid; 26 new cases (1174 dsl, 175 shapes), seven corrections in SPEC; findings 57 to 60; every language takes it over |
| PY1, PY2 | Python | K1, K2 | done, PR open | PR 445, `7fb502b..77a282e`, translations/python/docs/report.md | contract 1.10.4: 1007 same, 152 refused, 13 cannot be written, 2 met by K-g(4); shapes 175 of 175; 1806 tests; CI green on 3.11 to 3.14; review findings (0 high, 5 medium, 9 low) fixed or documented |
| RS1, RS2 | Rust | K1, K2 | done, PR open | PR 446, `31f15c4..564363b`, translations/rust/docs/report.md | contract 1.10.3: 986 same, 1 not expressible, 116 refused at run time, 46 at compile time, 2 met by K-g(4); shapes 172 of 172; CI green, also on 1.88; review findings (3 high, 5 medium, 7 low) fixed; patterns that could exhaust memory are refused |
| JV1, JV2 | Java | K1, K2 | done, PR open | PR 447, `31f15c4..f1765c0`, translations/java/docs/report.md | contract 1.10.3: 987 same, 98 refused, 64 do not compile, 2 met by K-g(4); shapes 170 of 172 and 2 do not compile; 1670 tests; CI green on JDK 17 and 21; review findings (2 high, 7 medium, 9 low) fixed or documented |
| NT1, NT2 | .NET | K1, K2 | done, PR open | PR 448, `5af5f06..93cf40e`, translations/dotnet/docs/report.md | contract 1.10.3: 1130 dsl cases written, 19 do not compile, 2 met by K-g(4); shapes 171 of 172 and 1 does not compile; 1538 tests; CI green on net8.0 and net10.0; review findings (3 high, 4 medium, 9 low) fixed or documented |
| PH1, PH2 | PHP | K1, K2 | done, PR open | PR 444, `31f15c4..2390531`, translations/php/docs/report.md | contract 1.10.4: 1006 same, 165 refused, 2 met by K-g(4), 1 not expressible; shapes 175 of 175; 1709 tests; CI green on 8.2 to 8.5; review findings (4 high, 6 medium, 5 low) fixed |

## Autonomous decisions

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

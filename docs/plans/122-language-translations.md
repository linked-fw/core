---
summary: >
  Master plan: translate core to Python, Rust, Java, .NET and PHP. Each library lives in
  translations/<lang>, offers its own idiomatic shape DSL, produces DSL-JSON byte-identical to the
  TypeScript core, and reaches feature parity layer by layer against one shared, version-pinned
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
- **Full parity**: every feature core has today exists in every language, tested per feature.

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

| Layer | Contents (core sources) |
|---|---|
| **L1 DSL → JSON** | shape declaration (all property options, inheritance, complex paths, lists, owned, nodeKind), select/sub-select/filters/quantifiers/casts/expressions/`Expr`/sorting/paging/minus/`$type`/grouping/preload, count, ask, create/update/upsert/delete (all modes), graph and triples queries, `from`/`into`, query context, transactions' `txId`, dynamic builders, `FieldSet` |
| **L2 JSON → query** | `fromJSON` for every envelope, round trip, wire-version check, `requires`, refusals and limits, shape catalogs, node-shape wire form, query dependencies and mutation effects |
| **L3 SPARQL** | lowering to IR, algebra and SPARQL text for every query kind, owned cascade, property paths, graph scope, prefixes, result mapping |
| **L4 Datasets** | the dataset interface and features, SPARQL-over-HTTP dataset, in-memory dataset, storage routing, dataset config, graph routing and registry, transactions, dispatch events, file storage |
| **L5 SHACL** | shapes to Turtle and node data, shape sync (hash skip, targets, shape graphs), validation reports, hierarchy and tighten-only checks, single-owner constraint, named graph API |
| **L6 Ontology** | ontology registration and loading, package registration, sync, class hierarchy, inference probe |
| **L7 Live queries** | live store, keys, matcher, change events, invalidation |

A core feature that only exists because of JavaScript (two copies of a module, browser stubs, npm
module loading) is marked `n/a` with its reason in the language's feature matrix. Nothing else may be
skipped; the master approves every `n/a`.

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
  - `cases/<layer>/<feature>.json`: an array of `{id, title, ts, wire, …}`. `ts` is the TypeScript source
    of the query (for humans), `wire` the exact `JSON.stringify(query.toJSON())` string. L3 cases add
    `sparql` (and what the mapping needs: SPARQL-results JSON in, mapped result out).
  - `refusals`: cases with `error` instead of `wire`, for input that core refuses. A language refuses it
    too: at compile time where its types make it impossible (listed by id), else with an error.
  - `features.json`: every feature id with its layer and case ids; the source of each language's matrix.
- **K-d Equality** is byte equality with `wire`: key order, number formatting (`1`, not `1.0`),
  escaping and dates as `JSON.stringify` writes them. No normalising before comparing.
- **K-e Coverage.** Every language's suite loads the corpus and fails on a case id it has no
  implementation for and on one it implements that does not exist. An expected value is only ever read
  from the corpus by the assertion; library or fixture code never reads the corpus.
- **K-f Execution fixtures** (L4 to L7) are scenarios: steps with inputs, the requests a dataset must
  receive, and the outcomes. No live store is needed for the suite.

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
- Independent review of every language after L1 (held-out queries written in both TypeScript and the
  language, compared byte for byte) and after the last layer.

## Steps and waves

| Wave | Steps |
|---|---|
| 0 | K1 contract for L1 |
| 1 | PY1, RS1 (pilots that shake out the contract) · K2 contract for L2 and L3 |
| 2 | JV1, NT1, PH1 · K3 contract for L4 to L7 |
| 3 | `<lang>`2: L2 and L3, per language |
| 4 | `<lang>`3: L4 and L5, per language |
| 5 | `<lang>`4: L6 and L7, matrix complete, PR, per language |
| 6 | cross-language review, wrap-up |

## Status

| Step | Scope | Depends on | Status | Landed / report | Notes |
|---|---|---|---|---|---|
| K1 | contract, L1 corpus, core drift test | – | todo | docs/reports/122 | |
| K2 | L2 and L3 corpus | K1 | todo | docs/reports/123 | |
| K3 | L4 to L7 corpus | K2 | todo | docs/reports/124 | |
| PY1–4 | Python | K1/K2/K3 | todo | | |
| RS1–4 | Rust | K1/K2/K3 | todo | | |
| JV1–4 | Java | K1/K2/K3 | todo | | |
| NT1–4 | .NET | K1/K2/K3 | todo | | |
| PH1–4 | PHP | K1/K2/K3 | todo | | |

## Autonomous decisions

| # | Where | Problem | Choice | Alternative | Rationale |
|---|---|---|---|---|---|
| 1 | scope | "pho" in the request | PHP | – | the only language it can be |
| 2 | scope | "you will build them in rust" | read as "in this repo"; each library is written in its own language | one Rust core with bindings | the rest of the request asks for a native DSL and folder per language |
| 3 | scope | the request ends mid-sentence ("Make a branch that implements") | one branch per language, plus the contract branch | one branch for all | matches "build each in a branch" |
| 4 | scope | "each feature that core currently has" | full parity in layers L1 to L7, DSL → JSON first | DSL → JSON only | the literal request; the layers keep the first goal usable early |
| 5 | contract | keeping five libraries equal | a corpus generated from core, compared byte for byte, with a pinned version and digest | a prose spec per language | drift fails a test instead of being noticed later |
| 6 | contract | where it lives now | `translations/contract` on its own branch; language PRs are stacked on it | a copy per language | it becomes the shared repository unchanged |

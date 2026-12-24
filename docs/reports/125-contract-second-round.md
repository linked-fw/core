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
| `results` | 26 | 10 | 108 | core's `SparqlDataset` on an in-memory SPARQL engine; 14 are rules of the libraries, marked `authored` |
| `routing` | 27 | 8 | 69 | core's `LinkedStorage` and `Transaction`, on recording stores |
| `store` | 28 | 8 | 80 | the published `RemoteDataset` 4.0.2 against a local server |
| `config` | 29 | 4 | 52 | `parseDatasetsConfig`, `graphTargetOptionsFromEnv` |
| `turtle` | 30 | 4 | 33 | core's Turtle reader |
| `sync` | 31–32 | 14 | 79 | `syncOntologies`, `syncShapeGraphs` and their routed forms |
| `catalogs` | 33 | 5 | 28 | `ShapeCatalog`, `withShapeCatalog` |

Also `ontologies.json`, `results-data.json`, `store.json`, `data/core.ttl`, and by hand `server/server.mjs`, SPEC sections 25 to 33 and a stricter schema. `dsl` keeps its 1174 cases unchanged; `shapes` has two more (177), for a shape given as data with empty texts, empty lists, false marks and noughts.

The generator is in `src/test-helpers/wire-contract/`; nothing in core's runtime was changed. The contract version was not raised: that follows when the core fixes are in.

## Decisions

1. **Answers come from a real SPARQL engine** (`oxigraph`, a development dependency), not from `InMemoryDataset`, which refuses most queries. No case is written from the README, whose comments on results are partly wrong.
2. **The published store is kept as a copy** in `src/test-helpers/wire-contract/published/` with a check of its hash, since core cannot depend on `@_linked/server`.
3. **The new layers are data**: no TypeScript text per case and no Markdown copy.
4. **Values are written with their datatype** (`{"@type", "@value"}`) where JSON does not tell types apart.
5. **Dates on the wire are `{"__dt": ISO}`**; SPEC section 26 names the code that writes them. Libraries also read plain ISO text, and refuse an answer that does not fit, by field. Core does neither, so those cases are `authored`.
6. **The namespace of a vocabulary is taken from its terms**, not from the IRI of the ontology: that of OWL has no `#`. The prefixes of all but `core` are the usual ones, as core states none.
7. **Calls only an untyped language can write** have `untyped: true`, so a library can leave them out by the flag.
8. **The digest leaves Markdown out**, as before: a better sentence breaks no pin. The rule did not change.
9. **Portable graph names are sent unexpanded** by the libraries. The published store expands two of them from a cache.
10. **Random names in the sync cases are `{token}`**, and nodes without a label are numbered in the order of the text, so the files are the same on every run.
11. **The ontology mode `default` is refused by the libraries**: it needs an operation that has no envelope.
12. **Loading stores by name is described and has no cases.** A library maps names to stores and never loads code by the text of a file.
13. **The reference server decodes with a shape catalog**, since core cannot follow relations of shapes registered as data only. It leaves out the fixture `PathNode`, whose IRI is that of a shape of core. `/reset` and `--until-stdin-closes` are extras for test runs.
14. **The review comments on PR 443** were checked against the code. Taken over: operand counts, dates, nested lists, labels and grouping in the schema; the case folding of patterns; the order of delete and create in a sync. A key of several steps can be grouped by, so that sentence in SPEC was wrong.
15. **Grouping, `min` and `max` go through the store of a data server.** It always lists `ask`, `groupBy`, `min` and `max`, by the owner's decision and as the coming `@_linked/server` does. The copy in `published/` does not list them yet, so the generator puts that list over it until the copy is replaced. `transactions` still waits for `ping`. Everything is upgraded together, so there are no rules for older servers.

## Checks

The drift test compares every file with what core writes, checks each envelope in every layer against the schema, and the namespace of each vocabulary. A second test runs the queries of the corpus through the reference server. `npm test` runs both.

## Open

- Findings 62 to 84 in `docs/backlog/121-dsl-json-encoder-findings.md`.
- Routes of shapes to graphs within a store (`setDatasetForShapes(…, {graph})`) are not covered: they act when a store writes SPARQL.
- The cases of the store pin version 4.0.2. A new version needs a new copy and a look at the difference.
- After the fixes in core: regenerate, raise the contract version, and drop the findings that are fixed.

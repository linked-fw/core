---
summary: The wire contract in translations/contract - what it is for, how it is made and checked, the decisions behind it, and what is open.
packages: [core]
---

# 129 — The wire contract

Libraries in other languages must give the JSON core gives, byte for byte, and agree with it on shapes, answers, stores and syncs. `translations/contract/` holds what they test against. It is generated from core and needs nothing of core's source. Core's runtime is unchanged: `src/` has test helpers and tests only, and the npm package holds nothing of it.

How to use it: `translations/contract/README.md`. How to change it: AGENTS.md, "The wire contract".

## How it is made

`src/test-helpers/wire-contract/` holds the cases and the generator. A case is a query in TypeScript that runs; its source text becomes `ts`, its envelope `wire`. The other layers are data: a scripted store, a map to load, a file to read. `generate.ts` writes the files and the digest, `surface.ts` lists every public member of the DSL and what covers it. It runs through Jest, since the decorators and the setup of modules exist only there. `src/tests/wire-contract.test.ts` generates everything again and compares; `src/tests/wire-contract-server.test.ts` runs the queries on the reference server.

## Decisions

1. **A contract version is the wire version and a revision**, so that a corrected case needs no new wire version. A version on `main` is released; `releases.json` holds each with its digest, and a version with two digests fails the test. The branch that makes a version adds its line, so nothing has to happen after the merge.
2. **The digest leaves out Markdown, `version.json` and core's own words.** A better sentence or error message breaks no pin. A refusal is kept with core's class of error; its reason is the title of the case. Core's message is shown by `npm run contract:cases`. A case refused with a `TypeError` or the like fails, since that is a mistake and no refusal.
3. **Core's oddities are in the contract** where they are in the JSON (SPEC 19). What no reader can use has no case, and libraries are told to refuse it.
4. **Answers come from a real SPARQL engine** (`oxigraph`), not from `InMemoryDataset`, which refuses most queries.
5. **The store of a data server is kept as a copy with its hash**, since core cannot depend on `@_linked/server`. It is a build of the open pull request linked-fw/server#246 and says so.
6. **Cases that state a rule of the libraries and not of core** are marked `authored`: an answer that does not fit is an error, for example.
7. **The reference server** runs core's SPARQL store in memory, takes ids the client chose, and refuses a request from a web page. It is for tests alone.
8. **An extension made for the cases**, `span`, stands for query extensions, since core has none of its own.
9. **Two shape files.** The built-in `PathNode` has the IRI of a fixture in `shapes.json`, so the layer `shapes` has a file of its own.
10. **`src/test-helpers/query-fixtures.ts` is shared with core's other tests**, not copied: the cases take over their queries as well. Comments in its shapes are left out of the contract.

## Open

- `docs/backlog/121-dsl-json-encoder-findings.md`: what the contract showed about core.
- When `@_linked/server` is released with this store, compare the released file with the copy and state the version in `STORE_SOURCE`.
- Routes of shapes to graphs within a store (`setDatasetForShapes(…, {graph})`) are not covered: they act when a store writes SPARQL.
- What the tests do not check is listed in the contract's README, "Changing it".
- Where the contract lives in the end, and how other repositories get it.

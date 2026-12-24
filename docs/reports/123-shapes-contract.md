---
summary: >
  The `shapes` layer of `translations/contract/`: the shape registry, shapes as Turtle, the sync hash
  and the exact envelopes a shape sync sends, as 175 cases with their specification. Contract
  version 1.10.4 (the layer came with 1.10.1). No runtime change.
packages: [core]
---

# 123 — The shapes layer of the wire contract

## PR

### Summary

The contract covered queries. It now also covers what core does with the shapes themselves: finding them, writing them as Turtle, and syncing them to a store with the skip for unchanged ones. A library that passes the cases reads and writes the same shapes as core, including the hash, so two libraries can sync to one store without rewriting each other's shapes.

A plain sync can be expressed completely as DSL-JSON. The store interface is select, delete and create, each given one envelope; only the select's answer is used.

### Changes

- `translations/contract/cases/shapes/`, `CASES-SHAPES.md`: 175 cases in 16 features. Registry 37, Turtle 51, hash 41, sync 46.
- `shapes-layer.json`: the six built-in shapes `shapes.json` lacks, fourteen more fixtures, one shape given as data, and the order of registration.
- `SPEC.md` sections 20–24: registry, shapes as create data, Turtle, hash, sync. `README.md`: the second layer and its case format.
- `COVERAGE.md`: also the functions of the registry, Turtle and sync modules.
- `version.json`: contract version 1.10.4 and digest; the layer came with 1.10.1. (Now 1.10.5: see report 125.)
- `src/test-helpers/wire-contract/`: `shapesLayer.ts` (runs these cases), `moreShapes.ts`, `cases/registry.ts`, `cases/turtle.ts`, `cases/sync.ts`; the generator writes both layers.
- `src/tests/wire-contract.test.ts`: two more tests. One fails when core has another built-in shape, one when a sync writes metadata no case has.
- `docs/backlog/121-dsl-json-encoder-findings.md`: the findings about Turtle and sync.

### Verification

`npm run compile && npm test`, without a Fuseki:

```
Tests:       624 skipped, 2938 passed, 3562 total
```

- When the layer was added (1.10.1), `cases/dsl/`, `CASES.md`, `shapes.json` and the schema stayed byte for byte those of 1.10.0.
- `npm run contract:update` changes nothing when run again, also with `TZ=Asia/Tokyo`. The digest computed with the README's shell command is the one in `version.json`. `npm pack --dry-run` lists nothing under `translations/`.
- A second implementation, in Python and written from `SPEC.md` and the two shape files only, gives the same bytes: `174 compared, 0 different` (canonical texts, hashes, every create envelope, the Turtle of every shape, package and constraint). It was a throwaway script. It found one trap, now in the specification: `name` in the shape files is not the metadata key `name`.
- Changing `SHAPE_HASH_VERSION` in core makes the contract test fail, naming the changed files.

### Deviations

- The added shapes are in `shapes-layer.json`, not in `shapes.json`. The built-in `PathNode` has the IRI of the `PathNode` fixture already in `shapes.json`, and a separate file leaves the `dsl` suites alone.
- One digest for both layers. A library that locked 1.10.0 updates `contract.lock.json`; its `dsl` cases do not change.
- The graph-routed sync (`syncShapeGraph` and its kind) and the ontology sync are left out, as planned.
- No changeset: nothing a user of the package gets has changed.

### Follow-ups

- Findings 23–30, 43, 44, 53 and 60 of the backlog entry. The three that matter most: prefixed names in a path are stored unexpanded, pattern flags are lost, and `@disallowProperty` does nothing for a property without a `maxCount`. Fixing them changes the hash of the shapes concerned.

## Details

### How the cases run

`withRegistered` empties the registry, registers the built-in shapes in the order of `builtInShapeIris()` and then the fixtures a case names, and puts everything back afterwards. Without it the result would depend on what the test process happened to load. A sync runs against a store that records each envelope and gives scripted answers; the tasks are run one by one, so the order is fixed. The canonical text comes from a copy of core's private `canonicalize` in the test helper; every use compares its hash with the one core gives.

### Cases per feature

| Feature | Cases |
| --- | --- |
| `registry.lookup`, `.inheritance`, `.target-class`, `.properties`, `.packages` | 6, 9, 8, 8, 6 |
| `turtle.shapes`, `.options`, `.single-owner`, `.packages` | 22, 18, 6, 5 |
| `shape-hash.values`, `.shapes` | 11, 30 |
| `shape-sync.data`, `.one`, `.all`, `.orphans`, `.failures` | 11, 8, 7, 6, 14 |

### A fixture that changed queries

The first version of the fixture `IndexCard` had the target class of `Topic`. That changed two `dsl` envelopes, since a relation with only a `class` reads its members through the first shape for that class (finding 30). It now shares the class of `Trail`, which no relation names. A library that registers fixtures of both layers in one process is safe, except for `PathNode`.

### Revision 1.10.2

- **Patterns.** The metadata, Turtle and hash hold `RegExp.source`: `/` as `\/`, line ends escaped, the empty pattern `(?:)`. SPEC section 2 has the rule, `turtle.shapes/Patterns` and `shape-hash.shapes/Patterns` the cases. A user of any language writes a plain pattern.
- **Disallowed properties.** SPEC said `maxCount: 0`; core writes that only when the nearest declaration states a `maxCount`. `Sealed` shows the four origins, as Turtle and as hash. A library that wrote 0 everywhere would give another hash, so two libraries would keep rewriting each other's shape.
- The new fixtures are registered by their own cases only, so no registry, package or sync case changed.
- `registered` is shown wherever a case has a list of its own: `shape-sync.failures/generated-iri` and `turtle.packages/package` gained it.
- The Python check from the specification ran again, with the new shapes: `165 compared, 0 different`.

### Revision 1.10.3

- `Resealed` (a `maxCount` stated by a sub-shape, then disallowed: 0) and `Reopened` (declared again after it was disallowed: still 0), each as Turtle and hash.
- The orphan sweep: SPEC warns that it deletes the shapes a process did not load, and tells a store to answer an empty read with `[]`, since core fails on `null` there (checked: "existingRows is not iterable").
- `Notice`, new in `shapes.json`, is not registered in this layer, so no registry, package or sync case changed.
- The Python check: `171 compared, 0 different`.

### Revision 1.10.4

- **Empty texts.** SPEC said an empty text is not written. `defaultValue: ''` and `hasValue: ''` are, in data, Turtle and hash; `description`, `name` and the like are not. `Blank` shows both, as Turtle and hash, and is registered by its own cases only.
- **The orphan sweep with only the built-in shapes**: `ownedNamespaces` deletes nothing (`shape-sync.orphans/owned-built-in-only`), `all` deletes every other shape. SPEC now asks to refuse `all` only, and calls it a safeguard of the library. There is no case for `all`: it would force the libraries to do what they should refuse.
- The `ts` of the two `Extended` cases says `fromWire(Extended)`, which is what ran; their Turtle and hash are the same.
- The Python check: `174 compared, 0 different`.

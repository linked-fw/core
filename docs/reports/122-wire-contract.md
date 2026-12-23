---
summary: >
  `translations/contract/`: the versioned, language-neutral contract for DSL-JSON. A full encoder
  specification, 923 queries with their exact JSON and 152 refusals, the shapes they use, a schema,
  and a test that fails when core writes something else. No runtime change.
packages: [core]
---

# 122 — The wire contract

## PR

### Summary

Translations of the DSL to other languages must write the same JSON as core, byte for byte. This adds what they test against: `translations/contract/`, generated from core and usable without its source. `npm run contract:update` writes it; `npm test` fails when core and the files differ. `src/` gains only test helpers and one test, and npm packages do not contain the folder.

### Changes

- `translations/contract/SPEC.md`: the encoder, rule by rule, with key orders, expression heads, casts, quantifiers, validation and refusals. `README.md`: how a language pins and uses the contract, and how to change it.
- `cases/dsl/`, `features.json`, `CASES.md`: 1075 cases in 87 features. `COVERAGE.md`: every public member of the DSL and its cases.
- `shapes.json`: 20 shapes, with metadata and declarations. `schema/dsl-json.schema.json`: every envelope.
- `version.json`: wire version 1.10, contract version 1.10.0, digest.
- `src/test-helpers/wire-contract/`: the case definitions and the generator. `src/tests/wire-contract.test.ts`: seven tests.
- `package.json`: the script `contract:update`.
- `docs/backlog/121-dsl-json-encoder-findings.md`: what the contract showed about core.

### Verification

`npm run compile && npm test`, without a Fuseki:

```
Test Suites: 19 skipped, 163 passed, 163 of 182 total
Tests:       624 skipped, 2936 passed, 3560 total
```

Before this work: 162 suites and 2929 tests passed. `npm run contract:update` leaves git clean, also with `TZ=Asia/Tokyo`. The digest recomputed with the shell command in the README equals the one in `version.json`. `npm pack --dry-run` lists nothing under `translations/`. The key orders in `SPEC.md` were checked by a script against all 923 envelopes: none differs.

The specification was read once more as someone who has only the folder; that added the rules and cases for outer paths and for contexts that have a value. No second encoder has been written from it yet; the first language will be that test.

### Deviations

- The case folder is `cases/dsl/` and the layer id `dsl`, not `L1`, as the plan was narrowed during the work.
- No changeset: nothing a user of the package gets has changed.
- The generator runs through Jest, since the decorators and module setup exist only there.

### Follow-ups

- Core's own oddities, 22 of them: `docs/backlog/121-dsl-json-encoder-findings.md`. The contract records today's behaviour; a fix is a new contract version.
- `cases/shapes/` (registry, shapes to Turtle, shape sync) is the next step of `docs/plans/122-language-translations.md`.

## Details

### How the generator works

`define.ts` gives `feature(id, title, cases)` with `wire` (a query to encode), `sent` (a call that runs; the recorder dataset catches the envelope) and `refused` (it must throw, and the error records whether at build, serialize or send). `source.ts` reads the TypeScript of each case and shape from the source files, so `ts` is the code that ran. `run.ts` runs one case with contexts cleared, encodes it, decodes and encodes it again, and notes a difference (`reencoded`) or a failure (`undecodable`). `generate.ts` puts the files together and computes the digest. `surface.ts` lists every public member of the DSL with a reason for each one no case uses; an unlisted new member fails the test. `jsonSchema.ts` is a small validator for the keywords the schema uses, and throws on any other. `cases/fixtures.ts` takes over the queries of core's own suites (`queryFactories`, `countFactories`, `existsFactories`).

### Cases per feature group

| Group | Features | JSON | Refused |
| --- | --- | --- | --- |
| `shape` | 14 | 3 | 20 |
| `select` | 19 | 205 | 21 |
| `transactions` | 1 | 6 | 2 |
| `where` | 13 | 169 | 4 |
| `context` | 1 | 22 | 0 |
| `expr` | 11 | 112 | 7 |
| `values` | 4 | 31 | 0 |
| `create` | 2 | 29 | 8 |
| `mutation` | 1 | 10 | 4 |
| `update` | 4 | 44 | 8 |
| `upsert` | 1 | 4 | 4 |
| `delete` | 2 | 14 | 7 |
| `validation` | 1 | 8 | 26 |
| `count` | 1 | 14 | 1 |
| `ask` | 1 | 11 | 1 |
| `group-by` | 2 | 29 | 17 |
| `triples` | 2 | 19 | 9 |
| `graph-queries` | 1 | 17 | 6 |
| `fieldset` | 3 | 27 | 7 |
| `fixtures` | 3 | 149 | 0 |
| all | 87 | 923 | 152 |

Shape features without cases (8) are checked against the metadata in `shapes.json`.

### Decisions

- **Contract version** is the wire version plus a revision (`CONTRACT_REVISION`), so a corrected case does not need a new wire version.
- **Digest** covers what a suite reads. Markdown, `version.json` and dotfiles are left out, so a clearer sentence breaks no lock file.
- **Bytes are strings.** `wire` holds the envelope as one string, since a parsed object would lose key order and number format.
- **Refusals count, messages do not.** A library must refuse the same queries; the wording and the moment are its own. What a type system makes impossible is listed as not expressible.
- **Core's oddities are in the contract**, listed in SPEC section 19. A contract that corrected them would fail against core.
- **The prefix is `ex:`.** The cases first used `data:`, which core reads as a URI scheme and never expands, so they did not test expansion. `select.target/scheme` covers the schemes.
- `schema/dsl-json.schema.json` is written by hand and checked against every case and four wrong envelopes. It counts for the digest.

### Adding to it

A new layer is a new folder under `cases/` and a new `layer` value: `LAYER` in `generate.ts` becomes a property of each entry of the case files. The digest and the unique-id test cover it as they are. A new DSL member needs a case, and a row in SPEC section 5 when it is an expression method.

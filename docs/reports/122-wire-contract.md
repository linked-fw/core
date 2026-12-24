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
- `cases/dsl/`, `features.json`, `CASES.md`: 1174 cases in 88 features, 1007 with JSON and 167 refused. `COVERAGE.md`: every public member of the DSL and its cases.
- `shapes.json`: 21 shapes, with metadata and declarations. `schema/dsl-json.schema.json`: every envelope.
- `version.json`: wire version 1.10, contract version 1.10.4 and digest. (Now 1.10.5: report 125 has the changes and the counts.)
- `src/test-helpers/wire-contract/`: the case definitions and the generator. `src/tests/wire-contract.test.ts`: nine tests.
- `package.json`, `jest.contract.config.cjs`: the script `contract:update`, which never contacts a store.
- `docs/backlog/121-dsl-json-encoder-findings.md`: what the contract showed about core.

### Verification

`npm run compile && npm test`, without a Fuseki:

```
Test Suites: 19 skipped, 163 passed, 163 of 182 total
Tests:       624 skipped, 2938 passed, 3562 total
```

Before this work: 162 suites and 2929 tests passed. `npm run contract:update` leaves git clean, also with `TZ=Asia/Tokyo`. The digest recomputed with the shell command in the README equals the one in `version.json`. `npm pack --dry-run` lists nothing under `translations/`. The key orders in `SPEC.md` were checked by a script against the 923 envelopes of 1.10.0: none differs.

The specification was read once more as someone who has only the folder; that added the rules and cases for outer paths and for contexts that have a value. The first languages have since been written from it; what they and the reviews missed is in 1.10.2 to 1.10.4, below.

### Deviations

- The case folder is `cases/dsl/` and the layer id `dsl`, not `L1`, as the plan was narrowed during the work.
- No changeset: nothing a user of the package gets has changed.
- The generator runs through Jest, since the decorators and module setup exist only there.

### Follow-ups

- Core's own oddities, 60 with those of report 123: `docs/backlog/121-dsl-json-encoder-findings.md`. The contract records today's behaviour; a fix is a new contract version.
- `cases/shapes/` (registry, shapes to Turtle, shape sync) was the next step and is in report 123.

## Details

### How the generator works

`define.ts` gives `feature(id, title, cases)` with `wire` (a query to encode), `sent` (a call that runs; the recorder dataset catches the envelope) and `refused` (it must throw, and the error records whether at build, serialize or send). `source.ts` reads the TypeScript of each case and shape from the source files, so `ts` is the code that ran. `run.ts` runs one case with contexts cleared, encodes it, decodes and encodes it again, and notes a difference (`reencoded`) or a failure (`undecodable`). `generate.ts` puts the files together and computes the digest. `surface.ts` lists every public member of the DSL with a reason for each one no case uses; an unlisted new member fails the test. `jsonSchema.ts` is a small validator for the keywords the schema uses, and throws on any other. `cases/fixtures.ts` takes over the queries of core's own suites (`queryFactories`, `countFactories`, `existsFactories`).

### Cases per feature group

| Group | Features | JSON | Refused |
| --- | --- | --- | --- |
| `shape` | 14 | 3 | 20 |
| `select` | 19 | 225 | 21 |
| `transactions` | 1 | 6 | 2 |
| `where` | 13 | 184 | 4 |
| `context` | 1 | 34 | 0 |
| `expr` | 11 | 112 | 7 |
| `values` | 4 | 32 | 0 |
| `create` | 2 | 31 | 8 |
| `mutation` | 1 | 10 | 4 |
| `update` | 4 | 46 | 8 |
| `upsert` | 1 | 4 | 4 |
| `delete` | 2 | 15 | 7 |
| `validation` | 2 | 19 | 40 |
| `count` | 1 | 14 | 1 |
| `ask` | 1 | 11 | 1 |
| `group-by` | 2 | 37 | 17 |
| `triples` | 2 | 24 | 10 |
| `graph-queries` | 1 | 24 | 6 |
| `fieldset` | 3 | 27 | 7 |
| `fixtures` | 3 | 149 | 0 |
| all | 88 | 1007 | 167 |

Shape features without cases (8) are checked against the metadata in `shapes.json`.

### Decisions

- **Contract version** is the wire version plus a revision (`CONTRACT_REVISION`), so a corrected case does not need a new wire version.
- **Digest** covers what a suite reads. Markdown, `version.json` and dotfiles are left out, so a clearer sentence breaks no lock file.
- **Bytes are strings.** `wire` holds the envelope as one string, since a parsed object would lose key order and number format.
- **Refusals count, messages do not.** A library must refuse the same queries; the wording and the moment are its own. What a type system makes impossible is listed as not expressible.
- **Core's oddities are in the contract**, listed in SPEC section 19. A contract that corrected them would fail against core.
- **The prefix is `ex:`.** The cases first used `data:`, which core reads as a URI scheme and never expands, so they did not test expansion. `select.target/scheme` covers the schemes.
- `schema/dsl-json.schema.json` is written by hand and checked against every case and a list of wrong envelopes. It counts for the digest.

### Revision 1.10.2

What the PHP, Python and Rust libraries and a review of the pull request found. No existing `wire`, Turtle, hash or error changed; ten `dsl` cases are new.

- **The rule for queries without a case** is in the contract's README: core's bytes, or a refusal. SPEC section 19 lists the queries of which core loses a part; a library may refuse those, and no case shows them.
- **SPEC corrected** where it promised what core does not do: arithmetic on `.size()`, `{id}` in `.from()`, `requires` from a preloaded component, a path in `equals` of a node, prefixes in ids. The order `condition.and(quantifier)` works in every library; the two refusal cases say so in a note.
- **Schema**: a triples read needs a scope and cannot fix all three positions, a terms read has exactly one list, and `sortBy` may be empty. Eleven wrong envelopes are tested instead of four.
- **Generator**: `contract:update` has its own Jest config without the live store's setup, teardown and reporter. Sources are read with `\n` line ends, whatever the checkout has (checked with CRLF sources: same files). The digest test hashes the folder on disk (checked with a stray file: it fails). Coverage tells `FieldSet.for` from `Person.select().for`, and `Expr.count` from `Person.count`, by what the call is on; it did not know types yet, see 1.10.4.
- **Left as it is**: the schema refuses `null` in `@remove` and negative or fractional `limit`, though core writes them. They are among the queries a library may refuse, and no reader can use them.

### Revision 1.10.3

What independent reviews of the Python, PHP and Rust libraries found, and a second review of the pull request. No existing `wire`, Turtle, hash or error changed. 66 `dsl` cases are new, and one shape, `Notice`.

- **New cases** where a library differed from core and nothing failed: when a context gets its value, `having` on keys that hold many values, literals on properties known by their node kind only, every order of `for`, `forAll` and `one`, patches with the delete first, casts that name the declaring shape, and patterns with the rules of JavaScript (`validation.patterns`).
- **SPEC corrected.** It said "an `xsd:date` is a midnight". Core keeps the time of day, in data and in conditions; a library that cut it off wrote other bytes. The order of a patch is the caller's, not `insert` first.
- **`select.cast/deeper-shape`** claimed to test that the segment names the declaring shape, but no cast was needed there. It has another title, and `select.cast/declaring-shape` tests the claim.
- **Steps that replace each other**: the README says how a library that adds conditions, or refuses a target with a filter, meets the three cases that show core replacing.
- **Schema**: graph names are absolute IRIs, a content has one of two media types, a patch is not empty, and a label may start with `@` when it is no tag.
- **Generator**: `contract:update` removes only the case files its own list named before, and a file nobody knows fails the test. The digest is taken from bytes. A `sent` case that gives a query instead of sending it fails. Constants in `ts` are found by reference, not by text. The metadata test also covers the keys of the generated constraints.
- **Not taken over**: `null` in `@remove`, for the reason given under 1.10.2. A case with the label `@note`: every language would have to declare such a property, for a name nobody uses; the schema test covers it.

### Revision 1.10.4

Sixteen more comments of the pull request's review, each run against core. All were right. No existing `wire`, Turtle, hash or error changed. 23 `dsl` cases are new, in these places:

- **SPEC corrected**, where a library could write other bytes than core: `.for(null)` is taken back by a context without a value; `.one()` replaces an earlier limit, and `.forAll` after it keeps 1; the content of a graph keeps the caller's key order; `\w` and `\b` with the flags `i` and `u` together; a list of objects needs no graphs; lists of terms may be empty.
- **`context/path-other-shape`** pins the bytes of finding 56 and says that core reads them wrongly.
- **Schema**: `where` and `minusEntries` of an ask need a `shape`; terms and record classes are absolute IRIs; term lists may be empty; a property may be labelled `@path`; a `contentHash` is not empty.
- **Coverage knows types.** The TypeScript checker tells which class or interface declares a called method, so `SelectBuilder.from(Metric).selectAll()` no longer counts for the relation's `selectAll`. That showed four members without a case, now in `where.compare`: `gt`, `gte` and `lte` of a string, `gte` of a date.
- **Generator**: refuses two features with one id, and a `features.json` whose layers or ids are not its own, before it deletes anything (both tried).
- **The feature test** asks for a triples read that fixes a predicate or an object as evidence of `triplesPattern`.

### Adding to it

A new layer is a new folder under `cases/` and a new value in `LAYERS` in `generate.ts`. The digest and the unique-id test cover it as they are. A new DSL member needs a case, and a row in SPEC section 5 when it is an expression method.

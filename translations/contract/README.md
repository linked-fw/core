# The wire contract

What every translation of core's query DSL agrees on: the same query gives the same JSON, byte for byte. The TypeScript library writes these files; the other languages test against them. Nothing here depends on core's source, so the folder can move to a repository of its own.

| File | What it is |
| --- | --- |
| [`SPEC.md`](SPEC.md) | How the encoder works, rule by rule |
| `cases/dsl/<feature>.json` | Queries and the exact JSON core writes for them. The tests |
| [`CASES.md`](CASES.md) | The same cases, indented for reading |
| `features.json` | The features, in order, with their case ids. The checklist |
| `shapes.json` | The shapes the cases use: metadata, and the TypeScript declaration |
| `schema/dsl-json.schema.json` | JSON Schema of every envelope (it cannot state key order) |
| [`COVERAGE.md`](COVERAGE.md) | Every public member of the TypeScript DSL and the cases that use it |
| `version.json` | Wire version, contract version, digest |

Later layers get folders beside `cases/dsl/`, and their own `layer` in `features.json`. A suite reads the layers it implements and ignores the others.

## Version and digest

```json
{"wireVersion": "1.10", "contractVersion": "1.10.0", "digest": "…"}
```

`wireVersion` is the `v` of the envelopes. `contractVersion` is that plus a revision, raised when a released corpus changes while the wire stays the same. `digest` names the exact files:

1. Take every file under this folder, except `version.json`, `*.md`, and any path with a part that starts with a dot.
2. Write each path relative to this folder with `/`, and sort the paths by their UTF-8 bytes.
3. For each, append `<path>`, a newline, the lowercase hex SHA-256 of the file's bytes, and a newline.
4. The digest is the lowercase hex SHA-256 of that text.

In a shell, in this folder:

```bash
find . -type f ! -name version.json ! -name '*.md' ! -path '*/.*' | sed 's|^\./||' | LC_ALL=C sort \
  | while read -r f; do printf '%s\n%s\n' "$f" "$(sha256sum < "$f" | cut -d' ' -f1)"; done | sha256sum
```

`.gitattributes` keeps the line ends `\n` on every platform, which the digest needs.

## Using it from a language

- **Pin it.** Keep a `contract.lock.json` with `contractVersion` and `digest` in the library, and let the tests compute the digest of the contract they run against and compare. Read the folder from `LINKED_CONTRACT_DIR` when it is set, otherwise from the path in the repository.
- **Declare the shapes** of `shapes.json` with your own API, and compare the metadata they give (as data: key order does not matter there). `ts` shows how core declares them. Shapes marked `builtIn` belong to the library, not to the tests.
- **Write each case** as a query in your DSL, under its id, and compare the UTF-8 bytes of the JSON with `wire`. Do not parse, sort or normalise either side.
- **Fail on gaps**: a case id without a query, or a query without a case, fails the suite. A case that your language makes impossible (a string where the type system wants a number) goes in a list of ids with a reason, printed by the suite.
- The spelling is yours: `where(p.name.equals("Moa"))`, `p.name == "Moa"` or `$p->name->is('Moa')` are all fine. Which queries can be expressed, and their JSON, is not.

### A case

```json
{
  "id": "where.equals/string",
  "title": "a string",
  "kind": "select",
  "ts": "Person.select((p) => p.name).where((p) => p.name.equals('Semmy'))",
  "wire": "{\"v\":\"1.10\", …}"
}
```

| Key | Meaning |
| --- | --- |
| `kind` | `op` or `kind` of the envelope; `fieldset` for a field set alone |
| `ts` | The query in TypeScript. Statements before the last one set something up; the last one is the query |
| `wire` | The expected bytes. When `ts` ends in a call that runs (`.count()`, `.exists()`, `.exec()`), it is the envelope that call sends |
| `error` | Instead of `wire`: the query is refused. Yours must refuse it too; `name`, `message` and `when` are core's and need not match |
| `note` | What else to know |
| `reencoded`, `undecodable` | What core does when it decodes `wire`. Only for a library that decodes |

### Names in `ts`

| Name | Is |
| --- | --- |
| `entity('p1')` | `{id: 'linked://tmp/entities/p1'}`; `tmpEntityBase` is `linked://tmp/entities/` |
| `field('x')` | `{id: 'https://example.org/field/x'}` |
| `turtle(text)` | `{mediaType: 'text/turtle', text}` |
| `PersonCard` | a component: `{query: Person.select((p) => ({name: p.name, hobby: p.hobby}))}` |
| `componentLike` and the like | the same, declared in the case |
| `PressReleaseShape` | the class of the shape named `PressRelease` |
| `graphs.default`, `.union`, `.allOntologies`, `.allShapes`, `.registry` | the portable graph names of SPEC section 15 |
| `getQueryContext('user')` | a context without a value, unless the case, or its `note`, calls `setQueryContext` |
| `inTransaction(query, id)` | the query, to run in that transaction |
| `SelectBuilder` (`QueryBuilder`), `CreateBuilder`, `UpdateBuilder`, `DeleteBuilder`, `AskBuilder`, `TriplesBuilder` | the builders behind `Person.select()` and the rest |
| `as any`, `as never`, `!` | TypeScript only: ignore |

The prefixes of `shapes.json#prefixes` are loaded before the cases run. Every case starts without contexts.

## Changing it

The files are generated from core, in core's repository:

- `npm run contract:update` runs every case through core and rewrites this folder (not the texts or the schema, which are written by hand). Run it after a change to the wire, and look at the diff: it is what the other languages will have to follow.
- `npm test` fails when the files differ from what core writes, when an envelope does not fit the schema, and when a public member of the DSL has no case.
- Cases are in `src/test-helpers/wire-contract/cases/`, shapes in `src/test-helpers/wire-contract/shapes.ts` and `src/test-helpers/query-fixtures.ts`.
- When a released contract changes and the wire version does not, raise `CONTRACT_REVISION` in `src/test-helpers/wire-contract/generate.ts`. A new wire version sets it back to 0.
- Change `SPEC.md` with it. Then, in each language: implement, update `contract.lock.json`.

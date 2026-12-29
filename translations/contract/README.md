# The wire contract

What every translation of core agrees on: the same query gives the same JSON, the same shapes give the same Turtle, hash and sync, byte for byte, and the same answer of a store gives the same result. The TypeScript library writes these files; the other languages test against them. Nothing here depends on core's source, so the folder can move to a repository of its own.

| File | What it is |
| --- | --- |
| [`SPEC.md`](SPEC.md) | The rules, one by one, with the cases that show each |
| [`UPGRADE-1.11.md`](UPGRADE-1.11.md) | Only for a library written against the draft 1.10.8: the way to 1.11.1 |
| `cases/dsl/<feature>.json` | Queries and the exact JSON core writes for them. The tests |
| `cases/shapes/<feature>.json` | The registry, shapes as Turtle, their hash, and what a sync sends |
| `cases/ontologies`, `results`, `store`, `routing`, `config`, `turtle`, `sync`, `catalogs` | The other layers, see below |
| `features.json` | The features, in order, with their case ids. The checklist |
| `shapes.json` | The shapes the cases use: metadata, and the TypeScript declaration |
| `shapes-layer.json` | What the `shapes` layer needs beside it: the rest of the built-in shapes, more fixtures, shapes given as data, the order of registration |
| `extension.json` | The query extension `span`, which the cases of extensions use (SPEC 35). Test data, not a part of a library |
| `ontologies.json` | The vocabularies core has constants for, the portable graph names, the reserved words |
| `results-data.json` | The data behind the cases of `results`: creates to send, and their N-Triples |
| `store.json` | Which build of the store of `@_linked/server` the cases of `store` were recorded from (not a release, see below), what such a store lists in `supports`, and the headers the cases state |
| `data/core.ttl` | The data file of core's own ontology, to ship with a library that syncs ontologies |
| [`server/`](server/README.md) | A server for tests that speaks the protocol of a data server |
| `schema/dsl-json.schema.json` | JSON Schema of every envelope (it cannot state key order) |
| [`COVERAGE.md`](COVERAGE.md) | Every public member of the TypeScript DSL, every shape function, and the cases that use it |
| `version.json` | Wire version, contract version, digest, and the version of core it was made from |

To read the cases with their JSON indented, run `npm run contract:cases` in core's repository. It writes `CASES.md` and `CASES-SHAPES.md`, which are not in git, with core's message for each query it refuses.

Each feature has a `layer`: the folder under `cases/`, and a field in `features.json`. A suite reads the layers it implements and ignores the others.

| Layer | SPEC | What it states | Builds on |
| --- | --- | --- | --- |
| `dsl` | 1–19, 34–35 | The JSON of a query | |
| `shapes` | 20–24 | Registry, Turtle, hash, sync of shapes | `dsl` |
| `ontologies` | 25 | Names of constants, registering, prefixes | |
| `results` | 26 | The value of an answer | `dsl` |
| `routing` | 27 | The store of a query, transactions | `dsl` |
| `store` | 28 | The requests to a data server | `dsl` |
| `config` | 29 | The file and the variables a server starts with | |
| `turtle` | 30 | Turtle to N-Triples | |
| `sync` | 31–32 | Whole graphs of ontologies and shapes, along the routing | `shapes`, `ontologies`, `routing`, `turtle` |
| `catalogs` | 33 | Queries on shapes that are not registered | `shapes`, `routing` |

## Version and digest

```json
{"wireVersion": "1.12", "contractVersion": "1.12.1", "digest": "…", "coreVersion": "5.4.0"}
```

`wireVersion` is the `v` of the envelopes. `contractVersion` is that plus a revision, raised when a released contract changes while the wire stays the same. One version never has two digests: core's tests hold every released pair ("Changing it", below). `digest` names the exact files:

1. Take every file under this folder, except `version.json`, `*.md`, and any path with a part that starts with a dot.
2. Write each path relative to this folder with `/`, and sort the paths by their UTF-8 bytes.
3. For each, append `<path>`, a newline, the lowercase hex SHA-256 of the file's bytes, and a newline.
4. The digest is the lowercase hex SHA-256 of that text.

In a shell, in this folder:

```bash
find . -type f ! -name version.json ! -name '*.md' ! -path '*/.*' | sed 's|^\./||' | LC_ALL=C sort \
  | while read -r f; do printf '%s\n%s\n' "$f" "$(sha256sum < "$f" | cut -d' ' -f1)"; done | sha256sum
```

So the digest pins what a program checks against: the cases, lists, schemas, data and `server/server.mjs`. The texts (`*.md`) are left out: a better sentence in SPEC changes no pin.

`.gitattributes` keeps the line ends `\n` on every platform, which the digest needs.

## What it is made from

`coreVersion` in `version.json` is the version of `@_linked/core` in the repository when these files were last written. Core's current version can be higher: a release that changes nothing here leaves the contract as it is. The files are written from core's source, so they can hold a change that core's next release brings.

The layer `store` is not made from core but from `RemoteDataset` of `@_linked/server`, and from **a build without a release**: an open pull request, named with its commit in `store.json` (`"released": false`). Released versions up to 4.0.2 behave otherwise (SPEC section 28), and the pull request can still change. Build the store of your library on it only when you can follow.

The first released version is 1.11.1: a contract counts as released once it is on core's `main`. For a library that was written against a draft (1.10.8), [`UPGRADE-1.11.md`](UPGRADE-1.11.md) is the way to that one.

### From 1.12.1 to 1.13.0

One rule for every query context: it is a reference until the query runs, and is filled in where its value is known (SPEC 15).

1. `v` is `"1.13"`.
2. A context that has a value is written as `{"@ctx"}` in the four places where its id stood: as the subject, as the target of an update or upsert, among `subjects`, and in `@remove` (`context/subject-set`, `/subject-then-changed`, `/update-target-then-changed`, `/upsert-target-then-changed`, `/subjects-then-changed`, `/remove-set`, `/remove-then-*`). Look its value up when the query runs or is sent, also for a query that was made earlier. Without a value the last two are written now as well (`/subjects-unset`, `/remove-unset`). Refuse a context in a read of triples.
3. A context can be given by a function, asked each time a query runs (`context/function`, `/function-path`). `null` is nobody, and such a query ends where that was said (`store.contexts/nobody*`).
4. Only if your library reads JSON: take `{"@ctx"}` in those two places.
5. Only if it sends to a data server: send a query whose context was never set as it is, once the server knows such names (SPEC 28).

### From 1.12.0 to 1.12.1

The JSON of every query is the same. More is refused.

1. A sort direction that is neither `ASC` nor `DESC`, when a query is built and when one is read (SPEC 9; `select.sort/unknown-direction`, `group-by.refusals/order-unknown-direction`).
2. A list given to `for`, on a select, an update and an upsert (SPEC 7; `select.target/for-list`, `update/for-list`, `upsert/for-list`).
3. Only if your library reads JSON: a member of a write's envelope that is not in the table of SPEC 13 (`catalogs.decode/unknown-members`).

### From 1.11.1 to 1.12.0

Paths of a query context (SPEC 15). In the JSON of what could be written before, only `v` differs.

1. `v` is `"1.12"`.
2. The call that names a context takes a shape as well. With it, properties can be read before there is a value; without a shape from either side, refuse and name that argument (`context/path-shape`, `/path-shape-override`, `/path-unset`).
3. Write a path of any length, through sets and casts. `context/path-nested` was refused and is written now, and so is `/quantifier`; new are `/path-through-set`, `/path-cast` and `/update-computed-nested`.
4. Write `some`, `none` and `every` on a relation of a context as `["some",{"@ctx","@path"},condition]` (`context/quantifier*`).
5. Only if your library reads JSON: `{"@id","@path"}`, and the refusals (`catalogs.decode/node-path`, `/node-path-malformed`, `/target-path`, `/empty-id`). An empty id is refused in every place.
6. Only if it runs queries itself: two contexts with one node are that node (`context/path-same-node`), and a context node that is no instance of the shape its path starts at has no values.
7. Only if it sends to a data server: SPEC 28 says what a path becomes, and when. The `store` cases still refuse it.

## Using it from a language

- **Pin it.** Keep a `contract.lock.json` with `contractVersion` and `digest` in the library, and let the tests fail when any of these differs: `contractVersion` in the lock and in `version.json`, `digest` in the lock and in `version.json`, `digest` in the lock and the one computed from the files. (`version.json` is not part of the digest, so the last alone misses a change of the version.) Read the folder from `LINKED_CONTRACT_DIR` when it is set, otherwise from the path in the repository.
- **Declare the shapes** of `shapes.json` with your own API, and compare the metadata they give (as data: key order does not matter there). `ts` shows how core declares them. Shapes marked `builtIn` belong to the library, not to the tests.
- **Write each case** as a query in your DSL, under its id, and compare the UTF-8 bytes of the JSON with `wire`. Do not parse, sort or normalise either side.
- **Fail on gaps**: a case id without a query, or a query without a case, fails the suite. A case that your language makes impossible (a string where the type system wants a number) goes in a list of ids with a reason, printed by the suite.
- The spelling is yours: `where(p.name.equals("Moa"))`, `p.name == "Moa"` or `$p->name->is('Moa')` are all fine. Which queries can be expressed, and their JSON, is not.

### Where a case is silent

Any query a user can write falls under one rule: **the bytes core writes, or a refusal**. Other bytes are never right, however sensible, since a store or another library then reads a different query.

- **Core writes it**: write the same bytes, also when they look wrong. Ids are written as given, for example, and only the strings SPEC sections 7 and 13 name have their prefix expanded.
- **Core silently loses a part of it** (SPEC section 19, "What a library may refuse"): you may refuse, and say in the message how to write the query. This holds as long as no case shows core writing it.
- **Core's builder cannot express it, or crashes on it**: refuse. You may offer it only when core's `fromJSON` reads your envelope and writes the same bytes again. List such queries in your documentation as beyond core.
- **A condition joined with a quantifier** works in either order in every library. `condition.and(quantifier)` writes what core writes for `quantifier.and(condition)`, the quantifier first; the same for `or`. The refusals `where.quantifier-logic/condition-first` and `/condition-first-or` are core's alone: write the query and compare it with the other order.

- **Steps that replace each other** in core may do otherwise in a library, as long as the result is a query core writes. On a write `.for` and `.forAll` replace each other; a library may refuse the second, which keeps a node's update from becoming one of all nodes. The case that shows core replacing (`update.bulk/all-after-one`, which has a `note`) is then met by writing the query that results. Say in your documentation that core replaces.

### A case

```json
{
  "id": "where.equals/string",
  "title": "a string",
  "kind": "select",
  "ts": "Person.select((p) => p.name).where((p) => p.name.equals('Semmy'))",
  "wire": "{\"v\":\"1.12\", …}"
}
```

| Key | Meaning |
| --- | --- |
| `kind` | `op` or `kind` of the envelope; `fieldset` for a field set alone |
| `ts` | The query in TypeScript. Statements before the last one set something up; the last one is the query |
| `wire` | The expected bytes. When `ts` ends in a call that runs (`.count()`, `.exists()`, `.exec()`), it is the envelope that call sends |
| `error` | Instead of `wire`: the query is refused. Yours must refuse it too, unless the `note` says otherwise. The title says why. `name` (core's class of error) and `when` (SPEC section 18) need not match |
| `note` | What else to know |
| `reencoded`, `undecodable` | What core writes after decoding `wire`, or `true` when it cannot decode it. Only for a library that decodes |

### A case of the `shapes` layer

`id`, `title`, `ts` and `note` as above, and one of:

| Key | Meaning |
| --- | --- |
| `result` | What the registry answers. A shape is written as its IRI, a property as its id, no answer as `null` |
| `turtle` | The exact text, or `null` when there is nothing to write |
| `canonical`, `hash` | The text that is hashed, and its SHA-256 |
| `plan`, `tasks` | The exchanges of a sync: before it has tasks, and of each task run in turn. `registered`: see below |
| `error` | The call is refused (after the exchanges of `plan`) |
| `registered` | Beside any of these: the fixtures to register after the built-in shapes, in order. Always there for a sync; elsewhere only when it is not the usual list of `shapes-layer.json#registered` |

An exchange is `{"wire", "answer"}` for a select, `{"wire"}` for a write, and has `fails` when the store must fail it. A task that fails has `rejects: true`. Write a small store in your tests that compares each envelope with the next `wire` and gives the `answer`.

Registering for this layer:

- The built-in shapes are those of `shapes.json` and `shapes-layer.json` marked `builtIn`. `shapes-layer.json#registered` has their order, and the fixtures the other cases register.
- The fixture `PathNode` of `shapes.json` is not among them: its IRI is that of the built-in `PathNode` of `shapes-layer.json`. Keep the registries of the two layers apart, or register that fixture for its own cases only.
- Some shapes are registered by their own cases only, as `registered` says: those of `shapes-layer.json#shapes` that are neither `builtIn` nor in `registered.fixtures`. `Notice` of `shapes.json` belongs to the `dsl` cases and is not registered here.

### A case of the other layers

`id`, `title` and `note` as above. A `query` is the id of a case of `dsl`: write that query with your DSL, and it has that case's `wire`. Whether there is an `error` must match, and so must the fields this table names; its `name` is core's class of error. An `error` or `cause` has a `message` only when that is a text the case gives itself, the failure of a store or function: then the error has come through unchanged.

| Layer | Keys |
| --- | --- |
| `ontologies` | `names` with `named`, or `clashes`: the constants, or the names that several terms get. `register`: calls in order, with `registered` and `suggested` after them and `error.call`, the index of the call that is refused. `prefixes`: the map to load (`before`: the one loaded earlier), `loaded` after it, and `calls` with `result` (`null`: none) or `unknownPrefix` |
| `results` | `query`, `answer` (the text the store sends) and `value` (SPEC section 26). `misfit` instead of `value`: refused, naming that field; empty when the answer as a whole does not fit. `reference`: the server in `server/` gives this answer. `authored`: a rule of the libraries, not of core |
| `store` | `config` of the store, `userToken` (what the hook answers), and `steps`: a `call` (`init`, `query`, `beginTransaction`, `commit`, `rollback`) with its `exchanges` (the exact `request`, and the `answer`: status, body, headers; `cut`: the connection ends after this much of the body, while the header promises more; `closed`: before any answer; or `closed-in-headers`), then `supports` after it, and `value` or `error` with its kind (`name`), `status`, `code` and `detail` (the server's own words). A date in `value` is `{"@type": "xsd:dateTime", "@value"}`. `nothing`: the call gives no value, not even `null`. `together`: so many of the same call at once. `reused`: the request comes on the connection of the step before, so keep that open. `outcomeUnknown`, at each write and commit that fails: whether it may have been carried out, so whether the flag of section 28 is set. After such a commit a transaction is `unknown` when it is `true`, `rolledBack` when it is `false`. `contexts`: the query contexts that have a value when this step sends, as name and IRI, `null` for nobody; the query is made before, and the others are not set. `supports` is a set |
| `routing` | `stores` with what each `supports`, and `steps`. `do`: `default`, `pin` and `unpin` set the routing; `send` sends a `query`, `in` a transaction or `to` a store; `begin`, `commit`, `rollback` and `transaction` (a function, with its own `steps`, and `throws` when it fails); `nest` begins a transaction in one; `storeOf` and `stores` ask the registry. `sent`: what the stores receive, in order, with their `answer`, `fails`, or `unset` (the store cannot run it, since that query context has no value). A `query` may be a case of `dsl` that is refused: sending it fails. Then `value` or `error`, `warnings`, and the `state` of the transaction. `outcomeUnknown` beside `fails`: the store gave no clear answer, so its error carries your flag; in `error`: the error the caller gets carries it |
| `config` | `env` and `file`, with `result` or `error`. For `config.graph-targets` only `env` |
| `turtle` | `files`, with `nTriples`, `subClassOf` (the pairs for the hierarchy) and `hash`, or `refused` |
| `sync` | `sync` (`ontologies` or `shapes`), the registrations (`ontologies` with their files, `registered` shapes), `targets` (the graph modes), `stores` with what they hold, `routed` and `goesTo`, and `runs`, one after the other: `options`, `exchanges` (`store` when routed; `answer` or `fails`), `result` or `error`, `warnings` |
| `catalogs` | `catalogs` by name, `pinned` shapes with a store of their own, and `steps`: `in` which catalog (none: the registry), what to `do` (`shapes`, `shape` and `active` look into it, `decode` reads JSON, `with` another catalog), `then` what happens later and where, and `value` (of `shape`: each label with the property it stands for, that of the nearest shape), `wire`, `store` or `error` |

- **`untyped: true`**: only a language without types can write this call (a text where a list belongs, a missing argument, a time of day for an `xsd:date`). A library may leave such a case out by this flag, without a reason of its own.
- **Placeholders**: `{base}` is the address of the test server, `{closed}` an address where nothing listens, `{token}` a random token of lowercase letters and digits, the same within a run.
- **Headers**: names are in small letters. A request must have those that are stated, with these values. Of the headers listed in `store.json`, one that is not stated must not be sent. Others are free.
- **Core's own words are not in the cases**: a better message is no change of the contract. `warnings` is how many warnings core gives; that there is one counts, not how many. `{message}` in a result stands for any text.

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
| `Extended`, `Sparse`, `fromWire` | the shapes of `shapes-layer.json#data`; `fromWire` makes core's metadata of them |
| `FIELD`, `FIELD_PACKAGE`, `ACME_PACKAGE` | `https://example.org/field/`, `@example/Field_Notes`, `acme.inventory` |
| `T` | `https://example.org/T` |
| `ds` | the store of a sync case |
| `as any`, `as never`, `!` | TypeScript only: ignore |

The prefixes of `shapes.json#prefixes` are loaded before the cases run. Every case starts without contexts.

## Changing it

The files are generated from core, in core's repository, by `npm run contract:update`. The steps, and when to raise the version, are in core's `AGENTS.md`, "The wire contract". What to know beside them:

- By hand are written: this file, `SPEC.md`, `UPGRADE-1.11.md`, the schema (but for the wire version in it) and `server/`. The update leaves them alone.
- Cases are in `src/test-helpers/wire-contract/cases/`, shapes in `shapes.ts` and `moreShapes.ts` beside it and in `src/test-helpers/query-fixtures.ts`.
- The update runs without a store and never contacts one, whatever the environment says. The answers of `results` come from core's SPARQL store on an in-memory SPARQL engine, the requests of `store` from the copy of that store in `src/test-helpers/wire-contract/published/`, whose hash is checked.
- It removes the case file of a feature that is gone, and leaves files it does not know, which `npm test` then reports.
- `src/test-helpers/wire-contract/releases.json` lists every released version with its digest. A line is never changed, so a changed contract needs a new version.

**What core's tests check**: that the files are what core writes; that every envelope fits the schema; that every case named in `SPEC.md`, here and in `UPGRADE-1.11.md` exists; and that these have a case: every public member of the DSL and every function on shapes, every key a shape sync writes, every feature a query can require, every built-in shape.

**What they do not check**, so nobody is told when it is forgotten:

- New public API of the transactions, the routing, the syncs of graphs, the configuration and the catalogs. Those layers have the cases somebody wrote; a new method or option there fails nothing.
- That a member with a case has a case for each of its uses, or for a new behaviour. A change of behaviour shows only where a case has it.
- The sentences of `SPEC.md`. A rule can be wrong while the cases it names are right.
- That the recorded store is the one `@_linked/server` publishes.

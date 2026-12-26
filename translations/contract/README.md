# The wire contract

What every translation of core agrees on: the same query gives the same JSON, the same shapes give the same Turtle, hash and sync, byte for byte, and the same answer of a store gives the same result. The TypeScript library writes these files; the other languages test against them. Nothing here depends on core's source, so the folder can move to a repository of its own.

| File | What it is |
| --- | --- |
| [`SPEC.md`](SPEC.md) | How the encoder works, rule by rule |
| `cases/dsl/<feature>.json` | Queries and the exact JSON core writes for them. The tests |
| `cases/shapes/<feature>.json` | The registry, shapes as Turtle, their hash, and what a sync sends |
| `cases/ontologies`, `results`, `store`, `routing`, `config`, `turtle`, `sync`, `catalogs` | The other layers, see below |
| [`CASES.md`](CASES.md), [`CASES-SHAPES.md`](CASES-SHAPES.md) | The cases of `dsl` and `shapes`, indented for reading |
| `features.json` | The features, in order, with their case ids. The checklist |
| `shapes.json` | The shapes the cases use: metadata, and the TypeScript declaration |
| `shapes-layer.json` | What the `shapes` layer needs beside it: the rest of the built-in shapes, more fixtures, shapes given as data, the order of registration |
| `extension.json` | The query extension `span`, which the cases of extensions use (SPEC 35). Test data, not a part of a library |
| `ontologies.json` | The vocabularies core has constants for, the portable graph names, the reserved words |
| `results-data.json` | The data behind the cases of `results`: creates to send, and their N-Triples |
| `store.json` | Which build of the store of `@_linked/server` the cases of `store` were recorded from (package, commit, hash), what such a store lists in `supports`, and the headers the cases state |
| `data/core.ttl` | The data file of core's own ontology, to ship with a library that syncs ontologies |
| [`server/`](server/README.md) | A server for tests that speaks the protocol of a data server |
| `schema/dsl-json.schema.json` | JSON Schema of every envelope (it cannot state key order) |
| [`COVERAGE.md`](COVERAGE.md) | Every public member of the TypeScript DSL, every shape function, and the cases that use it |
| `version.json` | Wire version, contract version, digest |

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
{"wireVersion": "1.11", "contractVersion": "1.11.0", "digest": "…"}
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

So the digest pins what a program checks against: the cases, lists, schemas, data and `server/server.mjs`. The texts (`*.md`) are left out: a better sentence in SPEC changes no pin.

`.gitattributes` keeps the line ends `\n` on every platform, which the digest needs.

## What changes for a library since 1.10.8

The wire is 1.11: every envelope has `"v":"1.11"`. Nothing else changed in the JSON of a query that could be written before. Seven refused queries are written now, one answer has another key, three cases are gone and 183 are new. No hash of an existing shape changed. The lists say in brackets the section of SPEC.

**The new wire** (1.11)

- [ ] **To write**: `v` (34). If your library decodes, take any `1.x` and a missing `v`, and refuse another major.
- [ ] **To write**: paths of the nodes around, `^.name` (3), in quantifiers, filters and sub-selects. They were refused: `where.quantifiers/outer-path`, `/outer-alone`, `/outer-prebuilt`, `select.inline-filter/outer-path`, `select.subselect/outer-path`, `/outer-computed`. New: `where.outer`, `results.outer`, `results.nested/outer*`.
- [ ] **To write**: a filter on a relation before the one of the quantifier (6), refused before: `where.quantifiers/filtered-earlier`, `where.quantifier-bare/earlier-*`.
- [ ] **To write**: `some()` and `none()` without a condition (6). `where.quantifier-bare`.
- [ ] **To write**: `match`, the nodes no relation reaches (3). `select.match`, `where.match`, `results.match`.
- [ ] **To write**: names for paths that end at the same node, `sharedAs`, and `sharedNodes` in `requires` and `supports` (7, 8, 27). `select.shared-nodes`, `results.shared-nodes`, `routing.features/shared-nodes`.
- [ ] **To write**: a type for literals of any datatype (4). `values.typed-literals`.
- [ ] **To write**: query extensions (35), with `span` of `extension.json` in the tests. `extensions.calls`, `extensions.register`, `routing.features/extension`.
- [ ] **To write**: a path to a node in `equals` (5), `where.node-path`; properties, relations and counts as arguments everywhere (5), `expr.functions/*-properties`, `/first-defined-size`, `/if-then-property`, `/not-property`, `/computed-argument*`, `/relation-argument`.
- [ ] **To write**: `FieldSet.merge` and `.add` keep fields that differ in filter, name or computed value, and join sub-selects of one relation (8). `fieldset.compose`.
- [ ] **To read**: a sub-select answers under its name, no longer under the label of the property (26). `results.labels/subselect` has another answer; `/subselect-twice*` are new.
- [ ] **To refuse, if your library decodes**: the envelopes of `catalogs.decode`: `/other-major`, `/requires`, `/unknown-extension`, `/outer-path`, `/match*`, `/typed-literal-malformed`.
- [ ] **Open, do nothing**: a boolean property, or a relation, as the second part of `and` and `or` (19) and the key of a filtered relation with a name (26). Their cases, `where.logic/boolean-property-last`, `/boolean-property-last-or` and `results.labels/filtered`, are taken out until the owner of core has decided. Go on refusing the first two.

**Shapes**

- [ ] **To refuse** when the shape is declared (2): a sub-shape with a `maxCount` below the `minCount` of any shape it extends, the parent or one further up. `shape.inheritance/max-below-min`; and disallowing a required property, which states `maxCount: 0`: `/disallow-required`, `/disallow-required-above`. A shape given as data gets a warning, as for the other rules.
- [ ] **To write**: a required property that is `deactivated` can be disallowed; the copy is active and asks for no value (2). `turtle.shapes/Awake`, `shape-hash.shapes/Awake`.
- [ ] **To check**: a shape of an app that disallows a required property is refused now. Make the property optional in the parent, or do not extend it.

## What changes for a library since 1.10.7

Two answers of `results` are to another query, and two cases are new. No JSON of an existing case, no hash and no request changed.

- [ ] **To add to the tests**: the query `select.target/one-sorted`, `.one()` of a sorted select; its answer is that of `results.rows/one` now. The answer it had is `results.rows/one-filtered`.
- [ ] **To check**: `results.labels/size` has the query `select.size/relation`, whose number has no name of its own in the query, so the answer has the label of the property. The query before named it.
- [ ] **Nothing to do** for the schema and the server, unless you use them. The schema refuses a grouped select without `fields` and a select with `requires` and no `op`; core writes neither. The server finds an instance through classes in several graphs at once, answers 413 to every client, and never gives the id of a transaction twice.

## What changes for a library since 1.10.6

Five cases of `store.answers` got the mark `library: "unknown"` at a write that may have been carried out: `/empty`, `/closed`, `/closed-reused`, `/closed-in-headers`, `/cut-off`. In five cases of `routing` the made-up answer to a delete by id now names the ids: `routing.shapes/default`, `routing.shapeless/delete`, `/delete-named`, `routing.transactions/commit`, `/shapeless`. 26 cases are new. No JSON of an existing case, no hash and no request changed. The reference server takes the update of the inference trial (`ClassAxioms`).

- [ ] **To write**: the datatype of a native type (2): every whole number `xsd:integer`, every binary float `xsd:double`. Java and C# change `long` and `float`; a shape that means `xsd:long` or `xsd:float` names it. `shape-hash.shapes/NativeTypes`.
- [ ] **To write**: a 5xx without the server's own JSON leaves a commit and a write unknown (28). `store.transactions/commit-page`, `/write-page`, `/graph-page`.
- [ ] **To write**: a query that is not valid ends its transaction, also when the application catches the error (27, point 3). `routing.transactions/invalid-*`; `/unset-context` is the exception.
- [ ] **To write**: a public flag or type for a write with an unknown outcome (28). Test it with every write of `store`: it is there with `library: "unknown"`, and nowhere else.
- [ ] **To refuse, if your library decodes**: `null` for a target or filter, and an operation that does not exist (13). `catalogs.decode/null-members`, `/unknown-op`. A property of a context as a value stays the property: `/context-path`; a `@path` beside `@ctx` that is no text is refused: `/context-path-malformed`.
- [ ] **To add to the tests**: `context/update-computed`, and six queries of `group-by` with their answers in `results.grouped`: `missing-values`, `two-paths`, `having-missing`, `having-missing-not`, `order-missing`, `order-missing-descending`. A store of yours that computes groups itself has to follow the rules in 26; one that sends the query has nothing to change.

## What changes for a library since 1.10.5

22 cases of `routing` changed: the made-up answer to a create now has the id the query asked for, and `routing.transactions/unsupported` has a new mark. `store.ping/empty` got a note. 44 cases are new. No JSON of an existing case, no hash, no shape and no request changed.

- [ ] **To write**: a transaction that rolls back after a store without transactions kept a write is `failed`, not `rolledBack` (27, point 7). `library` states it: `routing.transactions/unsupported`, `/unsupported-fails`, `/unsupported-block`, `/mixed-rollback`, `/mixed-commit-fails`. Four more cases show where the state stays as in core.
- [ ] **To write**: the list of `oneOf` and `notOneOf` of a property may hold a count or a path (5): `where.size/one-of-member`, `{"count":{"oneOf":[["count",{"@path":"scores"}],7]}}`. It was refused before.
- [ ] **To refuse**, each with a case: a filtered path in the `orderBy` of a sub-select (`select.nested-paging/order-filtered`); a path of an outer node at every depth, also in a condition made before (`where.quantifiers/outer-prebuilt`); a computed value and a query context for a disallowed property (`validation/disallowed-computed`, `-context`).
- [ ] **To refuse, if your library decodes**: an update, upsert or delete whose mode does not fit its target or filter (13). `catalogs.decode/contradictions`.
- [ ] **To add to the tests**: nineteen more `dsl` cases, `where.logic/several-*`, `where.logic/boolean-property-alone`, `-last` and `-last-or` (refused), `context/path-size*`, `context/sort` (refused) and `/sort-computed`, `transactions/count-after` and `/exists-after`, `count/nobody-where`, `ask/nobody` and `ask/nobody-shapeless`, and eleven answers, `results.conditions/several-*` and `results.scalars/*nobody*`. They need no new code when your library already writes `not` and the number of values of a context's property (15), and answers a read of nobody without sending it (26).
- [ ] **To document**: the negation of a comparison over several values holds when none fits (6).
- [ ] **Allowed**: a list read whose context has no value may be an empty list instead of `null` (15). `store.contexts/unset-where` and `/unset-grouped` still show core's `null`.

## What changes for a library since 1.10.4

The wire is still 1.10, and no form was taken away. 33 cases changed (31 through fixes in core, two of `store`: `store.transactions/commit-unknown` and `store.answers/empty`); in 74 more only a shape hash did. New cases show the rest. The sections are those of SPEC.

**Queries** (`dsl`)

- [ ] A second `where` adds its condition with `and`, also in core, on selects, counts, asks, updates and deletes (6). `select.builder/where-replaced` has another `wire`.
- [ ] A target with a filter on a write is refused, in both orders (13). `update.bulk/one-after-where` is an `error` now.
- [ ] Casts are written in computed fields, computed sort keys and update values (3). `expr.fields/cast`, `/sort-cast`.
- [ ] A boolean property inside `and`, `or`, `not` gives the array form of that node (6). `where.logic/boolean-property*`.
- [ ] `.size()` keeps the filter of its relation (8). `select.inline-filter/count`.
- [ ] A count can be the argument of a property's method, and has `oneOf` and `notOneOf` (5). Selecting and comparing with it was "may refuse" before.
- [ ] A filter before `some`, `every`, `none`, `equals` and `preloadFor` is kept; before a property in a condition it is refused (6, 8).
- [ ] A path of an outer node in a quantifier, filter or sub-select is refused (6). `where.quantifiers/outer-path` is an `error` now.
- [ ] `.for(id)`, `.for(context)` with a value and `.forAll` take back `.for(null)` (7). `select.target/*-after-null`, `context/subject-set-after-null`.
- [ ] A property of a context gets a cast when the read shape lacks it or has another one; a longer path and a quantifier are refused (15). `context/path-other-shape`, `/path-nested`. It can be selected (`/path-field`).
- [ ] `limit` and `offset` are whole numbers from 0; a sub-select sorts by its own properties only; a context without a value in `.forAll` or `{remove}` is refused; a step after `inTransaction` keeps the `txId` (7, 8, 15).
- [ ] Nested data is validated at every level, not to depth 10 (14).

**Shapes** (`shapes`)

- [ ] The hash text starts with `linked-shape-sync/6`, so every hash is another (23).
- [ ] Prefixed names in paths are expanded with the prefix map of the app; an unknown prefix is refused (21).
- [ ] `flags` holds what the pattern's flags have of `i`, `m`, `s`; `languageIn` and `uniqueLang` are recorded (2, 21).
- [ ] A disallowed property has `maxCount: 0`, always (2).
- [ ] A sync builds and checks the create before it sends the delete, names the shape in the error, and takes `null` as no rows (24).

**Answers, stores and routing**

- [ ] A change with `{add}` or `{remove}` answers `{"added": […], "removed": […]}` (26). Computed fields and counts of a sub-select stand on their member.
- [ ] A comparison with a missing value is false and its negation true (6, `results.conditions`): the server does it, your documentation says it.
- [ ] The store of a data server fills query contexts in when it sends (28, `store.contexts`).
- [ ] An empty answer is an error for a write too (28, `store.answers/empty`).
- [ ] 408 and 524 are gateway timeouts like 502 and 504: the outcome of a commit or write is unknown (27, 28).
- [ ] A shape of a catalog goes to the store of its IRI, or of the nearest shape it extends (33). `catalogs.routing/same-iri`, `/extends`.
- [ ] `ontologies.json` has `owl:DatatypeProperty`.

**Lists of exceptions**: the table "What a library may refuse" (19) has five rows left. The `note` about steps that replace each other is only on `update.bulk/all-after-one`. New fixture: `Translated`, registered by its own cases only. New key in the layer `store`: `contexts`.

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
  "wire": "{\"v\":\"1.11\", …}"
}
```

| Key | Meaning |
| --- | --- |
| `kind` | `op` or `kind` of the envelope; `fieldset` for a field set alone |
| `ts` | The query in TypeScript. Statements before the last one set something up; the last one is the query |
| `wire` | The expected bytes. When `ts` ends in a call that runs (`.count()`, `.exists()`, `.exec()`), it is the envelope that call sends |
| `error` | Instead of `wire`: the query is refused. Yours must refuse it too, unless the `note` says otherwise; `name`, `message` and `when` are core's and need not match |
| `note` | What else to know |
| `reencoded`, `undecodable` | What core does when it decodes `wire`. Only for a library that decodes |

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

An exchange is `{"wire", "answer"}` for a select, `{"wire"}` for a write, and has `fails` when the store must fail it. A task that fails has `rejects`, core's message. Write a small store in your tests that compares each envelope with the next `wire` and gives the `answer`.

Registering for this layer:

- The built-in shapes are those of `shapes.json` and `shapes-layer.json` marked `builtIn`. `shapes-layer.json#registered` has their order, and the fixtures the other cases register.
- The fixture `PathNode` of `shapes.json` is not among them: its IRI is that of the built-in `PathNode` of `shapes-layer.json`. Keep the registries of the two layers apart, or register that fixture for its own cases only.
- Some shapes are registered by their own cases only, as `registered` says: those of `shapes-layer.json#shapes` that are neither `builtIn` nor in `registered.fixtures`. `Notice` of `shapes.json` belongs to the `dsl` cases and is not registered here.

### A case of the other layers

`id`, `title` and `note` as above. A `query` is the id of a case of `dsl`: write that query with your DSL, and it has that case's `wire`. Messages in `error` are core's and need not match; whether there is an error must, and so must the fields this table names.

| Layer | Keys |
| --- | --- |
| `ontologies` | `names` with `named`, or `clashes`: the constants, or the names that several terms get. `register`: calls in order, with `registered` and `suggested` after them and `error.call`, the index of the call that is refused. `prefixes`: the map to load (`before`: the one loaded earlier), `loaded` after it, and `calls` with `result` (`null`: none) or `unknownPrefix` |
| `results` | `query`, `answer` (the text the store sends) and `value` (SPEC section 26). `misfit` instead of `value`: refused, naming that field; empty when the answer as a whole does not fit. `reference`: the server in `server/` gives this answer. `authored`: a rule of the libraries, not of core |
| `store` | `config` of the store, `userToken` (what the hook answers), and `steps`: a `call` (`init`, `query`, `beginTransaction`, `commit`, `rollback`) with its `exchanges` (the exact `request`, and the `answer`: status, body, headers; `cut`: the connection ends after this much of the body, while the header promises more; `closed`: before any answer; or `closed-in-headers`), then `supports` after it, and `value` or `error` with its kind (`name`), `status`, `code` and `detail` (the server's own words). `messageStart` instead of `message`: the rest is up to the language. A date in `value` is `{"@type": "xsd:dateTime", "@value"}`. `nothing`: the call gives no value, not even `null`. `together`: so many of the same call at once. `reused`: the request comes on the connection of the step before, so keep that open. `library`: a rule for libraries that core does not follow, or does not state: `error` (the call fails, whatever `value` or `nothing` says), after a commit the state the transaction gives, `rolledBack` or `unknown`, and after a write `unknown` (it fails, and may have been carried out; the flag of section 28 is set, and at no write without this mark). `contexts`: the query contexts that have a value when this step sends, as name and IRI; the query is made before, and the others have no value. `supports` is a set |
| `routing` | `stores` with what each `supports`, and `steps`. `do`: `default`, `pin` and `unpin` set the routing; `send` sends a `query`, `in` a transaction or `to` a store; `begin`, `commit`, `rollback` and `transaction` (a function, with its own `steps`, and `throws` when it fails); `nest` begins a transaction in one; `storeOf` and `stores` ask the registry. `sent`: what the stores receive, in order, with their `answer`, `fails`, or `unset` (the store cannot run it, since that query context has no value). A `query` may be a case of `dsl` that is refused: sending it fails. Then `value` or `error`, `warnings`, and the `state` of the transaction. `library`: the state in a library, where core gives the one in `state` |
| `config` | `env` and `file`, with `result` or `error`. For `config.graph-targets` only `env` |
| `turtle` | `files`, with `nTriples`, `subClassOf` (the pairs for the hierarchy) and `hash`, or `refused` |
| `sync` | `sync` (`ontologies` or `shapes`), the registrations (`ontologies` with their files, `registered` shapes), `targets` (the graph modes), `stores` with what they hold, `routed` and `goesTo`, and `runs`, one after the other: `options`, `exchanges` (`store` when routed; `answer` or `fails`), `result` or `error`, `warnings` |
| `catalogs` | `catalogs` by name, `pinned` shapes with a store of their own, and `steps`: `in` which catalog (none: the registry), what to `do` (`shapes`, `shape` and `active` look into it, `decode` reads JSON, `with` another catalog), `then` what happens later and where, and `value` (of `shape`: each label with the property it stands for, that of the nearest shape), `wire`, `store` or `error` |

- **`untyped: true`**: only a language without types can write this call (a text where a list belongs, a missing argument, a time of day for an `xsd:date`). A library may leave such a case out by this flag, without a reason of its own.
- **Placeholders**: `{base}` is the address of the test server, `{closed}` an address where nothing listens, `{token}` a random token of lowercase letters and digits, the same within a run.
- **Headers**: names are in small letters. A request must have those that are stated, with these values. Of the headers listed in `store.json`, one that is not stated must not be sent. Others are free.
- A message that depends on the platform is recorded as `messageStart` only.
- `messageStart`, `message` and `warnings` are core's words. That there is a warning counts, its text does not.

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

The files are generated from core, in core's repository:

- `npm run contract:update` runs every case through core and rewrites this folder (not `README.md`, `SPEC.md`, the schema and `server/`, which are written by hand). Run it after a change to the wire, and look at the diff: it is what the other languages will have to follow.
- It runs without a store and never contacts one, whatever the environment says. It removes the case file of a feature that is gone, and leaves files it does not know, which `npm test` then reports.
- `npm test` fails when the files differ from what core writes, when an envelope does not fit the schema, when a public member of the DSL or a shape function has no case, and when a sync writes metadata no case has.
- The answers of `results` come from core's SPARQL store on an in-memory SPARQL engine, the requests of `store` from the copy of that store in `src/test-helpers/wire-contract/published/`, whose hash is checked. Nothing leaves the machine.
- Cases are in `src/test-helpers/wire-contract/cases/`, shapes in `src/test-helpers/wire-contract/shapes.ts`, `moreShapes.ts` (layer `shapes`) and `src/test-helpers/query-fixtures.ts`.
- When a released contract changes and the wire version does not, raise `CONTRACT_REVISION` in `src/test-helpers/wire-contract/generate.ts`. A new wire version sets it back to 0.
- Change `SPEC.md` with it. Then, in each language: implement, update `contract.lock.json`.
- A branch that is stacked on the contract and finds it rewritten (rebased) moves only its own commits. The upstream of its rebase is the last commit of the old contract that it contains, which need not be the last one the old branch had: `git rebase --onto <new contract> <that commit>`. `git merge-base HEAD <old head of the contract>` names it.

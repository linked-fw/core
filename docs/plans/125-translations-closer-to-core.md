---
summary: Second round of the language libraries - a core-fix PR below everything, a select that takes a function everywhere, ontology modules, restricted property shapes in every example, shape routing to several backends and the RemoteDataset store with typed results.
packages: [core]
---

# Language libraries, round 2: closer to core

Round 1 (report 124) gave five libraries that write the same DSL-JSON as core. The owner reviewed them. This round follows that review; where it differs from report 124, this document wins.

## Goal

An app in any of the five languages does what this TypeScript does, in the same words:

```typescript
@linkedShape
export class Person extends Shape {
  static targetClass = schema.Person;
  @literalProperty({path: schema.name, required: true, maxCount: 1, minLength: 1, maxLength: 80})
  declare name: string;
  @literalProperty({path: schema.email, maxCount: 1, pattern: /^[^@\s]+@[^@\s]+$/})
  declare email: string;
  @objectProperty({path: schema.knows, shape: Person})
  declare knows: ShapeSet<Person>;
}

LinkedStorage.setDefaultDataset(new RemoteDataset({url: 'https://data.example.org', token}));
LinkedStorage.setDatasetForShapes(new RemoteDataset({url: 'https://billing.example.org'}), Invoice);

const people = await Person.select((p) => [p.name, p.knows.name]).where((p) => p.name.equals('Semmy'));
```

## Requirements

**R1. The DSL reflects core.**
- `select`, `where`, `orderBy`, `minus`, `update`, `some`, `every` and sub-selects take a function whose argument is the node: `p => …` in the language's own lambda. That is the only documented form, and there is one form for one thing: a second way that only saves characters goes.
- The names are core's in the language's casing (`select`, `where`, `orderBy`/`order_by`, `equals`, `some`, `every`, `size`, `selectAll`, `one`, `deleteWhere`, `forAll`, …). An operator of the language (`==`, `&`, LINQ) may exist beside a name where users of that language expect it.
- A query starts at the shape: `Person.select(…)`, wherever the language can do that.
- The bytes stay core's. What the language cannot do is refused, with a message.

**R2. Ontologies.**
- The library exports core's own vocabularies as modules of terms: rdf, rdfs, xsd, shacl, owl, prov, sd, linked core, graphs, with the terms of `src/ontologies/*.ts` (the contract lists them in `ontologies.json`).
- `createNameSpace(iri)` gives a function from a local name to a node reference. A terms module has the namespace, the function and one constant per term, usable in a shape declaration (a compile-time constant where an attribute or annotation needs one) and in a query.
- `registerOntologies` / `getRegisteredOntologies` / `suggestedPrefixes` with core's checks (README "Registering ontologies"). `Prefix.load` and strict unknown prefixes as in core.
- The naming rule for terms that are no identifier follows core's.

**R3. Examples.** Every library has a runnable example app in `translations/<lang>/examples/`, used by the README and the PR text and run in CI: an ontology file of its own, shapes in their own file with real restrictions (`required`, lengths, `pattern`, ranges, `in`, `nodeKind`, `class`, an owned `contains` property), routing over two backends, queries, writes, and a refused value. No full IRI string where a term exists.

**R4. Routing.** `LinkedStorage` as in core: `setDefaultDataset`, `setDatasetForShapes`, `unsetDatasetForShape`, `getDatasets`, `getDatasetForShapeClass` (nearest pinned ancestor wins, then a pin by shape IRI, then the default). A query that is executed goes there without a word from the user; `exec(dataset)` overrides. Everything below is core's too: a shapeless ask goes to every dataset until one says yes, a shapeless delete only when there is one dataset, feature checks (`supports`) before anything is sent, an ask on a dataset without `ask` as a select of one, a count must be a non-negative integer, a failure is never an empty answer. Named graph routes (`{graph}`) are decided by the server and left out.

**R5. The store.** `RemoteDataset` of `@_linked/server` 4.0.2, the former `BackendAPIStore`. Several can exist, each with its `url`, `token` and own state.
- `POST {url}/call/@_linked/server/<method>`, body `{"args":[<DSL-JSON>]}`, methods `readQuery`, `createQuery`, `updateQuery`, `deleteQuery`, `graphQuery`, `ping`, `beginTransaction`, `commit`, `rollback`. `Authorization: Bearer <token>`.
- Never retried, redirects never followed, TLS verification never off, the token in no message or string form.
- Errors: `RemoteDatasetError` (url, status, code) with `…UnreachableError` and `…UnauthorizedError`; graph refusals by code. `init()` asks `ping`; `transactions` counts as supported only after `ping` listed it.
- A hook for headers per request (the user token of `@_linked/auth` is one use).
- `graphs.allOntologies` and `graphs.allShapes` go to the server unexpanded, which core's store also does when its registry is empty.
- `LinkedStorage.begin()` / `transaction(fn)` come with it, as the store has them.

**R6. Results.** The answer is parsed into typed values: `id` and the selected fields in the shape of core's result rows, dates and numbers in the language's types by the datatype of the property, `null` for no match with `.for`/`.one`, lists for multi-valued paths, nested rows for sub-selects, labels as written. An answer that does not fit is an error that names the field.

**R7. Not included.** SPARQL, other stores (an in-memory one too: the owner does not need it), file storage, live queries, the server side.

The owner added R8-R10 after the start of the round.

**R8. Backends from a config file.** `parseDatasetsConfig` and `loadStores` of core, for the file core reads (`linked.datasets.json`): the same rules for `${VAR}`, `${VAR:-default}`, `_` comments and malformed input. One file serves an app in any language, so the `store` value core uses for `RemoteDataset` means the library's own; other names are registered by the app, never loaded as code by the name in the file. Routing by shape stays in code, as in core.

**R9. Ontology sync (last, lower priority by the owner).** It waits until everything else, texts and reviews included, is done, and holds up no PR. `syncOntologies` as in core: the data files a registration names (Turtle), what is sent for each graph mode, content hashes, registry records, skipping what is unchanged, never deleting what the package does not own. It runs over `RemoteDataset` through graph queries. Together with shape sync there is a routed form, as in core.

**R10. Shape catalogs.** `ShapeCatalog.from(wires, {name})` and `withShapeCatalog(catalog, fn)`: shapes read at run time, of which the same IRI can differ per project or branch. A query keeps the catalog it was made in; the wire never carries it; core's built-in shapes always come from code; a catalog never falls back to the global registry for what it should hold. Rules: `docs/architecture/runtime-instances.md`, "Shape catalogs". The dynamic form of a query (by IRI and labels) is the way in, as there is no class. A scope must not leak between threads or async tasks.

## Steps

| Step | What | Branch | Needs |
|---|---|---|---|
| C | Fix the main findings of backlog 121 in core, one PR to `main` | `fix/dsl-json-findings` | - |
| K | Contract: `ontologies.json`, store and result cases, routing cases, a reference server; rebase on C; 1.10.5 | `claude/fervent-hamilton-wc7scp` | C for the rebase |
| L×5 | R1-R6, R8 and R10 in each library; R9 last | `translations/<lang>` | starts now; K to finish |
| V | Independent review per library; all five against one live reference server | - | L |

The languages start at once with R1-R4, for which nothing is missing, and take the store cases when K has them. After K: `git rebase --onto <new contract> <old contract> translations/<lang>`, pushed with `--force-with-lease`. The owner asked for this rebase; it touches only these seven branches.

## Autonomous decisions

Numbers go on from report 124 (1-19).

| # | Where | Problem | Choice | Alternative | Rationale |
|---|---|---|---|---|---|
| 20 | R1, Python | `Person.name` as the start of every condition | The function form replaces it | Keep both | The owner asked for core's form; two forms double the documentation |
| 21 | R1, Java | `Person.select` is impossible on an interface the user writes | `Person_` stays, as in JPA | Generate the public class from a declaration with another name | The user's own type keeps its own name |
| 22 | R5 | Expanding graph names from a cached registry | Send them as they are | Port the cache | The server resolves them; a stale cache is worse than none |
| 23 | R5 | Transactions were not asked for | Included | Leave out | They are methods of the same store, and `txId` is on the wire already |
| 24 | C | A second `.where` in core replaces the first | It adds; a target together with a filter on a write is refused | Refuse both | The libraries do this already; it can only narrow a query |
| 25 | K | How to test five clients against the real thing | A reference server on core's `InMemoryDataset`, plus recorded cases | Mock servers per language | One truth, and no Fuseki |
| 26 | Git | Fixing core needs a branch of its own | `fix/dsl-json-findings`, PR to `main`, #443 stacked on it | Put it in #443 | The owner asked for one PR below everything |
| 27 | R8 | The config names a store by its npm path | That name maps to the library's `RemoteDataset`; others are registered in code | Load a class by the name in the file | One file for all languages, and a file never decides which code runs |
| 28 | R5, contexts | The server refuses `{"@ctx": …}`, so no query with a context worked through `RemoteDataset` | The store fills in the caller's value when it sends, in core's store too (linked-fw/server PR 246) | Refuse before sending | The query works, and the server never uses its own user for the caller's |
| 29 | Contract | Version after the core fixes | 1.10.5 | 1.11.0 | By rule it is the wire version plus a revision, and the wire stays 1.10 |
| 30 | R5, transactions | The state after a rollback in a store without transactions, where a write was kept | `failed` in the libraries; core says `rolledBack` | Follow core | `rolledBack` would say that the write is gone |
| 31 | R5, transactions | A commit with no clear answer | `unknown` in the libraries; core says `rolledBack` | Follow core | It may have been carried out |
| 32 | C | A target together with a filter on a write, a filtered count in a condition, an outer path in a quantifier | Stay refused, with a clear message | New wire forms and a new wire version | The wire stays the same, and nothing is answered wrongly |
| 33 | R1, .NET | Core's names or those of LINQ | LINQ's (`Any`, `All`, `Count`, `Take`) | Core's, or both | A C# developer expects them, and one name per thing is easier to learn |

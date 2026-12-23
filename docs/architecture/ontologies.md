---
summary: Why core ships its own copies of rdf, rdfs, owl, shacl and xsd, how they differ from the ontologies in packages (Turtle data, the registry, the hierarchy reader, the ontology sync, named graphs and the graph registry, mirror packages), and the rule for which kind you are writing.
---

# Ontologies in core, and ontologies in packages

There are two kinds, and they are not the same thing wearing different names.

## Core's vocabularies are shortcuts

`src/ontologies/` here holds `rdf`, `rdfs`, `owl`, `shacl`, `xsd` and `linked-core`.
`rdf`, `rdfs`, `owl`, `shacl` and `xsd` are **shortcuts core needs without depending on the packages that carry the full
ontologies**. Core cannot import `@_linked/xsd` to know what `xsd:string` is — that package
depends on core.

So they are deliberately minimal:

- the terms core itself references (some with an `ns()` IRI builder),
- **no prefix, no data file, and no registration.**

They are not a smaller version of the real thing and should not grow into one. If core finds
itself wanting a term it does not have, the question is whether core should be reaching for
that term at all.

`linked-core` (`core:`) is different: it is registered like a package's ontology (by
`src/ontologies/index.ts`, imported by core's index), with Turtle data in `src/data/core.ttl` that
types, labels and describes every term. Its module holds only `{id}` literal terms.

`linked-core` is core's own vocabulary: the package kinds `core:OntologyPackage` and
`core:AssetPackage` (`rdfs:subClassOf core:Package`), the terms of its SHACL meta-model extensions, such as
`core:contains`, `core:dependent`, `core:displayHidden`, and `core:generated` /
`core:generatedShape` (the marker and ownership edge of the shapes shape sync generates, see
[owned-values](owned-values.md)), and `core:shapeHash` (the content hash shape sync stores on each
NodeShape it writes, so the next sync skips an unchanged shape). The `shacl` shortcut likewise grows only by the terms core
writes, e.g. `sh:targetObjectsOf` for those generated shapes.

Core names nothing npm-specific: npm's terms (a package's name, version, repository, dependencies)
are the vocabulary package `@_linked/npm` (`https://linked.cm/ont/npm/`), which core refers to by
IRI only. The graph registry's own `core:package` / `core:version` stay in core.

## A package's ontology is the full thing

Everywhere else — `@_linked/xsd`, `@_linked/schema`, `@_linked/sioc` and the rest — an
ontology is the complete vocabulary, and carries what core's shortcuts leave out:

| | core's shortcuts | a package |
|---|---|---|
| terms | only what core uses | the whole vocabulary |
| data file | none | `src/data/<name>.ttl` (Turtle), read on the server only |
| registered | no | by the package's `ontologies/index.ts` (`registerOntologies`) |
| prefix | none | none: it suggests one in its data (`vann:preferredNamespacePrefix`); the app's prefix map decides |

## Ontology data is Turtle

A package's vocabulary ships as Turtle under `src/data/`, one file per vocabulary, written by a
deterministic writer (fixed prefix block, subjects sorted, `a` first, predicates sorted), with no
blank nodes and no graphs. `linked build` copies `src/**/*.ttl` into `lib/esm/` with the same
layout, so a module's relative path to its data holds in both trees.

The package's `ontologies/index.ts` names the files (`data`, relative to its own
`import.meta.url`), and core reads them with `loadOntologyFiles` when asked:

```ts
registerOntologies([{name: 'my-vocab', namespace, terms, data: ['../data/my-vocab.ttl']}], import.meta.url);
```

`loadOntologyFiles(moduleUrl, files)` resolves each file against the module URL and reads it as
text. Ontology modules are reachable from browser bundles, so the loader imports
`node:fs/promises` dynamically through a variable specifier (kept out of bundles), and a client
build gets a stub through the `browser` export condition; calling it in a browser rejects. A
missing file rejects, naming the file.

An ontology without data has no `data`. A load that resolves to anything other than a list of
strings is skipped with one warning naming the package.

Registration does not load the data.

## The registry

`registerOntologies` records each ontology as
`{packageName, name, namespace, suggestedPrefix?, load?, files, terms}` (`terms`: the terms
module, read by the mirror check) in core's shared state (`getRegisteredOntologies()` from
`utils/Package`), keyed by package and name, so a module evaluated twice (Vite SSR) or seen by two
copies of core registers once. It registers no prefix; `suggestedPrefixes()` lists the suggestions
for a tool that builds an app's prefix map. A package may register several ontologies (dcmi registers
three); the readers group them by package.

### Installed packages register explicitly

A package registers from its `ontologies/index.js`, which its entry imports. An app that deep-imports one shape file
(`@_linked/schema/shapes/Person`) never evaluates them, so the registry would lack that
package's data. Whoever syncs or checks therefore registers the installed packages first:

```ts
import {registerInstalledOntologies} from '@_linked/core/ontology/registerInstalled'; // server only

const names = await registerInstalledOntologies(packageDirs); // package roots
```

It imports `<dir>/lib/esm/ontologies/index.js` of each directory (the cli's build layout), in
the order given, and returns the names of the packages it registered. When the host has installed a module loader (`linked start` in dev; see
[Loading package modules](./loading-package-modules.md)), a package that the app resolves to that
directory is imported through the loader by specifier instead,
`<name>/ontologies/index` (when `src/ontologies` or `lib/esm/ontologies` has an index), so
it is the same module the app's own import of it gets and Vite never sees a second copy. Without
a loader (a built app, the cli's build check), or for a directory the app does not resolve the
package to, the index is imported natively by its path. A directory without an index is skipped silently, a directory given twice
(also through a symlink) is imported once, and an index that throws is warned about,
naming the file, and its package left out. Registration is idempotent, so a package the app
already imported is unaffected.

A workspace package in dev has no `lib/` (nothing builds it), only
`src/ontologies/index.ts`. For such a directory the helper imports that source module
through `options.importModule` (absolute file path), when given; without it the directory is
skipped as before. The server passes Vite's `ssrLoadModule` in dev:

```ts
await registerInstalledOntologies(packageDirs, {importModule: (file) => vite.ssrLoadModule(file)});
```

The server's boot and `POST /admin/sync-shapes` call it with
every linked package directory they discovered (transitively) before the ontology sync and the
shape check; the cli's build check calls it with the package's own directory and its
`@_linked/*` dependencies'.

## The hierarchy reader

`@_linked/core/ontology/hierarchy` (server only; it imports `n3` dynamically):

- `hierarchyFromTurtle(texts, sources?)` — every `rdfs:subClassOf` between two IRIs in the
  default graph, deduped and sorted by subject then object. Blank-node superclasses (OWL
  restrictions), literals, named graphs and every other predicate are dropped. A parse error
  rejects naming the source; the callers skip only that package.
- `subClassClosure(triples)` — class → every transitive superclass (pure).
- `definedTermsFromTurtle(texts)` — every IRI subject: the terms the data defines.

Only the hierarchy leaves the file. Labels, comments and the rest of the vocabulary stay in the
Turtle, for tools that read it directly.

## The class hierarchy in memory

`@_linked/core/ontology/classHierarchy` (browser-safe) answers class questions synchronously,
for code that cannot ask the store:

- `superClassesOf(iri)` / `subClassesOf(iri)` — reflexive and transitive; an unknown IRI gives
  `{iri}`.
- `setOntologyHierarchy(triples)` — replaces the ontology triples it uses.

Its closure is the union of two sources. The shape tree is always there: a shape targeting C that
extends a shape targeting D gives `C ⊑ D`, so a browser has these edges too. The ontology triples
are there once set: `loadOntologyHierarchy()` (in `ontology/hierarchy`, server only) parses every
registered package's data and sets their union. The ontology sync sets it from the parse it
already does, the shape check loads it when not given a `hierarchy`, and an app's boot loads it
whether or not it syncs. The shape check requires every shape edge in the ontology data, so on a
server the union is the ontology closure. The closure is rebuilt when the shape registry or the
triples change, and kept per catalog.

### Validating by class

`validateByClass(data, {types?, mode?, maxDepth?})` (`@_linked/core`, beside `validate`) is SHACL
class targeting in process: it validates a node against every registered shape that targets one
of its types or a superclass of one (`superClassesOf`). The types come from `types`, else from
the data's `type` (or full `rdf:type` IRI) values. Per class the least specific shapes run
(`getShapesForTargetClass`): a sub-shape that inherits its class is covered by its root, a
sub-shape with its own class runs for nodes of that class; data-only shapes count the same. The
node is described by all of them together, so a property one declares is not undeclared for the
others; results are in shape-id order without duplicates. No known type, or no shape for any,
validates nothing: the report conforms and carries one `sh:Info` result saying so. The store's
SHACL validation stays the one that matters; this is for checking data before it is written.

## The ontology sync

The store infers `rdf:type` through `rdfs:subClassOf`, so each app dataset must hold the class
hierarchy of every package the app registers. Core relies on it (README, Store requirements):
class-scoped reads and bulk mutations, the owned-link check (it accepts the value shape's class
and `sh:class`, and a subclass instance through its inferred type), the owned walk's cycle hops
(`?n a <C>`) and the single-owner constraint (one `sh:class`) carry no list of subclasses of
their own. The owned walk also reads the in-memory hierarchy (`subClassesOf`) to find every shape
its guards match. `syncOntologies(ds?, {force, packages,
orphanScope})` (`@_linked/core/ontology/syncOntologies`, server only) writes each package's
**whole ontology data** (labels, comments and the rest along with the hierarchy) into its own
ontology graph (see the next section):

- the graph is `OntologyGraph.iriFor(packageName)` (`{package IRI}/graph/ontology`), recorded in
  the graph registry as an `OntologyGraph` (`package`, `sources`: the data files), which feeds
  the store's hierarchy when the store builds its hierarchy from the registry (below);
- the hash is `ontologyGraphHash(texts)`: SHA-256 of `linked-ontology-sync/2\n` + the package's
  raw data file texts in registration order, joined with `\n`, recorded as the graph's
  `core:contentHash`; bumping the prefix makes every dataset rewrite its graphs once;
- an unchanged hash writes no graph (an unforked branch stays unforked); a changed or new package
  is created or replaced whole in one graph query, the body sent as N-Triples (each file parsed
  with its own blank-node prefix, so prefixes and blank-node labels of several files never
  clash); `force` replaces every package;
- `orphanScope: 'all'` (without `packages`) drops the ontology graph of every package no longer
  registered.

A store without graph queries (`unsupported-query-kind`, or a dataset class without
`graphQuery`) is refused in the `'package'` and shared modes: the sync throws an error naming the
store before it writes anything. Such a store can only use `ontologyGraph: 'default'`.

**The inference probe** (`probeHierarchyInference(ds?)`, `@_linked/core/ontology/hierarchyProbe`)
decides only a warning. Before the sync writes its first package graph (a sync with nothing to
write runs no probe, so it sends nothing but its reads), it creates two
temporary graphs recorded as `OntologyGraph`s (record `package` `@_linked/inference-probe`): the
hierarchy graph `{data root}/graph/import/linked-inference-probe-{random}`, which feeds the
hierarchy and holds `probe:Named rdfs:subClassOf sd:NamedGraph`, and the data graph `…-data`
(`feedsHierarchy false`), which holds `probe:named a probe:Named` and `probe:default a
probe:Default`. It asks through the `NamedGraph` shape, `.from()` the data graph, so the answer is
about a hierarchy reaching nodes stored in other graphs:

| Answer | How it is found | The sync |
|---|---|---|
| `'named-graphs'` | `probe:named` is an `sd:NamedGraph` | package graphs; no warning |
| `'default-graph'` | not; after `probe:Default rdfs:subClassOf sd:NamedGraph` is written into the default graph, `probe:default` is | package graphs; one warning that class-scoped reads miss subclass instances |
| `'none'` | neither | package graphs; the same warning |

On every answer core keeps no copy of the hierarchy in the default graph.

The default-graph axiom is removed and both graphs dropped whatever the answer (best effort; when
the axiom cannot be removed the graphs stay as the marker). The next probe sweeps probe records
older than five minutes, with their default-graph axioms, and `orphanScope: 'all'` prunes them
too. A package graph whose create is refused (`graph-exists`: another process created it, or it
holds triples without an `OntologyGraph` record) is replaced, or dropped and created again. The answer is cached per
dataset object for the process (`resetHierarchyInference(ds?)` drops it). A probe that fails
with `unsupported-query-kind` is refused as a store without graph queries; any
other failure is warned about, and the sync writes the package graphs. Measured on the stores core is tested
against: `ghcr.io/linked-fw/fuseki:6.2.0-2` answers `'named-graphs'`, `6.2.0-1`
`'default-graph'`, a stock `secoresearch/fuseki:6.2.0` (and a `mem` dataset on the image)
`'none'`.

It runs at app boot and through the app's control route, before shape sync.

### Graph targets: where the syncs write

Everything above is the `'package'` mode, the default. The process's two graph targets
(`@_linked/core/utils/graphTargets`: `ontologyGraph` and `shapeGraph`, each `'package'`,
`'default'` or an absolute graph IRI) choose the others. They are one global setting, not a
store's: the host calls `setGraphTargets` once at boot (`@_linked/server` from
`LINKED_ONTOLOGY_GRAPH` / `LINKED_SHAPE_GRAPH`), and the syncs and readers read `getGraphTargets()`.
The state is `sharedState('@_linked/core', 'graphTargets')`, so every copy of core sees it. Each
value is checked when it is set. The README's
"Ontology and shape graphs" has the user-facing table; the mechanics:

- **Shared graph (an IRI).** One `OntologyGraph` record at the IRI (`feedsHierarchy` true), its
  body every package's data in one N-Triples text (each file with its own blank-node prefix),
  its record's `packageHashes` one `"{package} {ontologyGraphHash}"` per package (`core:packageHash`)
  and `sources` `{package}/{file}`. Hash: `sharedOntologyGraphHash` = SHA-256 of
  `linked-ontology-shared/1\n` + the sorted package lines. A mismatch rebuilds the graph whole in
  one graph query; the probe runs before it, as for package graphs. The shape sync's shared graph
  is the same with `ShapesGraph`: every package's `shapes.ttl` text and the app's generated shapes
  (when `appShapes` is given), hash `sharedShapeGraphHash` (`linked-shape-graph-shared/1\n`).
- **`'default'`.** The ontology sync builds one update (`IDataset.replaceDefaultGraphTerms`,
  compiled by `sparql/defaultGraphTerms.ts`): a `DELETE` of every package-owned term (subjects
  under a registered ontology namespace, plus the IRI subjects of the current Turtle and the hash
  node `https://linked.cm/pkg/core/ontology-sync/default-graph`) with its outgoing triples and the
  blank nodes below them, then an `INSERT DATA` of every package's data and the new hash. The
  delete follows up to `DEFAULT_GRAPH_TERMS_DEPTH` (8) blank-node steps, each a link to a blank
  node and then any number of `rdf:rest` links, through blank nodes only, so it never walks
  through an IRI into another term's structure. The hash, `defaultGraphOntologyHash`, covers the
  namespaces and the package hashes (`linked-ontology-default/1\n`). The probe for this mode is
  `probeDefaultGraphInference(ds?)`: `probe:Default rdfs:subClassOf core:OntologySync` and an
  instance written into the default graph in one replace, asked for through the `OntologySync`
  shape, then removed. The shape sync runs `syncShapes`, whose rewrite of a shape keeps the
  links others hold to it.
- **Readers.** `expandReadGraphs` maps `graphs.allOntologies` / `graphs.allShapes` through the
  global targets before the registry expansion: a shared IRI reads that graph, `'default'` the
  default graph (alone, `{defaultGraph: true}`; with other graphs, `graphs.default` through
  `mapGraphName`).
- **Other modes' data** is reported in one warning per sync (registry records of package graphs,
  shared records, the default-graph hash node, default-graph shapes) and never
  moved or pruned. `orphanScope: 'all'` in the package mode skips shared records.
- **Results** carry `target` (the mode the run wrote in).

## Named graphs and the graph registry

A dataset keeps named graphs on purpose (a package's whole ontology data, its shapes,
draft graphs), and records each one in the **graph registry**, a named graph at
`https://linked.cm/pkg/core/graph/registry` (`graphs.registry`), the same IRI in every dataset.
A record is described with SPARQL Service Description plus core terms; its subject is the graph
IRI:

```turtle
# in GRAPH <https://linked.cm/pkg/core/graph/registry>
<https://linked.cm/pkg/schema/graph/ontology> a core:OntologyGraph ;
  sd:name <https://linked.cm/pkg/schema/graph/ontology> ;
  core:package "@_linked/schema" ; core:version "1.7.0" ;
  core:contentHash "3f9c…" ; core:feedsHierarchy true ;
  dcterms:modified "2026-10-30T10:12:00Z"^^xsd:dateTime ;
  dcterms:source "data/schema.ttl" .
```

The record's class is the graph's kind, a built-in shape in `@_linked/core/shapes/NamedGraph`:
`NamedGraph` (`sd:NamedGraph`, fields `name`, `contentHash`, `feedsHierarchy`, `modified`,
`sources`, `attributedTo`), `OntologyGraph` and `ShapesGraph` (adding `package`, `version`) and `DraftGraph`, each
class `rdfs:subClassOf sd:NamedGraph` in `core.ttl`. Selecting `NamedGraph` returns every kind's
records through the store's inference; its `select()` reads the registry (the shapes declare
`static storedInGraph`), so callers never name it. `feedsHierarchy` is true for an
`OntologyGraph` unless its creator sets it false, and always false for the other kinds; a store that builds its hierarchy from the registry reads
it to decide which graphs feed inference.

Package graphs are `{package IRI}/graph/{kind}` (`OntologyGraph.iriFor('@_linked/schema')` →
`https://linked.cm/pkg/schema/graph/ontology`); graphs a dataset owns hang under its data root,
`{DATA_ROOT}/graph/{kind}`.

**Graph queries.** A graph and its record change together, through `IDataset.graphQuery`
(required; a store without graph support throws `GraphQueryError('unsupported-query-kind')`).
A graph query is a write, so it is not one of the reads of `IDataset.readQuery` (select, count,
ask, triples and terms reads): routers fork for it and report it as a write, and a transaction
refuses it. Reading a graph's triples (`NamedGraph.readContent(g)`) is a triples read.
The statics build one graph query per call, and a SPARQL store runs it as one update (one
transaction):

| Call | Graph query |
|---|---|
| `OntologyGraph.create({id, package, version}).withContent(c)` | `graph_create` (refused when registered, or when the graph holds triples without a record: `graph-exists`) |
| `NamedGraph.replaceContent(iri, c)` | `graph_replace` (refused when not registered: `graph-not-registered`) |
| `NamedGraph.patchContent(iri, {insert, delete})` | `graph_patch` |
| `OntologyGraph.update(iri).set({version})` | `graph_patch` with a record and no body (hash kept) |
| `OntologyGraph.update(iri).set({version}).replaceContent(c)` | `graph_replace` with the record |
| `OntologyGraph.delete(iri)` | `graph_drop` (graph and record) |

Each condition is part of the update, not a separate read before it: a create writes only while
the graph has no record and holds no triples, a replace or patch only while the record exists.
Of two concurrent creates exactly one writes; the other reads that its update wrote nothing and is
refused (`graph-exists`). A SPARQL store marks the record its create wrote with a one-time claim
(`core:graphCreateClaim`), reads it back in one SELECT and removes it, so a create is the update
plus two small requests. A replace or patch that loses a race with a drop writes nothing, so no
half record is left. The result's `changed` is true whenever the body or a record field was
written: a record-only update that sets `feedsHierarchy` changes what the store infers.

Content is `{mediaType: 'text/turtle' | 'application/n-triples', text}`. Core fills the record's
automatic fields: `sd:name`, `core:contentHash` (`sha256Hex` of the content text, or a hash the
caller passes; for a patch, of its delete text, a newline and its insert text) and
`dcterms:modified`. A record field is a literal or, for `attributedTo` (`prov:wasAttributedTo`,
who the content is attributed to, e.g. a host's system actor), a node: the caller passes `{id}`
and the record holds the IRI, so a mark rides in the same query as the content
(`ShapesGraph.update(g).set({attributedTo: {id}}).replaceContent(c)`) and reads back as `{id}`.
A field set to `null` in an update is cleared.
The calls are server-only (a browser call throws; the import does not), and a
store parses each body before it enters a request. A receiving process checks a graph query that
arrived as JSON with `parseGraphQuery`.

**Portable names** (`@_linked/core/ontologies/graphs`): `graphs.default`, `graphs.union`,
`graphs.allOntologies`, `graphs.allShapes` and `graphs.registry`, under
`https://linked.cm/pkg/core/graph/`. A store maps them to its own names; every write to one is
refused (`graph-name-read-only`), the registry included: it is written only as part of a graph
query on another graph. A store also refuses its own reserved names (`SparqlDataset`'s
`isReservedGraphName`, by default Jena's `urn:x-arq:` names).

### Reading graphs

A read names its graphs with `.from(graph | graph[])` on a select, count or ask (`.count()` and
`.exists()` keep it); without it a read uses the shape's default read set when it declares one
(below), else the default graph, as before. The names travel as
written, in the DSL-JSON field `graphs` and the IR field `graphs`, and the store expands them:

| Name | Read as |
|---|---|
| a graph IRI, `graphs.registry` | itself |
| `graphs.allOntologies`, `graphs.allShapes` | every graph the registry lists with an `OntologyGraph` / `ShapesGraph` record |
| `graphs.default` alone | the default graph, as without `.from()` (in `GRAPH <name>` on a store that declares `SparqlOptions.defaultGraphName`) |
| `graphs.default` with other graphs | the default graph under the store's name for it, through `VALUES` (below) |
| `graphs.union` alone | the store's name for it (`SparqlOptions.mapGraphName`; Fuseki `urn:x-arq:UnionGraph`), or no `GRAPH` at all (`unionGraph: 'default-dataset'`) |

`graphs.union` together with other graphs is refused (`unsupported-query-kind`; it holds them
already), and so is `graphs.default` with other graphs on a store without a name for it
(`mapGraphName`). A set that expands to no graph matches nothing; the store answers it without a
request.

`SparqlDataset` compiles one graph as `GRAPH <iri> { … }` around the whole pattern, and several
as `FROM NAMED <g1> … <gK>` with one `GRAPH ?g_<subject> { … }` block per subject: a subject's
data lives in one graph, so its graph variable is shared by all its blocks, OPTIONAL and EXISTS
ones included. A set holding the default graph has no `FROM NAMED` (on Jena any `FROM NAMED`
hides the default graph, even from `VALUES` and `GRAPH <urn:x-arq:DefaultGraph>`); each subject
then reads `VALUES ?g_<subject> { <urn:x-arq:DefaultGraph> <g1> … }` with its `GRAPH` block. So does
every set on a store that declares `typeChecks: 'hierarchy'`, since `FROM NAMED` would hide the
hierarchy (see [What a store may declare](../../documentation/sparql-algebra.md#what-a-store-may-declare)).

```ts
import {graphs} from '@_linked/core/ontologies/graphs';
const people = await Person.select((p) => [p.name, p.knows.name]).from(graphs.allOntologies);
```

```sparql
SELECT DISTINCT ?a0 ?a0_name ?a1_name ?a1
FROM NAMED <https://linked.cm/pkg/a/graph/ontology>
FROM NAMED <https://linked.cm/pkg/b/graph/ontology>
WHERE {
  GRAPH ?g_a0 { ?a0 rdf:type schema:Person . }
  OPTIONAL {
    GRAPH ?g_a0 { ?a0 schema:knows ?a1 . }
    OPTIONAL { GRAPH ?g_a1 { ?a1 schema:name ?a1_name . } }
  }
  OPTIONAL { GRAPH ?g_a0 { ?a0 schema:name ?a0_name . } }
}
```

**A shape's default read set.** A shape class may declare the graphs a read of it covers without
`.from()`: `static defaultReadGraphs` (a graph IRI or a list, portable names included, inherited
by subclasses). The term and shape shapes declare it, so a read of them finds the ontology and
shape graphs without naming them:

| Shapes | `defaultReadGraphs` |
|---|---|
| `NodeShape`, `PropertyShape` (core) | `graphs.allShapes` |
| `Class`, `Property` of `@_linked/rdfs`, and through them OWL's `Class`, `Restriction`, `ObjectProperty`, `DatatypeProperty`, `AnnotationProperty` | `graphs.allOntologies` |

```ts
const classes = await OwlClass.select((c) => [c.label, c.subClassOf]); // reads graphs.allOntologies
const drafts = await OwlClass.select((c) => c.label).from(draftGraph); // .from() wins
```

- **On the IR, not only in the compiled query.** Lowering puts the set on the IR's `graphs`, as if
  the caller had written `.from()`, so every check of a read's graphs (a store's access rule, a
  gateway) sees what the read covers. The DSL-JSON carries only what the caller wrote: the
  receiver lowers it and applies its own copy of the shape's declaration.
- **`.from()` wins**, and a set replaces the shape's graph routing for reads, as `.from()` does.
  A subclass opts out with `static defaultReadGraphs = graphs.default`.
- **Reads only.** Writes are untouched: a mutation of these shapes writes where it did (the default
  graph, or its route), and a package's ontology or shape graph is still written only by its sync
  (`graph-name-read-only`). Code that writes them into the default graph reads them back with
  `.from(graphs.default)` (the default-graph shape sync, `syncShapes`, does).
- **The graph targets apply.** Under `'default'` the set reads the default graph, under a shared
  IRI that graph. `InMemoryDataset`, which keeps one graph, reads it for `graphs.allOntologies`
  and `graphs.allShapes`.
- **A graph route for such a shape is refused** (`graph-name-read-only`): its instances would be
  written where its reads never look. A dataset pin (`setDatasetForShapes` without `graph`) is fine.
- **The whole read covers the set.** A traversal from a shape shape into terms
  (`ns.targetClass.label`) reads the shape graphs only; read the terms with a read of their own.
- **Shape catalogs:** the set is read from the class registered in code for the shape IRI, so a
  query received as DSL-JSON and lowered inside a catalog gets it too.
- A triples read has no shape, so it has no default read set: it names its graphs.

**`isolateLinkedTypeChecks`** (a `SparqlOptions` flag, set per store, never per query): a subject
reached through a link that carries an inferred type check gets that check in a second block on
the same graph variable, after the block that reads one of its stored triples. The rows are the
same; on Jena, which reorders the patterns inside one block and would run the type check in every
allowed graph, it is about twice as fast (the measurements are in `graphScope.ts`). The generator
emits no linked type check (graph routing does not need one: a subject's graphs come from its
shape, see below), so the flag changes no generated query.

**The registry cache.** A store reads its registry once per dataset and process (one `SELECT` on
`graphs.registry`) and keeps it: its own graph queries update the cache in the same step, so its
next read sees a new or dropped graph; `invalidateGraphRegistry(dataset?)` (on the store, and as a
package export by cache key) drops it when another process changed the graphs (a host app pushes
this to the apps it runs); an entry older than 30 seconds (`GRAPH_REGISTRY_MAX_AGE_MS`) is re-read. A
store keys the cache with `graphRegistryKey()` (default: one key per instance; a store overrides
it with its dataset's identity). Writes never depend on the cache.

### Graph routing

Storage rules pick the graph the way they pick the dataset: a **route** maps a shape to one named
graph of one dataset, so ordinary code never names a graph. Without routes everything lives in the
default graph, exactly as before routing existed.

Routes live in the app's code (its `linked.backend.storage.ts`), never in the datasets config,
which keeps what changes per deployment. A route states intent; developers do not write graph
IRIs:

```ts
import {dataGraph} from '@_linked/core/ontologies/graphs';

LinkedStorage.setDatasetForShapes(store, [Article, Comment], {graph: 'own'});
LinkedStorage.setDatasetForShapes(store, [Tag, Category], {graph: dataGraph('taxonomy')});
```

| Route | Graph |
|---|---|
| `'own'` | `{DATA_ROOT}/graph/{package slug}/{shape name}` — one graph per shape |
| `dataGraph('slug')` | `{DATA_ROOT}/graph/{slug}` — shared by the shapes routed to it |
| an absolute graph IRI | as given (advanced use) |

- **`'own'`**: the package is the one the shape class was registered by (`linkedPackage(name)`); its
  slug is `packageNameToSlug(name)` (npm scope dropped, every run of characters other than ASCII
  letters and digits → `-`, trimmed, lower-cased: `@acme/news-site` → `news-site`); the shape name
  is the shape IRI's last segment, case kept (`@linkedShape({name})`, else the class name). So
  `Article` of `@acme/news-site` → `{DATA_ROOT}/graph/news-site/Article`. A shape no package
  registered is refused.
- **`dataGraph(slug)`**: the slug is one or more `/`-separated segments, each
  `^[a-z0-9]+(?:-[a-z0-9]+)*$` (`articles`, `news/archive`); anything else throws.
- **`DATA_ROOT`** is the store's: `IDataset.dataRoot()` (a `SparqlDataset` returns its
  `SparqlOptions.dataRoot`, the root it mints ids under), else the process's `DATA_ROOT`; trailing
  slashes dropped (`dataRootOf(dataset)`). It is joined each time the routing is read, so a root
  the store learns later is the one used. A route that needs a root the store lacks is refused when
  resolved, with the shape named.
- **Managed graphs are refused.** A route never names a graph the store manages itself: a portable
  name, the graph registry, a package's ontology or shape graph (`…/pkg/{slug}/graph/…`), the
  app's shape graph (`{DATA_ROOT}/graph/shapes`, so `dataGraph('shapes')`) or an imported graph
  (`{DATA_ROOT}/graph/import/…`). The refusal is `GraphQueryError('graph-name-read-only')` and names
  the shape and the graph: when the route is set, or, for a full IRI under the data root, when the
  routing is read. (Draft graphs, `{DATA_ROOT}/graph/drafts/…`, stay routable: an app routes its
  draft shapes there.) The managed kinds are the top segment of a `dataGraph()` slug; an `'own'`
  route's top segment is its package slug, so a package slugged `import` or `shapes` routes to its
  own graphs (`{DATA_ROOT}/graph/import/Article`). Only an `'own'` graph named exactly like an
  imported graph, `graph/import/{lower-case slug}` (a shape named in lower case), is refused.

`setShapeGraphs(dataset, {<shape IRI>: route})` records routes directly (a composite dataset
registers them on the store it forwards to); `getShapeGraphs(dataset)` returns them resolved, and
`graphRoutingFor(dataset)` is what reads and writes compile with. Routes are kept per dataset
object, by shape IRI.

- **A shape's graph** (where its instances are written): its own route, else its nearest routed
  super-shape's, else the default graph.
- **A shape's read set**: its graph, every registered sub-shape's graph, and the read set of every
  shape that owns it, or one of its super- or sub-shapes, through a `contains` property (an owned
  node is written into its owner's graph; an album that owns a panorama cover puts its graph in the
  read set of the photo shape the panorama extends).

**Reads** with no `.from()` give each subject group the read set of its shape: the root's shape,
an object property's value shape, or, through a `contains` property, the owner's set. A subject
of unknown shape may be in any routed graph or the default graph. The forms:

| Situation | SPARQL |
|---|---|
| every subject reads only the default graph | unchanged |
| every subject reads the same single graph | `GRAPH <g> { whole pattern }` |
| named graphs only | `FROM NAMED` their union; per subject `GRAPH <g>` (one graph), `GRAPH ?g` (the whole union) or, for a type-checked subject with a narrower set, `VALUES ?g { … }` + `GRAPH ?g` |
| the default graph with named graphs | no `FROM NAMED`; default-only subjects plain, one-graph subjects `GRAPH <g>`, others `VALUES ?g { <store default name> … }` + `GRAPH ?g` |

A link through a complex `sh:path` is read where it is stored. An inverse step `?a ^<p> ?b` whose
two ends may live in different graphs is written the stored way round, `?b <p> ?a`, and read with
`?b`: a writer's articles (`Writer.articles = ^author`) are read in the articles graph, in a
select (`w.articles.title`, or `w.articles` and `w.articles.size()` as values), a where clause
(`EXISTS` included), a count and an ask. Any other complex path (a
sequence, an alternative, `*`, `+`, `?`) between ends that may live in different graphs is refused
(`GraphQueryError('unsupported-query-kind')`): its middle nodes have no graph to be read in. Ends
that both read the same one graph are read as before, and so are a path to a literal and an
alternative of forward IRIs (`<a>|<b>`), which are stored with their subject.

`VALUES` is written where a subject's graph variable is first bound, not again in the OPTIONAL
blocks that join on it. With `SparqlOptions.namedGraphUriParameter` the `FROM NAMED` set goes to
the transport as the protocol's `named-graph-uri` parameters instead
(`executeSparqlSelectWithNamedGraphs`, which a store with the option overrides; the default
refuses rather than read every named graph).

**Writes.** A create goes into the shape's graph (`INSERT DATA { GRAPH <g> { … } }`); nested
owned (`contains`) nodes are created there too. A nested node the mutation does not own is written
into its own shape's graph, in the same update, as one `GRAPH` block per graph (plain triples for
the default graph; under `WITH <g>`, the store's name for the default graph), while the link to it
stays with its holder: `Article.create({author: {name: 'Ann'}})` writes the article and its
`author` link in the articles graph and Ann in the people graph, where `Person.select()` and
`Article.select((a) => a.author.name)` read her. The same holds for the nested creates of an
update or upsert. An update or delete of existing subjects runs in the graph the
subject lives in: when the shape's read set is one graph, `WITH <g>` before the
`DELETE`/`INSERT`; when it holds several (a sub-shape's or an owner's graph), the same update finds
the graph:

```sparql
DELETE { GRAPH ?g_w { … } } INSERT { GRAPH ?g_w { … } }
WHERE {
  { SELECT DISTINCT ?g_w WHERE { VALUES ?g_w { <people> <staff> } GRAPH ?g_w { <bob> a ?o } } }
  GRAPH ?g_w { … FILTER(EXISTS { <bob> a ?t }) }
}
```

The lookup finds the graph where the subject is typed (an untyped half-node does not count). A
subject found in none of them is left alone; an upsert of one creates it in the shape's graph
(`BIND(COALESCE(…))`); a bulk update or delete runs in every graph of the set where it matches; a
delete of several ids is one operation per id in one request. Old values and owned walks are read
and removed in that graph only. Two reads leave it, inside the same update:

- **Incoming references.** A delete by id removes the links to its subject in every graph that may
  hold one: the read sets of the shapes that declare a property whose value shape is the deleted
  shape, a super-shape (the base `Shape` included) or a sub-shape of it, plus the subject's own
  graph set. The template gets `GRAPH ?g_in { ?s ?p2 <id> }` and the WHERE a UNION branch
  `VALUES ?g_in { … } GRAPH ?g_in { ?s ?p2 <id> }` (the default graph under the store's name for
  it, so such a store needs `mapGraphName`). A delete that keeps incoming links
  (`_keepingIncoming()`) and the bulk deletes, which never remove incoming links, are unchanged.
- **Linked nodes.** A where clause (`update().where()`, `deleteWhere`, `EXISTS` included) or a
  computed field (`p.bestFriend.name.ucase()`) that follows a link reads the linked node in its
  value shape's read set, in a block nested in the mutation's graph: `GRAPH <g> { … }` for one
  graph, `VALUES ?g { … } GRAPH ?g { … }` for several (the routed reads' forms with the default
  graph in the mix; an update has no `FROM NAMED`). A node reached through `contains` stays with
  its owner, and a link inside the subject's own one graph compiles as before. The templates stay
  in the subject's graph. An inverse path `^<p>` into another graph is written the stored way round
  (`?linked <p> ?subject`) and read with the linked node; any other complex path into a node in
  another graph is refused (`GraphQueryError('unsupported-query-kind')`), as on reads.

Under routing an owned node lives in its owner's graph: the owned-link check reads the linked
node's types in every graph and refuses one that lives elsewhere. For an update-where that links
an existing node into a `contains` property the owners' graph is the mutation's one graph; when
the shape's read set holds several, the owners may live in any of them and the update-where is
refused (`GraphQueryError('unsupported-query-kind')`, before anything is sent; name the graph with
`.into()` or link per owner with `.for(id)`). `.into(graph)` on a create, update or delete builder overrides the graph, only
to a graph in the shape's read set (else `GraphQueryError('graph-not-routed')`; a portable name, the
registry or a store-reserved name is `graph-name-read-only`). `.into()` is never carried in
DSL-JSON: a process that receives a mutation derives its graph from its own routing, and `toJSON`
of a builder with `.into()` throws rather than drop it.

**Live queries.** `QueryDependencies.graphs` (the `.from()` names, or the routed read sets) and
`MutationEffects.graph` (the `.into()` graph, the routed graph of a create, or the one graph of a change to existing subjects; unknown when the read set holds several, when a nested node is written into another graph, or for a delete by id whose links may be held in another graph) are set when the dataset `LinkedStorage`
routes the shape to has routes; the matcher skips a template that does not read the written graph.
A change and its remote echo fold when their graphs agree or one of them has none.

### Shape graphs

A package's shapes live in its shape graph, `{package IRI}/graph/shapes`
(`ShapesGraph.iriFor(pkg)`), recorded as a `ShapesGraph` (never a hierarchy source). Readers read
`graphs.allShapes` (every graph the registry lists as a `ShapesGraph`) plus the app's own shape
graph.

**Stored as declared.** A shape is written with its own property shapes only, plus
`core:isExtending` to the shape it extends; inherited property shapes are not copied. A reader that
needs a shape's full property set follows `core:isExtending` (the property readers do so through
the registry for a shape known only as data, and end its chain at the root `Shape`, whose `label`
and `type` every shape inherits). SHACL applies a super-shape to a sub-shape's instances through its
`sh:targetClass` and `rdfs:subClassOf`.
No `sh:node` to the super-shape is written: through the target class SHACL already applies it, so
it would be checked twice and each failure reported twice.
An override (a property shape a sub-shape redeclares) is written as declared too: its Turtle holds
only what its code states, and everything it inherits (cardinality, node kind, datatype, class,
value shape, `contains`, `group`, the value constraints) applies through the parent's property
shape. The registry keeps the inherited values, so `validate`, forms and the tighten-only checks see
them, and marks them on the property shape (`inheritedFields`); every writer
(`buildPropertyShapeData`, so `shapesToTurtle`, `packageShapesTurtle`, shape sync and its hash)
leaves the marked fields out. A reader puts them back: `registerRuntimeShape` and
`ShapeCatalog.from` give an override every field it omits from the parent's property shape, so data
→ register → validate checks what the decorated shape checks. `deactivated` is still written with
the override (without it the override's own constraints would apply where the parent's do not). A
wire (`toWire`) is the registry's view: it carries the inherited values with their marker.

**`shapes.ttl`** (`@_linked/core/shapes/shapesToTurtle`, server only):

- `shapesToTurtle(shapes, {prefixes?})`: the shapes (classes or node shape data) as declared, in a
  fixed form: the prefix block `core`, `rdf`, `rdfs`, `sh`, `xsd` plus the caller's (sorted; a fixed
  name cannot be rebound), then one block per IRI subject sorted by IRI, the subject on its own
  line, then one `predicate object` per line (`a` first, then by predicate IRI, then by the written
  object), `;` between, `.` at the end, a blank line between blocks. The triples are the ones core's
  create pipeline writes for a `NodeShape`. Blank nodes only for complex `sh:path` values (SHACL
  requires them; sequence and alternative lists are blank-celled), each the object of exactly one
  triple and written inline on its owner's line (`[ sh:inversePath ex:p ]`, `( ex:a ex:b )`);
  `sh:in`, `sh:languageIn`, `sh:and` and `sh:xone` lists have IRI cells (`{IRI}.in.0`, `{IRI}.and.0`).
  Same shapes and prefixes, same bytes.
- `packageShapes(pkg)`, `packageShapesTurtle(pkg)`: a package's registered shapes (for
  `@_linked/core`, its built-ins) and their Turtle. `linked build` writes it to
  `lib/esm/data/shapes.ttl`.
- `singleOwnerShapesTurtle(shapes)`: the single-owner shapes generated from `contains` properties
  (with the owners' `core:generatedShape` links), for the app's own shape graph
  `{DATA_ROOT}/graph/shapes`. Their `sh:qualifiedValueShape` is an inline blank node too.

**The sync** (`@_linked/core/shapes/syncShapeGraphs`): `syncShapeGraphs(ds?, {force, packages,
turtleFor, appShapes, orphanScope})` → `{written, skipped, pruned, cleaned, appGraph?,
defaultGraph?}`. Per package, the body is `turtleFor(pkg)` (a server passes the installed
`shapes.ttl`) or `packageShapesTurtle(pkg)`; the hash is `sha256Hex('linked-shape-graph/1\n' +
text)`, compared with the record's `core:contentHash`; equal → no write; else the graph is created
or replaced whole in one graph query (`sources` `data/shapes.ttl`). `appShapes: {graph, package?}`
writes the generated single-owner shapes of every registered shape to the app's graph the same way.
After the graphs, the package shapes an earlier sync wrote into the default graph (`NodeShape`s with
`core:shapeHash`) lose their own description there, once: their triples, the blank nodes under them
and their owned subtrees. The links other default-graph shapes hold to them (`core:isExtending`,
`sh:node`) stay. `orphanScope: 'all'` drops the
shape graphs of packages no longer registered (never an app's graph). A store without graph queries
gets the default-graph `syncShapes` instead (`defaultGraph` counts its writes).

**Patching a shape** (`NamedGraph.patchContent`): the unit is the shape's concise bounded
description: its statements and, through each blank object, the blank node's statements,
recursively. A store deletes each blank-node structure as a pattern through its IRI subject
(`DELETE { GRAPH <g> { <s> sh:path ?b0 . ?b0 sh:inversePath ex:p } } WHERE { … FILTER(isBlank(?b0)) }`)
and inserts the new statements; a delete body whose blank node is the object of two triples, or
hangs off no IRI subject, is refused.

## A package that mirrors a standard

A package that mirrors a published vocabulary (`@_linked/schema`, `dcat`, `org`, `rdfs`, …) holds
only that standard's terms, and declares the namespace(s) it mirrors:

```ts
export const {linkedShape, registerOntologies} = linkedPackage('@_linked/schema', {
  mirrors: 'http://schema.org/',
});
```

The shape check (`@_linked/core/shapes/checkShapeHierarchy`) then reports every IRI in a
mirrored namespace that a shape or an exported term uses and the package's data does not define
(`mirror-undefined-term`). Custom shapes and terms belong in their own package and namespace,
optionally `rdfs:subClassOf` the standard class.

## One index registers a package's ontologies

A terms module (`src/ontologies/<module ?? name>.ts`) holds only `{id}` literals and imports
nothing. `src/ontologies/index.ts` imports every terms module and registers them all with one
`registerOntologies` call; the package entry imports the index:

```ts
import * as myVocab from './my-vocab.js';
import {registerOntologies} from '../package.js';

registerOntologies(
  [{name: 'my-vocab', namespace: 'https://example.org/ont/my-vocab/', terms: myVocab, data: ['../data/my-vocab.ttl'], suggestedPrefix: 'myvocab'}],
  import.meta.url,
);
```

Registration needs a terms module's whole export namespace, and a module cannot import itself
once a bundler is involved (Rollup elides the self-reference and the app dies at boot with
`_this is not defined`), so it is never in the terms module. `linked generate-ontology` writes both
from `package.json` `linkedOntologies` and the data. A hand-written module (`"generated": false`)
may export more than terms; the index registers it the same way.

## Prefixes are the app's

No ontology registers a prefix. An app's map is the `prefixes` of its `linked.app.json`, loaded
with `Prefix.load(map)` at start; expansion of a prefixed name with a prefix not in the map
throws `UnknownPrefixError`, and a caller acting for another app passes that app's map
(`Prefix.toFull(value, map)`). See the README, §Prefixes: one map per app.

## Terms are module bindings; shapes name themselves

A terms module exports one binding per term (`export const Person = {id: '…/Person'}`), and
consumers import it as a namespace (`import * as schema from '@_linked/schema/ontologies/schema'`).
Term names and shape class names collide — a shape and the ontology term it targets
deliberately share a name — and two top-level bindings of one name in a bundle scope make the
bundler rename one of them. If the loser is the shape class, `constructor.name` is not the
intended name, so its IRI is one nothing asks for: core warns about a shape name ending in a
digit, and such a shape takes an explicit name (`@linkedShape({name: 'Person'})`).

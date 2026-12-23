import type {IDataset} from '../interfaces/IDataset.js';
import type {SelectQuery} from '../queries/SelectQuery.js';
import type {AskQuery} from '../queries/AskQuery.js';
import type {CountQuery} from '../queries/CountQuery.js';
import type {CreateQuery} from '../queries/CreateQuery.js';
import type {UpdateQuery} from '../queries/UpdateQuery.js';
import type {DeleteQuery, DeleteResponse} from '../queries/DeleteQuery.js';
import type {
  IRSelectQuery,
  IRCountQuery,
  IRAskQuery,
  IRCreateMutation,
  IRUpdateMutation,
  IRDeleteShapelessMutation,
  IRUpdateWhereMutation,
  IRUpsertMutation,
  SelectResult,
  CreateResult,
  UpdateResult,
  GraphQuery,
  GraphResult,
} from '../queries/IntermediateRepresentation.js';
import {
  assertGraphWritable,
  GraphQueryError,
  isGraphQueryKind,
  unsupportedGraphQuery,
} from '../queries/graphQuery.js';
import {sd} from '../ontologies/sd.js';
import {
  getGraphRecordClass,
  graphContentHash,
  graphRecordFieldValues,
  hasPatchBody,
} from '../queries/graphRecords.js';
import {
  graphCreateClaimRemoval,
  graphCreateOutcomeQuery,
  graphQueryBodies,
  graphQueryToSparql,
  graphRegisteredAsk,
} from './graphQueryToSparql.js';
import type {SparqlQueryResults} from './resultMapping.js';
import {
  triplesQueryOf,
  triplesTermsOf,
  triplesTermsQueryOf,
  type Triple,
  type TriplesQuery,
  type TriplesTermsQuery,
} from '../queries/triplesQuery.js';
import {readKindOf, type ReadQuery, type ReadResult} from '../queries/readQuery.js';
import {
  mapSparqlTriplesResult,
  mapSparqlTriplesTermsResult,
  triplesTermsToAlgebra,
  triplesToAlgebra,
} from './triplesToSparql.js';

/** The most terms one query of a terms read lists; a longer list is sent in parts this long. */
export const TRIPLES_TERMS_PER_QUERY = 400;
import {
  selectToSparql,
  askToSparql,
  countToSparql,
  createToSparql,
  updateToSparql,
  updateSubjectTypedAsk,
  upsertToSparql,
  updateWhereToSparql,
  deleteToSparql,
  deleteShapelessToSparql,
  deleteAllToSparql,
  deleteWhereToSparql,
  mintNestedIds,
} from './irToAlgebra.js';
import {
  mapSparqlSelectResult,
  mapSparqlAskResult,
  mapSparqlCountResult,
  mapSparqlCreateResult,
  mapSparqlUpdateResult,
  isSparqlSelectResults,
} from './resultMapping.js';
import {
  generateEntityUri,
  storeGraphName,
  type SparqlCompileOptions,
  type SparqlOptions,
} from './sparqlUtils.js';
import {graphRoutingFor, sortGraphSet, type ShapeGraphRouting} from '../utils/graphRouting.js';
import {askToAlgebra, countToAlgebra, selectToAlgebra} from './irToAlgebra.js';
import {askPlanToSparql, selectPlanToSparql} from './algebraToString.js';
import type {SparqlAskPlan, SparqlSelectPlan} from './SparqlAlgebra.js';
import {withShapeCatalog} from '../utils/ShapeClass.js';
import {inProduction} from '../utils/inProduction.js';
import {lower} from '../queries/lower.js';
import {attachCatalog, catalogOf} from '../utils/ShapeClass.js';
import {graphs} from '../ontologies/graphs.js';
import {coreOntology} from '../ontologies/linked-core.js';
import {throughHierarchy, withChainedClasses} from './storeForm.js';
import {cachedChainClasses, findChainClasses, invalidateChainClasses} from './hierarchyGraphs.js';
import {sharedState} from '../utils/sharedState.js';
import {reserveGraphPrefixes} from '../utils/graphTargets.js';
import type {DefaultGraphTermsReplace} from '../queries/defaultGraphTerms.js';
import {defaultGraphTermsToSparql} from './defaultGraphTerms.js';
import {ALL_QUERY_FEATURES, type QueryFeature} from '../queries/queryFeatures.js';
import {
  expandReadGraphs,
  invalidateGraphRegistry,
  noteGraphQuery,
  readGraphRegistry,
  type GraphRegistryRow,
} from '../utils/graphRegistryCache.js';
import {
  assertOwnedLinkTypes,
  collectOwnedLinks,
  ownedLinkGraphTypesFromResults,
  ownedLinkGraphTypesQuery,
  ownedLinkTypesFromResults,
  ownedLinkTypesQuery,
  type OwnedLink,
} from './ownedLinkCheck.js';

/**
 * Abstract base class for SPARQL-backed datasets.
 *
 * Handles the full pipeline: IR query → SPARQL string → execute → map results.
 * Subclasses only need to implement the two transport methods:
 * - `executeSparqlSelect` — send a SPARQL SELECT and return JSON results
 * - `executeSparqlUpdate` — send a SPARQL UPDATE (INSERT DATA / DELETE..INSERT / etc.)
 *
 * Example subclass (Fuseki):
 * ```ts
 * class FusekiDataset extends SparqlDataset {
 *   constructor(baseUrl: string, dataset: string) {
 *     super({ dataRoot: 'http://data.example.org' });
 *     this.queryEndpoint = `${baseUrl}/${dataset}/sparql`;
 *     this.updateEndpoint = `${baseUrl}/${dataset}/update`;
 *   }
 *   protected async executeSparqlSelect(sparql: string) {
 *     const res = await fetch(this.queryEndpoint, { ... });
 *     return res.json();
 *   }
 *   protected async executeSparqlUpdate(sparql: string) {
 *     await fetch(this.updateEndpoint, { ... });
 *   }
 * }
 * ```
 */
/**
 * The counter behind each store's default registry key, on `globalThis` like the registry cache
 * itself: two copies of core in one process must not both mint `sparql-dataset:0`.
 */
const registryKeys = sharedState('@_linked/core', 'SparqlDataset.registryKey', () => ({next: 0}));

/** A value unique to one `graph_create` request (see `GRAPH_CREATE_CLAIM`). */
function newCreateClaim(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** An empty SELECT answer, for a read whose graph set expanded to no graph. */
const NO_ROWS = {head: {vars: []}, results: {bindings: []}};

export abstract class SparqlDataset implements IDataset {
  protected options?: SparqlOptions;
  private readonly instanceRegistryKey = `sparql-dataset:${registryKeys.next++}`;

  constructor(options?: SparqlOptions) {
    this.options = options;
    if (options?.reservedGraphPrefixes?.length) reserveGraphPrefixes(options.reservedGraphPrefixes);
  }

  /** SPARQL expresses every query feature: grouping (GROUP BY/HAVING), MIN and MAX. */
  readonly supports: readonly QueryFeature[] = ALL_QUERY_FEATURES;

  /**
   * Replace terms in the default graph in one update (the ontology sync's `'default'` mode): see
   * `sparql/defaultGraphTerms.ts` for the SPARQL.
   */
  async replaceDefaultGraphTerms(request: DefaultGraphTermsReplace): Promise<void> {
    const sparql = defaultGraphTermsToSparql(request, undefined, this.options?.defaultGraphName);
    if (sparql) await this.sendHierarchyUpdate(sparql);
  }

  /**
   * The key this store's graph-registry cache is kept under (see `graphRegistryCache.ts`): one per
   * dataset per process. The default is unique to this instance; a store that knows its dataset's
   * identity (a Fuseki dataset URL, a dataset name a host pushes invalidations for) overrides it, so
   * every instance for that dataset shares one entry.
   */
  protected graphRegistryKey(): string {
    return this.instanceRegistryKey;
  }

  /**
   * Drop the cached graph registry of `dataset` (default: this store's, see `graphRegistryKey`):
   * the next read that expands `graphs.allOntologies` re-reads it. For a process told that another
   * one changed the dataset's graphs; this store's own graph queries update the cache themselves.
   */
  invalidateGraphRegistry(dataset?: string): void {
    invalidateGraphRegistry(dataset ?? this.graphRegistryKey());
  }

  /**
   * The data root this store mints ids under (`SparqlOptions.dataRoot`); graph routes stated as
   * `'own'` or `dataGraph()` resolve under it too. `undefined` → the process's `DATA_ROOT`.
   */
  dataRoot(): string | undefined {
    return this.options?.dataRoot || undefined;
  }

  /**
   * The graph routing this store compiles with: the routes registered for this instance (see
   * `utils/graphRouting.ts`), or `undefined` when it has none, in which case every read and write
   * is exactly what it was before graph routing. A store that takes its routes from elsewhere
   * overrides it.
   */
  protected graphRouting(): ShapeGraphRouting | undefined {
    return graphRoutingFor(this);
  }

  /**
   * What `build` writes, with the chains of subclasses across `SparqlOptions.hierarchyGraphs`: it is
   * built once to learn which classes it checks, and again with what was found of them. Without
   * those graphs it is built once and nothing is asked.
   */
  private async compiled<T>(options: SparqlCompileOptions | undefined, build: (options: SparqlCompileOptions | undefined) => T): Promise<T> {
    const names = options?.typeChecks === 'hierarchy' ? options.hierarchyGraphs : undefined;
    if (!names || names.length < 2) return build(options);
    const found = new Map<string, readonly string[]>();
    for (;;) {
      const missing = new Set<string>();
      const out = build({
        ...options,
        chainClasses: (classIri) => {
          const known = found.get(classIri);
          if (!known) missing.add(classIri);
          return known ?? [];
        },
      });
      if (missing.size === 0) return out;
      await Promise.all([...missing].map(async (c) => found.set(c, await this.chainClasses(c, names))));
    }
  }

  private chainClasses(classIri: string, names: readonly string[]): Promise<readonly string[]> {
    return cachedChainClasses(this.graphRegistryKey(), classIri, () =>
      findChainClasses(classIri, names, async (sparql) => {
        const json = await this.executeSparqlSelect(sparql);
        if (!isSparqlSelectResults(json)) throw new Error('Expected a SPARQL SELECT result set when reading the class hierarchy.');
        return json.results.bindings.flatMap((b) => (b.c ? [b.c.value] : []));
      }),
    );
  }

  /**
   * Forget what is known of this dataset's class hierarchy (`SparqlOptions.hierarchyGraphs`): the
   * next query asks again. For a store that writes besides the methods here; they call it themselves.
   */
  protected invalidateClassHierarchy(): void {
    invalidateChainClasses(this.graphRegistryKey());
  }

  /** Send an update that may change the class hierarchy. */
  private async sendHierarchyUpdate(sparql: string): Promise<void> {
    try {
      await this.executeSparqlUpdate(sparql);
    } finally {
      this.invalidateClassHierarchy();
    }
  }

  /** Send a create or update of instances: it changes the hierarchy only when it names `rdfs:subClassOf`. */
  private sendInstanceUpdate(sparql: string): Promise<void> {
    return sparql.includes('subClassOf') ? this.sendHierarchyUpdate(sparql) : this.executeSparqlUpdate(sparql);
  }

  /** The compile options of a read: routed unless the read names its graphs (`.from()`). */
  private readOptions(ir: {graphs?: string[]}): SparqlCompileOptions | undefined {
    if (ir.graphs) return this.options;
    const routing = this.graphRouting();
    return routing ? {...this.options, routing} : this.options;
  }

  /**
   * The compile options of a create, update or delete: routed when the store has routes, so a
   * nested node that is not owned is written into its own shape's graph, a linked node is read in
   * its own shape's graphs, and a delete by id removes the links to its subject in every graph
   * that may hold one (see `irToAlgebra.ts`).
   */
  private writeOptions(): SparqlCompileOptions | undefined {
    const routing = this.graphRouting();
    return routing ? {...this.options, routing} : this.options;
  }

  /**
   * Send a read whose set of named graphs goes to the transport as the protocol's
   * `named-graph-uri` parameters (`SparqlOptions.namedGraphUriParameter`). The default refuses:
   * a transport that dropped the list would let `GRAPH ?g` match in every named graph. A store
   * that sets the option overrides this and sends `namedGraphs` with the query.
   */
  protected executeSparqlSelectWithNamedGraphs(
    _sparql: string,
    _namedGraphs: string[],
  ): Promise<SparqlQueryResults> {
    return Promise.reject(
      new Error(
        'SparqlOptions.namedGraphUriParameter is set, but this store does not send ' +
          'named-graph-uri parameters: override executeSparqlSelectWithNamedGraphs in its ' +
          'transport, or leave the option off (FROM NAMED in the query text).',
      ),
    );
  }

  /**
   * Compile and send a read. With `namedGraphUriParameter`, a plan's `FROM NAMED` set leaves the
   * query text and goes to `executeSparqlSelectWithNamedGraphs`; otherwise the string compilers
   * run exactly as before.
   */
  private async sendRead(
    ir: IRSelectQuery | IRCountQuery | IRAskQuery,
    options: SparqlCompileOptions | undefined,
  ): Promise<SparqlQueryResults> {
    if (!this.options?.namedGraphUriParameter) {
      const sparql = await this.compiled(options, (o) =>
        ir.kind === 'count' ? countToSparql(ir, o) : ir.kind === 'ask' ? askToSparql(ir, o) : selectToSparql(ir, o),
      );
      return this.executeSparqlSelect(sparql);
    }
    const compile = (options: SparqlCompileOptions | undefined) => {
      const plan: SparqlSelectPlan | SparqlAskPlan =
        ir.kind === 'count'
          ? countToAlgebra(ir, options)
          : ir.kind === 'ask'
            ? askToAlgebra(ir, options)
            : selectToAlgebra(ir, options);
      const named = plan.dataset?.fromNamed;
      const {dataset: _dataset, ...withoutDataset} = plan;
      const text =
        withoutDataset.type === 'ask'
          ? askPlanToSparql(withoutDataset as SparqlAskPlan, options)
          : selectPlanToSparql(withoutDataset as SparqlSelectPlan, options);
      return {sparql: text, namedGraphs: named};
    };
    const catalog = catalogOf(ir);
    const {sparql, namedGraphs} = await this.compiled(options, (o) =>
      catalog === undefined ? compile(o) : withShapeCatalog(catalog, () => compile(o)),
    );
    return namedGraphs && namedGraphs.length > 0
      ? this.executeSparqlSelectWithNamedGraphs(sparql, namedGraphs)
      : this.executeSparqlSelect(sparql);
  }

  /** Read this dataset's graph registry: every record's graph and class, in one SELECT. */
  protected async loadGraphRegistry(): Promise<GraphRegistryRow[]> {
    const recorded = (type: string) => `GRAPH <${graphs.registry}> { ?g <${sd.name.id}> ?g ; a ?${type} }`;
    const json = await this.executeSparqlSelect(
      this.options?.typeChecks === 'hierarchy'
        ? `SELECT DISTINCT ?g ?c WHERE { ${throughHierarchy(recorded('stored'), 'stored', '?c', this.options)} }`
        : `SELECT ?g ?c WHERE { ${recorded('c')} }`,
    );
    if (!isSparqlSelectResults(json)) {
      throw new Error('Expected a SPARQL SELECT result set when reading the graph registry.');
    }
    const classes = new Map<string, Set<string>>();
    for (const binding of json.results.bindings) {
      const graph = binding.g?.value;
      const recordClass = binding.c?.value;
      if (graph && recordClass) classes.set(graph, (classes.get(graph) ?? new Set()).add(recordClass));
    }
    const kinds = [coreOntology.OntologyGraph.id, coreOntology.ShapesGraph.id];
    return this.compiled(this.options, (options) =>
      [...classes].flatMap(([graph, found]) => [...withChainedClasses(found, kinds, options)].map((recordClass) => ({graph, recordClass}))),
    );
  }

  /**
   * Expand a read's `.from()` set before compiling it: portable names through `mapGraphName`,
   * `graphs.allOntologies`/`graphs.allShapes` from the cached registry. Returns the IR to compile
   * (a copy carrying the expanded set), or `null` when the set expanded to no graph and the read
   * matches nothing.
   */
  protected async resolveReadGraphs<T extends IRSelectQuery | IRCountQuery | IRAskQuery>(
    ir: T,
  ): Promise<T | null> {
    if (!ir.graphs) return ir;
    const expanded = await expandReadGraphs(ir.graphs, {
      registry: () => readGraphRegistry(this.graphRegistryKey(), () => this.loadGraphRegistry()),
      mapGraphName: (iri) => storeGraphName(this.options, iri),
      unionGraph: this.options?.unionGraph,
    });
    if (!('graphs' in expanded)) {
      const {graphs: _named, ...rest} = ir;
      return attachCatalog(rest as T, catalogOf(ir));
    }
    if (expanded.graphs.length === 0) return null;
    return attachCatalog({...ir, graphs: expanded.graphs}, catalogOf(ir));
  }

  /**
   * Send a SPARQL SELECT/ASK/CONSTRUCT query and return the parsed
   * SPARQL JSON Results (application/sparql-results+json).
   *
   * The return type is the union of both response shapes a query endpoint can
   * produce: a SELECT result set (`results.bindings`) or an ASK answer
   * (`boolean`). A subclass may still declare the narrower `SparqlJsonResults` —
   * a return type is covariant, so existing implementations stay valid.
   */
  protected abstract executeSparqlSelect(
    sparql: string,
  ): Promise<SparqlQueryResults>;

  /**
   * Send a SPARQL UPDATE request (INSERT DATA, DELETE/INSERT, etc.).
   * No return value — the update is fire-and-forget at the SPARQL level.
   */
  protected abstract executeSparqlUpdate(sparql: string): Promise<void>;

  /**
   * Answer a read (`IDataset.readQuery`), by its kind: a select or a count ({@link selectRead}),
   * an ask ({@link askRead}), a triples read ({@link triplesRead}) or a terms read
   * ({@link termsRead}). Every kind is answered (`supports` lists them all). Errors reject.
   */
  async readQuery<Q extends ReadQuery>(query: Q): Promise<ReadResult<Q>> {
    switch (readKindOf(query)) {
      case 'select':
      case 'count':
        return (await this.selectRead(query as SelectQuery | CountQuery)) as ReadResult<Q>;
      case 'ask':
        return (await this.askRead(query as AskQuery)) as ReadResult<Q>;
      case 'triples':
        return (await this.triplesRead(query as TriplesQuery)) as ReadResult<Q>;
      case 'triples_terms':
        return (await this.termsRead(query as TriplesTermsQuery)) as ReadResult<Q>;
    }
  }

  /**
   * Answer a select query — **and a count, which is a select.**
   *
   * A count is not a distinct query form the way an ask is. An ask really is
   * `ASK WHERE { … }` and needs its own method; a count is
   * `SELECT (COUNT(DISTINCT ?a0) AS ?count) WHERE { … }` — the same query form, the
   * same transport (`executeSparqlSelect`), the same result-set response, differing
   * only in its projection. `countToAlgebra` says so itself: it builds its plan by
   * calling `selectToAlgebra` and swapping the projection, and yields
   * `{type: 'select'}`.
   *
   * So a count rides this channel rather than a method of its own. That is not
   * tidiness: it is what lets a count reach a store through every router that
   * already forwards a select — `LinkedStorage.readQuery`, a backend API store —
   * with no per-kind plumbing to add in each of them, and no optional `IDataset`
   * member that a third-party store silently lacks.
   *
   * The branch is on the LOWERED IR, as `updateQuery` and `deleteQuery` branch on
   * theirs: `lower()` is the one place that knows a count from a select, and a
   * rehydrated envelope (`fromJSON`) arrives here as a builder like any other.
   *
   * A count carries only a pattern, so there is nothing to normalise away on that
   * path: no projection, no ordering, and in particular no `LIMIT`/`OFFSET`, which
   * the builder dropped before the query ever reached the IR. Errors reject; a count
   * failure is never reported as `0`.
   */
  private async selectRead(
    query: SelectQuery | CountQuery,
  ): Promise<SelectResult | number> {
    // Cast once for the call rather than lowering in each branch: `lower` is
    // overloaded per query kind and cannot resolve a union, and lowering twice
    // would be the thing this method most needs not to do.
    const lowered = lower(query as SelectQuery) as IRSelectQuery | IRCountQuery;
    const ir = await this.resolveReadGraphs(lowered);
    if (!ir) {
      // The graph set expanded to no graph (no graph of that kind is registered).
      return lowered.kind === 'count' ? 0 : mapSparqlSelectResult(NO_ROWS, lowered);
    }
    // Routing applies to reads that name no graphs: `.from(graphs.default)` reads the default graph.
    const options = this.readOptions(lowered);
    if (ir.kind === 'count') {
      const json = await this.sendRead(ir, options);
      // `mapSparqlCountResult` is strict in the same way the guard below is: it
      // refuses an ASK response, an empty result set and a non-integer binding
      // rather than answering `0`.
      return mapSparqlCountResult(json, ir);
    }
    const json = await this.sendRead(ir, options);
    if (!isSparqlSelectResults(json)) {
      throw new Error(
        'Expected a SPARQL SELECT result set, got an ASK response. The endpoint ' +
        'did not answer the SELECT query that was sent.',
      );
    }
    return mapSparqlSelectResult(json, ir);
  }

  /**
   * Answer an ask query — emitted as `ASK WHERE { … }`.
   *
   * An {@link AskQuery} carries only a pattern, so there is nothing to normalise
   * away here. A query with no shape lowers to `ASK { <iri> ?p ?o }` — existence
   * of the node under any type or none. Errors reject; never reported as `false`.
   */
  private async askRead(query: AskQuery): Promise<boolean> {
    const lowered = lower(query);
    const ir = await this.resolveReadGraphs(lowered);
    if (!ir) return false;
    const json = await this.sendRead(ir, this.readOptions(lowered));
    return mapSparqlAskResult(json);
  }

  /**
   * Answer a triples read (`NamedGraph.readContent(g)`, `TriplesBuilder.forNode({id})`,
   * `toNode({id})`, `withPredicate({id})`) with one SELECT (see `triplesToSparql.ts`). Its graphs are
   * expanded like a `.from()` set (portable names, the registry kinds); a set that expands to no
   * graph answers `[]` without querying. A node read without graphs follows the store's routing
   * like a shapeless ask. Errors reject.
   */
  private async triplesRead(query: TriplesQuery): Promise<Triple[]> {
    const checked = triplesQueryOf(query);
    const read = await this.expandTriplesGraphs(checked);
    if (!read) return [];
    const options = this.readOptions(checked);
    const {plan, graph} = triplesToAlgebra(read, options);
    return mapSparqlTriplesResult(await this.sendTriplesPlan(plan, options), read, graph, options);
  }

  /**
   * Answer a terms read (`TriplesBuilder.toNode([…])` / `withPredicate([…])`, `.whichExist()`): the
   * terms of its list some triple of the read has, with one SELECT per
   * {@link TRIPLES_TERMS_PER_QUERY} terms (`VALUES ?t` under `FILTER EXISTS`, see
   * `triplesToSparql.ts`). Graphs are expanded as {@link triplesRead} expands them; an empty list
   * or a set that expands to no graph answers `[]` without querying. Errors reject.
   */
  private async termsRead(query: TriplesTermsQuery): Promise<string[]> {
    const checked = triplesTermsQueryOf(query);
    const terms = triplesTermsOf(checked);
    if (terms.length === 0) return [];
    const read = await this.expandTriplesGraphs(checked);
    if (!read) return [];
    const options = this.readOptions(checked);
    const listed = checked.objects !== undefined ? 'objects' : 'predicates';
    const found: string[] = [];
    for (let i = 0; i < terms.length; i += TRIPLES_TERMS_PER_QUERY) {
      const part = {...read, [listed]: terms.slice(i, i + TRIPLES_TERMS_PER_QUERY)};
      found.push(...mapSparqlTriplesTermsResult(await this.sendTriplesPlan(triplesTermsToAlgebra(part, options), options)));
    }
    return found;
  }

  /** A triples read with its graphs expanded like a `.from()` set; `null` when they expand to none. */
  private async expandTriplesGraphs<T extends TriplesQuery | TriplesTermsQuery>(checked: T): Promise<T | null> {
    if (!checked.graphs) return checked;
    const expanded = await expandReadGraphs(checked.graphs, {
      registry: () => readGraphRegistry(this.graphRegistryKey(), () => this.loadGraphRegistry()),
      mapGraphName: (iri) => storeGraphName(this.options, iri),
      unionGraph: this.options?.unionGraph,
    });
    const names = 'graphs' in expanded ? expanded.graphs : [graphs.default];
    if (names.length === 0) return null;
    return {...checked, graphs: names};
  }

  /** Send a triples plan, its `FROM NAMED` set as parameters when the store takes them that way. */
  private async sendTriplesPlan(plan: SparqlSelectPlan, options: SparqlCompileOptions | undefined): Promise<SparqlQueryResults> {
    const named = this.options?.namedGraphUriParameter ? plan.dataset?.fromNamed : undefined;
    if (named && named.length > 0) {
      const {dataset: _dataset, ...withoutDataset} = plan;
      return this.executeSparqlSelectWithNamedGraphs(selectPlanToSparql(withoutDataset, options), named);
    }
    return this.executeSparqlSelect(selectPlanToSparql(plan, options));
  }

  /**
   * The mutation IR to compile, with the graph it writes.
   *
   * - `.into(graph)`: that graph, when the routing allows it for the mutation's shape (the shape's
   *   routed read set, where the shape's reads find it).
   * - A create: the shape's routed graph.
   * - An update or delete (by id or in bulk): the graph the subject lives in. When the shape's read
   *   set is one graph that is it; when it holds several (a sub-shape's or an owner's graph), the
   *   IR gets `writeGraphs` and the update finds the subject's graph itself (`VALUES ?g` over the
   *   read set; a subject in none of them is left alone). An upsert of a subject found nowhere is
   *   created in the shape's routed graph (`graph`).
   *
   * The default graph leaves the IR as it was. Refused: `.into()` a portable graph name or the
   * registry, or a store-reserved name (`graph-name-read-only`), or a graph the routing does not
   * allow for the shape (`graph-not-routed`).
   */
  protected resolveWriteGraph<T extends {kind: string; shape: string; graph?: string}>(ir: T): T {
    const routing = this.graphRouting();
    const requested = ir.graph;
    const {graph: _requested, ...rest} = ir as T & {writeGraphs?: string[]};
    const withGraph = (target: string, writeGraphs?: string[]): T => {
      const out = {
        ...rest,
        ...(target === graphs.default ? {} : {graph: target}),
        ...(writeGraphs ? {writeGraphs} : {}),
      } as T;
      return attachCatalog(out, catalogOf(ir));
    };
    if (requested !== undefined) {
      if (requested !== graphs.default) {
        assertGraphWritable(requested);
        if (this.isReservedGraphName(requested)) {
          throw new GraphQueryError(
            'graph-name-read-only',
            `<${requested}> is a name this store reserves for its own graphs; it can be read, never written.`,
            requested,
          );
        }
      }
      const allowed = routing?.readGraphsForShape(ir.shape) ?? [graphs.default];
      if (!allowed.includes(requested)) {
        throw new GraphQueryError(
          'graph-not-routed',
          `.into(<${requested}>): the graph routing of this store does not allow that graph for ` +
            `<${ir.shape}>; it allows ${allowed.map((g) => `<${g}>`).join(', ')}.`,
          requested,
        );
      }
      return withGraph(requested);
    }
    if (!routing) return withGraph(graphs.default);
    const routed = routing.graphForShape(ir.shape);
    for (const graph of [routed, ...routing.readGraphsForShape(ir.shape)]) {
      if (graph !== graphs.default && this.isReservedGraphName(graph)) {
        throw new GraphQueryError(
          'graph-name-read-only',
          `<${graph}> is routed to, but it is a name this store reserves for its own graphs.`,
          graph,
        );
      }
    }
    if (ir.kind === 'create') return withGraph(routed);
    const readSet = routing.readGraphsForShape(ir.shape);
    if (readSet.length <= 1) return withGraph(readSet[0] ?? routed);
    // The subject may live in any graph of the read set; an upsert creates in the routed graph.
    return withGraph(ir.kind === 'upsert' ? routed : graphs.default, readSet);
  }

  async createQuery(query: CreateQuery): Promise<CreateResult> {
    const ir = this.resolveWriteGraph(lower(query));
    const uri = ir.data.id || generateEntityUri(ir.data.shape, this.options);
    ir.data.id = uri;
    mintNestedIds(ir, this.options);
    await this.checkOwnedLinks(ir);
    const sparql = await this.compiled(this.writeOptions(), (o) => createToSparql(ir, o));
    await this.sendInstanceUpdate(sparql);
    return mapSparqlCreateResult(uri, ir);
  }

  async updateQuery(query: UpdateQuery): Promise<UpdateResult> {
    const ir = this.resolveWriteGraph(lower(query));
    mintNestedIds(ir, this.options);
    await this.checkOwnedLinks(ir);
    if (ir.kind === 'update_where') {
      const sparql = await this.compiled(this.writeOptions(), (o) => updateWhereToSparql(ir, o));
      await this.sendInstanceUpdate(sparql);
      return {id: ''} as UpdateResult;
    }
    const sparql = await this.compiled(this.writeOptions(), (o) => (ir.kind === 'upsert' ? upsertToSparql(ir, o) : updateToSparql(ir, o)));
    await this.sendInstanceUpdate(sparql);
    if (ir.kind === 'update') await this.warnWhenUpdateMatchedNoNode(ir);
    return mapSparqlUpdateResult(ir);
  }

  /**
   * Outside production, say when an update by id matched no node. Its WHERE requires the
   * subject's type, so an absent id (or an untyped half-node) writes nothing, and the update
   * still resolves with the fields it was given: a SPARQL update returns no count. One `ASK`,
   * scoped as the update's WHERE (`updateSubjectTypedAsk`), tells. A diagnostic only: its own
   * failure is swallowed, and it never changes the result. Skipped for a shape without a
   * targetClass, whose update writes whatever node it names.
   */
  private async warnWhenUpdateMatchedNoNode(ir: IRUpdateMutation): Promise<void> {
    if (inProduction()) return;
    let typed: boolean;
    try {
      const ask = updateSubjectTypedAsk(ir, this.writeOptions());
      if (ask === null) return;
      typed = mapSparqlAskResult(await this.executeSparqlSelect(ask));
    } catch {
      return;
    }
    if (typed) return;
    const where = ir.writeGraphs?.length
      ? `in any of ${ir.writeGraphs.map((g) => `<${g}>`).join(', ')}`
      : ir.graph
        ? `in <${ir.graph}>`
        : 'in the default graph';
    console.warn(
      `[linked] update().for(<${ir.id}>) on <${ir.shape}> matched no node: <${ir.id}> has no ` +
        `rdf:type ${where}, so nothing was written (the call still resolves with the fields it ` +
        'was given). If the node may not exist yet, use upsert(values).for({id}), or create it ' +
        'first. (Said outside production only.)',
    );
  }

  /**
   * Refuse a mutation that links a node of the wrong class into a `contains` property
   * (see `ownedLinkCheck.ts`). An owner deletes what it contains, so a Person linked into
   * an ImageObject slot would be deleted with its owner. Runs before the update is sent, so
   * a refused mutation writes nothing. With no such link no query is sent; otherwise one
   * SELECT covers every linked id, read in the graph the mutation writes.
   */
  protected async checkOwnedLinks(
    ir: IRCreateMutation | IRUpdateMutation | IRUpsertMutation | IRUpdateWhereMutation,
  ): Promise<void> {
    const links = collectOwnedLinks(ir);
    if (links.length === 0) return;
    const ids = links.map((link) => link.id);
    const routing = this.graphRouting();
    if (!routing) {
      const json = await this.executeSparqlSelect(ownedLinkTypesQuery(ids, this.options));
      assertOwnedLinkTypes(links, await this.withClassesOf(links, ownedLinkTypesFromResults(json)));
      return;
    }
    if (ir.kind === 'update_where' && ir.writeGraphs && links.some((link) => !link.nestedIn)) {
      // The matched owners may live in any graph of the read set, and a linked node lives in one:
      // linking it to all of them would put an owned node in another graph than its owner.
      const link = links.find((l) => !l.nestedIn)!;
      throw new GraphQueryError(
        'unsupported-query-kind',
        `Cannot link <${link.id}> into the contains property "${link.label}" of every matched ` +
          `<${link.shape}>: the matched nodes may live in any of ${ir.writeGraphs.length} graphs ` +
          `(${ir.writeGraphs.map((g) => `<${g}>`).join(', ')}), and an owned node lives in its ` +
          `owner's graph. Name the graph with .into(), or link it per owner with .for(id).`,
      );
    }
    // Under graph routing an owned node lives in its owner's graph, so an owner's cascades (which
    // run in the graph the owner lives in) reach it. One SELECT reads the types of every linked id
    // and of the owner in every graph; a linked node typed only in another graph is refused.
    const owner = ir.kind === 'create' ? ir.data.id : ir.kind === 'update_where' ? undefined : ir.id;
    const json = await this.executeSparqlSelect(
      ownedLinkGraphTypesQuery(owner ? [...ids, owner] : ids, this.options),
    );
    const byGraph = new Map<string, Map<string, Set<string>>>();
    for (const [graph, types] of ownedLinkGraphTypesFromResults(json, this.options)) byGraph.set(graph, await this.withClassesOf(links, types));
    const ownerGraphs = new Set<string>();
    if (ir.kind === 'create') ownerGraphs.add(ir.graph ?? graphs.default);
    else if (!ir.writeGraphs) ownerGraphs.add(ir.graph ?? graphs.default);
    else if (owner) {
      for (const [graph, types] of byGraph) if (types.has(owner)) ownerGraphs.add(graph);
      if (ownerGraphs.size === 0 && ir.kind === 'upsert') ownerGraphs.add(ir.graph ?? graphs.default);
    }
    // A link declared by a nested node the mutation does not own is checked against that node's
    // graph: it is written into its own shape's routed graph.
    const groups = new Map<string, {graphs: Set<string>; links: typeof links}>();
    for (const link of links) {
      const linkGraphs = link.nestedIn ? new Set([routing.graphForShape(link.nestedIn)]) : ownerGraphs;
      const key = link.nestedIn ? `nested ${[...linkGraphs][0]}` : 'subject';
      let group = groups.get(key);
      if (!group) groups.set(key, (group = {graphs: linkGraphs, links: []}));
      group.links.push(link);
    }
    for (const group of groups.values()) assertOwnedLinksIn(group.links, group.graphs, byGraph);
  }


  /** The classes per node, with the ones the links accept that only a chain through several graphs reaches. */
  private withClassesOf(links: OwnedLink[], types: Map<string, Set<string>>): Promise<Map<string, Set<string>>> {
    const accepted = new Set(links.flatMap((link) => link.acceptedClasses));
    return this.compiled(this.options, (options) => new Map([...types].map(([id, found]) => [id, withChainedClasses(found, accepted, options)])));
  }

  async deleteQuery(query: DeleteQuery): Promise<DeleteResponse> {
    const lowered = lower(query);
    if (lowered.kind === 'delete_shapeless') return this.deleteShapeless(lowered);
    const ir = this.resolveWriteGraph(lowered);
    // Compiled with the routing (when there is one): a where clause reads a linked node in its own
    // shape's graphs, and a delete by id removes the links to its subject in every graph that may
    // hold one.
    const options = this.writeOptions();
    if (ir.kind === 'delete_all') {
      const sparql = await this.compiled(options, (o) => deleteAllToSparql(ir, o));
      await this.sendHierarchyUpdate(sparql);
      return {deleted: [], count: 0};
    }
    if (ir.kind === 'delete_where') {
      const sparql = await this.compiled(options, (o) => deleteWhereToSparql(ir, o));
      await this.sendHierarchyUpdate(sparql);
      return {deleted: [], count: 0};
    }
    const sparql = await this.compiled(options, (o) => deleteToSparql(ir, o));
    await this.sendHierarchyUpdate(sparql);
    return {
      deleted: ir.ids,
      count: ir.ids.length,
    };
  }

  /**
   * A shapeless delete (`Shape.delete(ids)`): every triple of each id, and every link to one, in
   * every data graph of the dataset (the default graph and each named graph but the registry and
   * the shapes and ontology graphs it records; see `deleteShapelessToSparql`). One SPARQL update. Answers every id as deleted, as a delete by id
   * does.
   */
  protected async deleteShapeless(ir: IRDeleteShapelessMutation): Promise<DeleteResponse> {
    const sparql = await this.compiled(this.writeOptions(), (o) => deleteShapelessToSparql(ir, o));
    await this.sendHierarchyUpdate(sparql);
    return {deleted: ir.ids, count: ir.ids.length};
  }

  /**
   * Run a graph query as **one SPARQL update** (body and registry record in one request, so one
   * transaction): `graph_create`, `graph_replace`, `graph_patch`, `graph_drop`.
   *
   * Refusals (`GraphQueryError`): a portable graph name or the registry itself
   * (`graph-name-read-only`); create of a registered graph, or of a graph that holds triples
   * without a record (`graph-exists`); replace or patch of a graph with no record
   * (`graph-not-registered`); any other kind (`unsupported-query-kind`).
   *
   * The conditions are part of the update (see `graphQueryToSparql`), so they hold in the
   * store's own transaction: of two concurrent creates exactly one writes, and a replace or patch
   * that loses a race with a drop writes nothing. A replace or patch asks first whether the
   * record exists, for its refusal. A create sends its update first and then reads, in one
   * SELECT, whether its own update wrote the record (the claim it marked the record with), which
   * it then removes: three requests for a create, the update alone being the write.
   *
   * Bodies are parsed and re-serialised as N-Triples (see `graphQueryToSparql.ts`). A body is
   * sent inside the update rather than by the Graph Store Protocol: a GSP `PUT` and the record's
   * update would be two transactions.
   */
  /**
   * Whether `iri` names a graph of the store itself, which a graph query never writes. Checked on
   * every graph query before any SPARQL is built. The default refuses Jena's `urn:x-arq:` names
   * (`urn:x-arq:DefaultGraph` is the real default graph; an insert into `urn:x-arq:UnionGraph`
   * creates a real graph) and what the store's options declare: `reservedGraphPrefixes`,
   * `defaultGraphName` and `derivedGraphs`.
   */
  protected isReservedGraphName(iri: string): boolean {
    const {reservedGraphPrefixes = [], defaultGraphName, derivedGraphs = []} = this.options ?? {};
    return (
      ['urn:x-arq:', ...reservedGraphPrefixes].some((prefix) => iri.startsWith(prefix)) ||
      iri === defaultGraphName ||
      derivedGraphs.includes(iri)
    );
  }

  async graphQuery(query: GraphQuery): Promise<GraphResult> {
    if (!isGraphQueryKind(query?.kind)) throw unsupportedGraphQuery(query ?? {});
    assertGraphWritable(query.graph);
    if (this.isReservedGraphName(query.graph)) {
      throw new GraphQueryError(
        'graph-name-read-only',
        `<${query.graph}> is a name this store reserves for its own graphs; it can be read, never written.`,
        query.graph,
      );
    }
    getGraphRecordClass(query.recordClass);
    if (query.kind === 'graph_replace' || query.kind === 'graph_patch') {
      // Replace and patch through a record class (OntologyGraph.update(…)) need a record of that
      // class; through NamedGraph any record will do. Asked first for the typed refusal; the
      // update carries the same condition, so one that loses a race with a drop writes nothing.
      const classCheck = query.recordClass !== sd.NamedGraph.id ? query.recordClass : undefined;
      const registered = mapSparqlAskResult(
        await this.executeSparqlSelect(await this.compiled(this.options, (o) => graphRegisteredAsk(query.graph, classCheck, o))),
      );
      if (!registered) {
        throw new GraphQueryError(
          'graph-not-registered',
          classCheck
            ? `<${query.graph}> has no record of class <${classCheck}> in the graph registry.`
            : `<${query.graph}> has no record in the graph registry; register it with create() first.`,
          query.graph,
        );
      }
    }
    const modified = new Date().toISOString();
    const claim = query.kind === 'graph_create' ? newCreateClaim() : undefined;
    const bodies = await graphQueryBodies(query);
    const sparql = await this.compiled(this.options, (o) => graphQueryToSparql(query, bodies, modified, claim, o));
    if (sparql) await this.sendHierarchyUpdate(sparql);
    if (claim) await this.confirmGraphCreate(query.graph, claim);
    noteGraphQuery(this.graphRegistryKey(), query);
    const contentHash = graphContentHash(query);
    // A record-only update (`update(graph).set({…})`) changes the record, which may change what
    // the store infers (`feedsHierarchy`): it is a change too. Only an update with no body and no
    // field writes nothing.
    const changed =
      query.kind !== 'graph_patch' || hasPatchBody(query) || graphRecordFieldValues(query).size > 0;
    return contentHash === undefined
      ? {graph: query.graph, changed}
      : {graph: query.graph, contentHash, modified, changed};
  }

  /**
   * After a `graph_create` update: refuse with `graph-exists` when the update wrote nothing (the
   * graph had a record, or held triples without one, when the update ran), else remove the claim
   * the update marked its record with.
   */
  private async confirmGraphCreate(graph: string, claim: string): Promise<void> {
    const json = await this.executeSparqlSelect(graphCreateOutcomeQuery(graph, claim));
    const row = isSparqlSelectResults(json) ? json.results.bindings[0] : undefined;
    // `true`, or `1` from a store that writes an xsd:boolean BIND in its numeric form.
    const flag = (name: string) => row?.[name]?.value === 'true' || row?.[name]?.value === '1';
    if (!row) {
      throw new Error('Expected a SPARQL SELECT result set when confirming a graph create.');
    }
    if (flag('claimed')) {
      // Best effort: the create has written. A claim left on the record is ignored by readers and
      // removed with the record.
      await this.executeSparqlUpdate(graphCreateClaimRemoval(graph, claim)).catch(() => undefined);
      return;
    }
    if (!flag('registered') && flag('populated')) {
      throw new GraphQueryError(
        'graph-exists',
        `<${graph}> holds triples but has no record in the graph registry; create() would ` +
          'replace them. Drop the graph first (NamedGraph.delete(graph)) if they may go.',
        graph,
      );
    }
    throw new GraphQueryError(
      'graph-exists',
      `<${graph}> is already registered; change it with update(), replaceContent() or patchContent().`,
      graph,
    );
  }

  /**
   * Execute a raw SPARQL query string directly against the dataset.
   * Defaults to SELECT; pass `'update'` for INSERT/DELETE operations.
   */
  async rawQuery(
    sparql: string,
    mode?: 'query' | 'update',
  ): Promise<SparqlQueryResults | void> {
    if (mode === 'update') {
      return this.sendHierarchyUpdate(sparql);
    }
    return this.executeSparqlSelect(sparql);
  }
}

// Backwards-compatibility re-export — remove once all consumers are updated.
export {SparqlDataset as SparqlStore};

/**
 * Under graph routing: refuse links to nodes typed only in another graph than `ownerGraphs` (an
 * owned node lives in its owner's graph, where the owner's deletes reach it), then check the
 * classes the owner's graphs hold. An empty `ownerGraphs` (an owner not found) reads every graph.
 */
function assertOwnedLinksIn(
  links: OwnedLink[],
  ownerGraphs: ReadonlySet<string>,
  byGraph: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
): void {
  const typesById = new Map<string, Set<string>>();
  const elsewhere = new Map<string, string>();
  for (const [graph, types] of byGraph) {
    for (const [id, classes] of types) {
      if (ownerGraphs.size === 0 || ownerGraphs.has(graph)) {
        let set = typesById.get(id);
        if (!set) typesById.set(id, (set = new Set()));
        for (const c of classes) set.add(c);
      } else if (!elsewhere.has(id)) {
        elsewhere.set(id, graph);
      }
    }
  }
  const misplaced = links.filter((link) => !typesById.has(link.id) && elsewhere.has(link.id));
  if (misplaced.length > 0) {
    throw new Error(
      misplaced
        .map(
          (link) =>
            `Cannot link <${link.id}> into the contains property "${link.label}" of <${link.shape}>: ` +
            `it lives in <${elsewhere.get(link.id)}>, not in the graph its owner lives in. An owned ` +
            'node lives in its owner\'s graph, where the owner\'s deletes reach it.',
        )
        .join('\n'),
    );
  }
  assertOwnedLinkTypes(links, typesById);
}

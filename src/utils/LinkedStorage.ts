import {CoreSet} from '../collections/CoreSet.js';
import type {IDataset} from '../interfaces/IDataset.js';
import type {SelectQuery} from '../queries/SelectQuery.js';
import type {AskQuery} from '../queries/AskQuery.js';
import type {CountQuery} from '../queries/CountQuery.js';
import type {CreateQuery} from '../queries/CreateQuery.js';
import type {UpdateQuery} from '../queries/UpdateQuery.js';
import type {DeleteQuery, DeleteResponse} from '../queries/DeleteQuery.js';
import type {GraphQuery, GraphResult} from '../queries/IntermediateRepresentation.js';
import {
  triplesTermsOf,
  triplesTermsQueryOf,
  type Triple,
  type TriplesQuery,
  type TriplesTermsQuery,
} from '../queries/triplesQuery.js';
import {
  assertQuerySupported,
  assertReadSupported,
  setQueryDispatch,
  resolveGraphQuery,
  resolveRead,
} from '../queries/queryDispatch.js';
import {answerForNobody, readKindOf, type ReadQuery, type ReadResult} from '../queries/readQuery.js';
import {ALL_QUERY_FEATURES, type QueryFeature} from '../queries/queryFeatures.js';
import {queryExtensionNames} from '../extensions/queryExtensions.js';
import {
  catalogOf,
  getActiveShapeCatalog,
  getNodeShape,
  getShapeClass,
  getSuperShapes,
  getShapesForTargetClass,
  outsideShapeCatalog,
  withShapeCatalog,
} from './ShapeClass.js';
import type {NodeShapeData} from '../shapes/SHACL.js';
import {setShapeGraphs, unsetShapeGraph} from './graphRouting.js';
import type {GraphRoute} from '../ontologies/graphs.js';
import {noticeFanOut} from './fanOutNotice.js';
import {Transaction, TransactionEndedError} from './Transaction.js';
import {markOutcome, statesOutcome} from './outcomeUnknown.js';

// plan-011 — count physical evaluations of THIS module on the one shared
// global object. With the single-loader fix there should be exactly one copy;
// the single-instance guard in backend.ts reports this count if storage config
// ever lands on a different copy. Deliberately avoids Date/Math.random
// (unavailable / non-deterministic per repo constraints).
const linkedStorageGlobal: any =
  typeof globalThis !== 'undefined' ? globalThis : ({} as any);
linkedStorageGlobal.__linkedStorageInstanceCount =
  (linkedStorageGlobal.__linkedStorageInstanceCount ?? 0) + 1;

/**
 * Primary routing layer: every query goes through an IDataset, whatever store backs it.
 *
 * Resolves an incoming Linked Query to the IDataset that should handle it,
 * based on the query's target shape. Composite IDatasets (gateways, routers,
 * forwarders, resolvers) plug in here just like storage IDatasets do.
 *
 * The "Dataset" naming aligns with the IDataset contract. Earlier "Store"
 * names were renamed in phase-1 — see docs/plans/002-phase-1-create-user-project-flow.md.
 */
/**
 * The routing table lives on the shared global, beside the shape registries.
 *
 * It has to, for the same reason they do: a module can evaluate more than once in a
 * process, and a class static then exists once per copy. Leaving these two here while
 * the registries were shared was worse than either extreme — a second copy answered
 * `isInitialised()` with false and `getDatasetForShapeClass()` with the default, while
 * reporting a fully populated shape registry.
 */
const routingState: {
  defaultDataset?: IDataset;
  shapeToDataset: Map<Function, IDataset>;
  listeners?: Set<() => void>;
} = (linkedStorageGlobal.__linkedStorageRouting ??= {
  defaultDataset: undefined,
  shapeToDataset: new Map(),
  listeners: new Set(),
});
// An older copy of this module may have created the record without listeners.
routingState.listeners ??= new Set();

/** Tell routing-change listeners that the set of datasets may have changed. */
function notifyRoutingChanged(): void {
  for (const listener of [...routingState.listeners!]) {
    try {
      listener();
    } catch (err) {
      console.error('[linked] routing-change listener failed', err);
    }
  }
}

/** A shape class's IRI, or undefined for anything that is not a registered shape. */
const shapeUriOf = (shapeClass?: Function | null): string | undefined => {
  const uri = (shapeClass as {shape?: {id?: unknown}} | null | undefined)?.shape?.id;
  return typeof uri === 'string' && uri ? uri : undefined;
};

export abstract class LinkedStorage {

  /** plan-011 — how many physical copies of this module have evaluated. */
  static getLoadedInstanceCount(): number {
    return linkedStorageGlobal.__linkedStorageInstanceCount ?? 0;
  }

  static isInitialised() {
    return !!routingState.defaultDataset;
  }

  /** The catch-all IDataset for shapes with no explicit mapping. */
  static getDefaultDataset() {
    return routingState.defaultDataset;
  }

  /** Set the default IDataset (catch-all for shapes with no explicit mapping). */
  static setDefaultDataset(dataset: IDataset) {
    routingState.defaultDataset = dataset;
    if (routingState.defaultDataset?.init) {
      routingState.defaultDataset.init();
    }
    setQueryDispatch({
      readQuery: (q) => this.readQuery(q),
      createQuery: (q) => this.createQuery(q),
      updateQuery: (q) => this.updateQuery(q),
      deleteQuery: (q) => this.deleteQuery(q),
      graphQuery: (q) => this.graphQuery(q),
      // Every feature, those of extensions imported later too: each query is checked against the
      // dataset it is routed to.
      get supports() {
        return [...ALL_QUERY_FEATURES, ...(queryExtensionNames() as QueryFeature[])];
      },
    });
    notifyRoutingChanged();
  }

  /**
   * Be told whenever the set of datasets changes (`setDefaultDataset`,
   * `setDatasetForShapes`, `unsetDatasetForShape`). The live-query store uses
   * this to pick up a dataset's change feed. Returns the unsubscribe function.
   */
  static onRoutingChanged(listener: () => void): () => void {
    routingState.listeners!.add(listener);
    return () => routingState.listeners!.delete(listener);
  }

  /**
   * Pin shape classes to a specific IDataset implementer, optionally in one of its named graphs.
   *
   * - `setDatasetForShapes(dataset, [ShapeA, ShapeB], {graph})`: the shapes route to `dataset`,
   *   and their instances live in `graph` there (see `graphRouting.ts`: a shape's graph covers its
   *   unrouted sub-shapes, and a read of a shape covers its sub-shapes' graphs). `graph` states
   *   intent: `'own'` (each shape in its own graph, `{DATA_ROOT}/graph/{package slug}/{shape
   *   name}`), `dataGraph('slug')` (`{DATA_ROOT}/graph/{slug}`), or an absolute graph IRI. Without
   *   `graph`, the default graph, as before routing existed.
   * - `setDatasetForShapes(dataset, ShapeA, ShapeB)` or an array without `graph`: the same pins,
   *   leaving any graph route the shapes already have in `dataset` as it is (a new pin is in the
   *   default graph). `{graph: graphs.default}` removes a route.
   */
  static setDatasetForShapes(
    dataset: IDataset,
    shapes: Function[],
    options?: {graph?: GraphRoute},
  ): void;
  static setDatasetForShapes(dataset: IDataset, ...shapeClasses: Function[]): void;
  static setDatasetForShapes(dataset: IDataset, ...args: unknown[]): void {
    const shapeClasses: Function[] = Array.isArray(args[0])
      ? (args[0] as Function[])
      : (args as Function[]);
    const graph = Array.isArray(args[0])
      ? (args[1] as {graph?: GraphRoute} | undefined)?.graph
      : undefined;
    if (graph !== undefined) {
      const shapeGraphs: Record<string, GraphRoute> = {};
      for (const shapeClass of shapeClasses) {
        const uri = shapeUriOf(shapeClass);
        if (!uri) {
          throw new Error(
            'LinkedStorage.setDatasetForShapes: a graph route needs registered shape classes ' +
              '(a class with a static shape IRI).',
          );
        }
        shapeGraphs[uri] = graph;
      }
      setShapeGraphs(dataset, shapeGraphs);
    }
    shapeClasses.forEach((shapeClass) => {
      // A shape's IRI is its identity, so two classes claiming the same IRI are the
      // same shape and must not route to different datasets. That situation is a
      // duplicate-registration bug elsewhere; say so here rather than resolving it by
      // Map insertion order, which is silent and arbitrary.
      const uri = shapeUriOf(shapeClass);
      if (uri) {
        for (const [pinned, existing] of routingState.shapeToDataset) {
          if (pinned !== shapeClass && shapeUriOf(pinned) === uri && existing !== dataset) {
            console.warn(
              `[linked] Two different classes are pinned to '${uri}' with different ` +
                `datasets. They are the same shape by identity, so one of these pins ` +
                `will be ignored. This usually means the shape class was registered twice.`,
            );
          }
        }
      }
      routingState.shapeToDataset.set(shapeClass, dataset);
    });
    notifyRoutingChanged();
  }

  /**
   * Remove the pin for a shape, by class or by IRI, and its graph routes.
   *
   * Removes **every** entry sharing that IRI, not just the one class object handed in.
   * Deleting by class identity alone is not enough: resolution falls back to matching
   * on IRI, so another class claiming the same shape would silently resurrect the pin
   * the caller believed they had removed.
   */
  static unsetDatasetForShape(shape: Function | string): void {
    const uri = typeof shape === 'string' ? shape : shapeUriOf(shape);
    if (uri) {
      // Its graph routes go with the pin, in every dataset this router knows.
      for (const dataset of this.getDatasets()) unsetShapeGraph(uri, dataset);
    }
    routingState.shapeToDataset.delete(shape as Function);
    if (uri) {
      for (const pinned of [...routingState.shapeToDataset.keys()]) {
        if (shapeUriOf(pinned) === uri) {
          routingState.shapeToDataset.delete(pinned);
        }
      }
    }
    notifyRoutingChanged();
  }

  /** Every IDataset known to the primary router (default + all pinned). */
  static getDatasets(): CoreSet<IDataset> {
    const datasets = new CoreSet<IDataset>();
    if (routingState.defaultDataset) {
      datasets.add(routingState.defaultDataset);
    }
    routingState.shapeToDataset.forEach((dataset) => datasets.add(dataset));
    return datasets;
  }

  /**
   * The live shape→IDataset map — not a copy.
   *
   * Mutating it works but is not the supported way to remove a pin: deleting a key
   * here removes one class object, and resolution falls back to matching on shape IRI,
   * so another class claiming the same shape resurrects the pin. Use
   * `unsetDatasetForShape`, which removes every entry for that identity.
   */
  static getShapeToDatasetMap(): Map<Function, IDataset> {
    return routingState.shapeToDataset;
  }

  /**
   * Resolve the IDataset for a given shape class. Walks the prototype chain; for a shape that is
   * data only (a catalog's), what it extends.
   */
  static getDatasetForShapeClass(shapeClass?: Function | null): IDataset | undefined {
    const uri = shapeUriOf(shapeClass);
    if (uri && !getShapeClass(uri)) {
      const pinned = this.findPinForShapeData(uri);
      if (pinned) return pinned;
    }
    let current: Function | null = shapeClass ?? null;
    while (typeof current === 'function') {
      const dataset = routingState.shapeToDataset.get(current);
      if (dataset) {
        return dataset;
      }
      const parent = Object.getPrototypeOf(current);
      if (parent === Function.prototype || parent === null) break;
      current = parent;
    }
    // Only once the identity walk has failed. `static shape` is inherited, so running
    // this at every level of the chain repeated the same scan for the same IRI.
    return this.findPinByShapeUri(uri) ?? routingState.defaultDataset;
  }

  /**
   * The same pins, matched on shape IRI rather than on class identity.
   *
   * A class object is only a usable key while exactly one copy of the module
   * that declares it has evaluated, and in a built app there is not: the
   * backend runs from `lib/`, while `linked.backend.storage` is loaded from the
   * app root and imports the app's shapes from `src/`. The pin lands on one
   * copy of a shape class and the query resolves the other. The two are `!==`,
   * the lookup misses, and the query silently falls through to the default
   * dataset — which is how a shape that IS pinned reaches the app-data router
   * and fails there. Dev loads both halves from `src`, so it only breaks in
   * production.
   *
   * A shape's IRI does not have that problem: it is the shape's identity, it is
   * what the query already carries on the wire, and every copy derives the same
   * one. So it is the key that survives duplication.
   *
   * Deliberately a scan of the one map rather than a second map kept alongside it:
   * one source of truth, over a map holding a few dozen entries, on a path only
   * reached after an identity lookup has already failed.
   */
  private static findPinByShapeUri(uri?: string): IDataset | undefined {
    if (!uri) return undefined;
    for (const [pinned, dataset] of routingState.shapeToDataset) {
      if (shapeUriOf(pinned) === uri) {
        return dataset;
      }
    }
    return undefined;
  }

  /**
   * The pin of a shape without a class: its own IRI's, else that of the nearest shape it extends.
   * A shape in a catalog is the registered shape of the same IRI, in another version.
   */
  private static findPinForShapeData(uri: string): IDataset | undefined {
    const shape = getNodeShape(uri);
    const supers = shape ? getSuperShapes(shape) : [];
    // A parent the catalog does not hold ends the walk, but its IRI is known.
    const beyond = (supers[supers.length - 1] ?? shape)?.extends?.id;
    for (const id of [uri, ...supers.map((s) => s.id), beyond]) {
      const pinned = this.findPinByShapeUri(id);
      if (pinned) return pinned;
    }
    return undefined;
  }

  /**
   * The dataset a query routes to, resolved in the catalog the query captured. Only the
   * routing runs in that catalog: the caller then calls the dataset in the scope it was
   * called in, so a router's own queries (e.g. a host's branch-fork lookups) never run inside
   * a project's catalog. The dataset re-enters from the query or its IR where it lowers.
   */
  static getDatasetForQuery(query: {shape?: unknown}): IDataset | undefined {
    const catalog = catalogOf(query);
    if (catalog !== getActiveShapeCatalog()) {
      return withShapeCatalog(catalog, () => this.getDatasetForQuery(query));
    }
    return this.getDatasetForShape(
      query.shape as string | Function | NodeShapeData | null | undefined,
    );
  }

  /**
   * The dataset the queries of a shape go to: by class, IRI or metadata, in the active catalog.
   * Without a shape, the default dataset. A data server asks this for its access check.
   */
  static getDatasetForShape(
    shape?: string | Function | NodeShapeData | null,
  ): IDataset | undefined {
    if (!shape) {
      return routingState.defaultDataset;
    }
    if (typeof shape === 'function') {
      return this.getDatasetForShapeClass(shape);
    }
    // NodeShapeData (the closed query's `shape` accessor) — resolve via its IRI.
    const id = typeof shape === 'string' ? shape : shape.id;
    const shapeClass = getShapeClass(id);
    return shapeClass || !id
      ? this.getDatasetForShapeClass(shapeClass)
      : this.findPinForShapeData(id) ?? routingState.defaultDataset;
  }

  /**
   * Open a store transaction (see `Transaction`). Nothing is sent yet: the transaction binds to a
   * store when shape routing first sends one of its queries (`exec(tx)`) there, and opens a
   * transaction in it. End it with `tx.commit()` or `tx.rollback()`; a failed query rolls it back.
   *
   * ```ts
   * const tx = LinkedStorage.begin();
   * await AppConfig.delete(oldId).exec(tx);
   * await AppConfig.create(cfg).exec(tx);
   * await tx.commit();
   * ```
   *
   * A store without transaction support runs the queries directly, with a warning (once per
   * store) that they are not atomic.
   */
  static begin(): Transaction {
    return new Transaction({
      datasetFor: (query) => this.datasetInTransaction(query),
      readQuery: (query) => this.readQuery(query),
      createQuery: (query) => this.createQuery(query),
      updateQuery: (query) => this.updateQuery(query),
      deleteQuery: (query) => this.deleteQuery(query),
    });
  }

  /**
   * Run `fn` in a store transaction: commit when it returns, roll back when it throws (the error
   * is passed on). `fn` may end the transaction itself; then nothing more is done. Resolves what
   * `fn` resolves; rejects with `TransactionEndedError` when a query or a commit of it failed and
   * `fn` returned anyway. `isOutcomeUnknown(err)` tells that the writes may have been applied: no
   * clear answer came to the commit, to a write in a store without transactions, or to a write
   * that `fn` sent outside `tx`. After any other error all was rolled back and it is false. (A write
   * by a method of the store itself, not by `exec`, is not seen.)
   *
   * ```ts
   * await LinkedStorage.transaction(async (tx) => {
   *   await AppConfig.delete(oldId).exec(tx);
   *   await AppConfig.create(cfg).exec(tx);
   * });
   * ```
   */
  static async transaction<T>(fn: (tx: Transaction) => Promise<T> | T): Promise<T> {
    const tx = this.begin();
    let result: T;
    try {
      result = await fn(tx);
    } catch (err) {
      try {
        await tx.rollback();
      } catch {
        // Committed inside fn, then threw: nothing to roll back; fn's error is the one to see.
      }
      if (tx.outcomeUnknown) markOutcome(err, true);
      // Nothing was kept, whatever fn threw, unless it is the error of a write outside `tx`.
      else if (tx.state === 'rolledBack' && !statesOutcome(err)) markOutcome(err, false);
      throw err;
    }
    if (tx.state === 'open') await tx.commit();
    // A query of it failed and fn went on (it caught the error, or did not await the query):
    // nothing was committed, so this does not resolve as if it had been.
    else if (tx.failedWith !== undefined) {
      const ended = new TransactionEndedError(
        `The transaction ${tx.howItEnded()}, and fn returned as if it had succeeded` +
          `${tx.state === 'rolledBack' ? ': nothing it wrote was committed' : ''}.`,
      );
      Object.defineProperty(ended, 'cause', {value: tx.failedWith, writable: true, configurable: true});
      // Nothing stays of a query that was lost inside the transaction.
      if (tx.outcomeUnknown) markOutcome(ended, true);
      else if (tx.state === 'rolledBack') markOutcome(ended, false);
      throw ended;
    }
    return result;
  }

  /**
   * The dataset a query of a transaction goes to: the one its shape routes to. A shapeless ask or
   * delete has no shape to route on, so in a transaction it needs LinkedStorage to know exactly
   * one dataset.
   */
  private static datasetInTransaction(query: {shape?: unknown}): IDataset {
    if (!query?.shape) {
      const datasets = [...this.getDatasets()];
      if (datasets.length === 1) return datasets[0];
      throw new Error(
        datasets.length === 0
          ? 'No query dataset configured. Call LinkedStorage.setDefaultDataset().'
          : `A query without a shape has no store to run in, in a transaction: LinkedStorage knows ` +
              `${datasets.length} datasets. Ask through a shape, or send it with exec(dataset).`,
      );
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset) {
      throw new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().');
    }
    return dataset;
  }

  /**
   * Route a read (see `IDataset.readQuery`) by its kind:
   *
   * - a **select** or a **count** (a select with an aggregate projection) by its shape, to one
   *   dataset;
   * - an **ask** by its shape, or, shapeless, to every dataset this router knows
   *   ({@link askAnyDataset});
   * - a **triples read** by its record class (a graph read), or to every dataset
   *   ({@link readTriples});
   * - a **terms read** to every dataset ({@link readTerms}).
   *
   * Each dataset is sent the read through `resolveRead`, which holds it to the read's contract
   * (features, the ask fallback, the answer checks); none of it is re-implemented here. The
   * dataset is called outside any shape catalog: a router's own queries never run in the query's
   * catalog (routing resolves in the catalog the query captured).
   */
  static readQuery<Q extends ReadQuery>(query: Q): Promise<ReadResult<Q>> {
    let kind: ReturnType<typeof readKindOf>;
    try {
      kind = readKindOf(query);
    } catch (err) {
      return Promise.reject(err);
    }
    const nobody = answerForNobody(query);
    if (nobody) return Promise.resolve(nobody.answer as ReadResult<Q>);
    switch (kind) {
      case 'select':
      case 'count':
        return this.readByShape(query as SelectQuery | CountQuery) as Promise<ReadResult<Q>>;
      case 'ask':
        return this.ask(query as AskQuery) as Promise<ReadResult<Q>>;
      case 'triples':
        return this.readTriples(query as TriplesQuery) as Promise<ReadResult<Q>>;
      case 'triples_terms':
        return this.readTerms(query as TriplesTermsQuery) as Promise<ReadResult<Q>>;
    }
  }

  /**
   * Route a select — **and a count**, which is a select: routed by the same shape to the same
   * dataset. The count contract (a real, non-negative integer, a failure never flattened into
   * `0`) belongs to `resolveRead`.
   */
  private static readByShape(query: SelectQuery | CountQuery): Promise<unknown> {
    if (!query?.shape) {
      return Promise.reject(
        new Error(
          'Invalid select query passed to LinkedStorage.readQuery(): missing shape.',
        ),
      );
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset?.readQuery) {
      return Promise.reject(
        new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().'),
      );
    }
    try {
      assertQuerySupported(dataset, query);
    } catch (err) {
      return Promise.reject(err);
    }
    return this.outsideCatalog(() => resolveRead(dataset, query));
  }

  /** Run `send` outside any shape catalog (see {@link readQuery}). */
  private static outsideCatalog<T>(send: () => Promise<T>): Promise<T> {
    return getActiveShapeCatalog() === undefined ? send() : outsideShapeCatalog(send);
  }

  /**
   * Route an ask query.
   *
   * A **shaped** ask routes like every other query — by its shape, to one dataset.
   *
   * A **shapeless** ask ("does a node with this IRI exist at all") has no shape,
   * and therefore no routing key. Asking only the default dataset would answer
   * `false` for a node that exists in a pinned one — a wrong answer, quietly. So a
   * router must ask every dataset it knows and OR the results. That is cheap
   * precisely because the answers are booleans: the fan-out short-circuits on the
   * first `true`, where the same sweep for rows could not.
   *
   * Any other router implementing `IDataset` inherits this obligation: a shapeless
   * ask means "anywhere I can reach", not "in my default store".
   *
   * The contract itself — a real boolean, errors never flattened to `false`, and
   * the answer for a dataset without `'ask'` (a select `LIMIT 1`) — belongs to
   * `resolveRead`, which the builder also goes through.
   */
  private static async ask(query: AskQuery): Promise<boolean> {
    if (!query?.shape) {
      return this.askAnyDataset(query);
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset) {
      throw new Error(
        'No query dataset configured. Call LinkedStorage.setDefaultDataset().',
      );
    }
    return this.outsideCatalog(() => resolveRead(dataset, query));
  }

  /**
   * Fan a shapeless ask out across every known dataset, resolving `true` as soon
   * as one answers `true`.
   *
   * Sequential rather than parallel: the common case is a single dataset, and an
   * early `true` should not have already cost a query against every other store.
   * A failure from any dataset propagates — an unreachable store makes the answer
   * unknown, and "unknown" is not `false`.
   *
   * With more than one dataset it logs a notice once per call site (`noticeFanOut`): the
   * caller can name the dataset it means. Logged before the first `await`, while the
   * caller's frames are still on the stack.
   */
  private static async askAnyDataset(query: AskQuery): Promise<boolean> {
    const datasets = this.getDatasets();
    if (datasets.size === 0) {
      throw new Error(
        'No query dataset configured. Call LinkedStorage.setDefaultDataset().',
      );
    }
    if (datasets.size > 1) noticeFanOut('ask', datasets.size);
    for (const dataset of datasets) {
      if (await this.outsideCatalog(() => resolveRead(dataset, query))) return true;
    }
    return false;
  }

  static updateQuery<ResponseType>(query: UpdateQuery): Promise<ResponseType> {
    if (!query?.shape) {
      return Promise.reject(
        new Error(
          'Invalid update query passed to LinkedStorage.updateQuery(): missing shape.',
        ),
      );
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset?.updateQuery) {
      return Promise.reject(
        new Error('No update handler configured on the query dataset.'),
      );
    }
    try {
      assertQuerySupported(dataset, query);
    } catch (err) {
      return Promise.reject(err);
    }
    return (getActiveShapeCatalog() === undefined
      ? dataset.updateQuery(query)
      : outsideShapeCatalog(() => dataset.updateQuery(query))) as Promise<ResponseType>;
  }

  static createQuery<ResponseType>(query: CreateQuery): Promise<ResponseType> {
    if (!query?.shape) {
      return Promise.reject(
        new Error(
          'Invalid create query passed to LinkedStorage.createQuery(): missing shape.',
        ),
      );
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset?.createQuery) {
      return Promise.reject(
        new Error('No create handler configured on the query dataset.'),
      );
    }
    try {
      assertQuerySupported(dataset, query);
    } catch (err) {
      return Promise.reject(err);
    }
    return (getActiveShapeCatalog() === undefined
      ? dataset.createQuery(query)
      : outsideShapeCatalog(() => dataset.createQuery(query))) as Promise<ResponseType>;
  }

  static deleteQuery(query: DeleteQuery): Promise<DeleteResponse> {
    if (query && (query as {isShapeless?: unknown}).isShapeless === true) {
      return this.deleteInTheOnlyDataset(query);
    }
    if (!query?.shape) {
      return Promise.reject(
        new Error(
          'Invalid delete query passed to LinkedStorage.deleteQuery(): missing shape.',
        ),
      );
    }
    const dataset = this.getDatasetForQuery(query);
    if (!dataset?.deleteQuery) {
      return Promise.reject(
        new Error('No delete handler configured on the query dataset.'),
      );
    }
    try {
      assertQuerySupported(dataset, query);
    } catch (err) {
      return Promise.reject(err);
    }
    return getActiveShapeCatalog() === undefined
      ? dataset.deleteQuery(query)
      : outsideShapeCatalog(() => dataset.deleteQuery(query));
  }

  /**
   * A shapeless delete (`Shape.delete(ids)`) has no shape to route on, and it deletes in every
   * graph of a dataset, so it is never fanned out: it goes to the one dataset LinkedStorage knows.
   * With several, it is refused before anything is sent; name the dataset
   * (`Shape.delete(ids).exec(dataset)`). The dataset must declare `'shapelessDelete'` in
   * `supports`.
   */
  private static async deleteInTheOnlyDataset(query: DeleteQuery): Promise<DeleteResponse> {
    const datasets = [...this.getDatasets()];
    if (datasets.length === 0) {
      throw new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().');
    }
    if (datasets.length > 1) {
      throw new Error(
        `A shapeless delete (Shape.delete(ids)) deletes in every graph of one dataset; LinkedStorage knows ${datasets.length}, ` +
          'so it sends it to none. Name the dataset: Shape.delete(ids).exec(dataset).',
      );
    }
    const [dataset] = datasets;
    if (!dataset.deleteQuery) throw new Error('No delete handler configured on the query dataset.');
    assertQuerySupported(dataset, query);
    const run = () => dataset.deleteQuery!(query);
    return getActiveShapeCatalog() === undefined ? run() : outsideShapeCatalog(run);
  }

  /**
   * Route a graph query by its record shape: the shape whose target class is
   * `query.recordClass` (`OntologyGraph` for `core:OntologyGraph`), resolved like any query's
   * shape, so a pin of `NamedGraph` covers every graph-record class. Without a pin, the
   * default dataset. A dataset without a `graphQuery` method answers
   * `GraphQueryError('unsupported-query-kind')` (see `resolveGraphQuery`).
   */
  static graphQuery(query: GraphQuery): Promise<GraphResult> {
    const dataset = this.getDatasetForRecordClass(query?.recordClass);
    if (!dataset) {
      return Promise.reject(
        new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().'),
      );
    }
    return getActiveShapeCatalog() === undefined
      ? resolveGraphQuery(dataset, query)
      : outsideShapeCatalog(() => resolveGraphQuery(dataset, query));
  }

  /**
   * Route a triples read.
   *
   * A graph read built on a graph-record class (`DraftGraph.readContent(g)`, which carries the
   * class as `recordClass`) goes where that class's graph queries go, so it reads where they
   * write. A subject read has no shape and so no routing key: like a shapeless ask it means
   * "anywhere I can reach", so it is sent to every dataset this router knows, in order, and the
   * answers are joined (up to the read's `limit`). A dataset that cannot answer it fails the read,
   * checked for every dataset before the first is asked: a missing part is not an empty one. With
   * more than one dataset and no `.from()` graphs, that fan-out logs a notice once per call site
   * (`noticeFanOut`), naming `.exec(dataset)` and `.from(graph)`; a read with graphs still reads
   * every dataset, in those graphs only.
   */
  private static async readTriples(query: TriplesQuery): Promise<Triple[]> {
    const run = (dataset: IDataset) => this.outsideCatalog(() => resolveRead(dataset, query));
    if (query.recordClass) {
      const dataset = this.getDatasetForRecordClass(query.recordClass);
      if (!dataset) {
        throw new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().');
      }
      return run(dataset);
    }
    const datasets = this.getDatasets();
    if (datasets.size === 0) {
      throw new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().');
    }
    // Every dataset the read goes to is checked before the first is asked, so a dataset that
    // cannot answer fails the read wherever it is in the order (the limit may be reached first).
    for (const dataset of datasets) assertReadSupported(dataset, query);
    // Before the first `await`, while the caller's frames are still on the stack.
    if (datasets.size > 1 && !query.graphs?.length) noticeFanOut('triples', datasets.size);
    const triples: Triple[] = [];
    for (const dataset of datasets) {
      triples.push(...(await run(dataset)));
      if (query.limit !== undefined && triples.length >= query.limit) {
        return triples.slice(0, query.limit);
      }
    }
    return triples;
  }

  /**
   * Route a terms read (`TriplesBuilder.whichExist()`). It has no shape and no record class, so,
   * like a node read, it is sent to every dataset this router knows and the answers are joined
   * (each term once, in the list's order); every dataset is checked before the first is asked,
   * and a fan-out without `.from()` graphs logs the same notice as a node read's.
   */
  private static async readTerms(input: TriplesTermsQuery): Promise<string[]> {
    const query = triplesTermsQueryOf(input);
    const datasets = this.getDatasets();
    if (datasets.size === 0) {
      throw new Error('No query dataset configured. Call LinkedStorage.setDefaultDataset().');
    }
    for (const dataset of datasets) assertReadSupported(dataset, query);
    if (datasets.size > 1 && !query.graphs?.length) noticeFanOut('triples', datasets.size);
    const found = new Set<string>();
    const terms = triplesTermsOf(query);
    for (const dataset of datasets) {
      for (const term of await this.outsideCatalog(() => resolveRead(dataset, query))) found.add(term);
      if (found.size === terms.length) break;
    }
    return terms.filter((term) => found.has(term));
  }

  /** The dataset that holds the graph records of a class (`NamedGraph` and its kin), by the IRI of that class. */
  static getDatasetForRecordClass(recordClass: string | undefined): IDataset | undefined {
    const recordShape = recordClass
      ? getShapesForTargetClass(recordClass)[0]
      : undefined;
    const shapeClass = recordShape ? getShapeClass(recordShape.id) : undefined;
    return shapeClass ? this.getDatasetForShapeClass(shapeClass) : routingState.defaultDataset;
  }
}

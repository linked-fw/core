import {Shape, type ShapeConstructor} from '../shapes/Shape.js';
import {resolveNodeId} from '../utils/NodeReference.js';
import {captureCatalog, getActiveShapeCatalog, withShapeCatalog} from '../utils/ShapeClass.js';
import type {ShapeCatalog} from '../utils/ShapeCatalog.js';
import {resolveShape} from './resolveShape.js';
import type {DeleteResponse} from './DeleteQuery.js';
import type {NodeId} from './MutationQuery.js';
import {MutationThenable} from './MutationThenable.js';
import {assertQuerySupported, resolveMutationDispatch} from './queryDispatch.js';
import type {QueryFeature} from './queryFeatures.js';
import type {NodeReferenceValue} from './QueryFactory.js';
import type {IDataset} from '../interfaces/IDataset.js';
import {WIRE_VERSION, assertWireVersion} from './wireVersion.js';
import {refuseTxIdIn} from './transactionQuery.js';
import type {NodeShapeData} from '../shapes/SHACL.js';
import {type WhereClause, type WherePath, processWhereClauses} from './SelectQuery.js';
import {assertMutationOp, assertMutationTarget, type DeleteMutationJSON, type InboundMutationOptions, readKeepIncoming} from './MutationSerialization.js';
import {serializeWherePath, deserializeWherePath} from './QueryBuilderSerialization.js';
import type {DeleteLowerSpec} from './mutationLowerSpec.js';
import {PendingQueryContext, asContextRef} from './QueryContext.js';
import {encodeContextRef, isContextRefJSON, targetRef} from './ContextRef.js';
import {brandLinkedClass, isLinkedInstance} from '../utils/linkedError.js';
import {refuseSerializedInto} from './intoGraph.js';
import {assertNoArgument, DELETE_SOME, targetWithFilterError} from './targetWithFilter.js';
import {extensionFeaturesOf, extensionRequires, parseRequires} from './queryFeatures.js';
import {queryExtensionNames} from '../extensions/queryExtensions.js';

type DeleteMode = 'ids' | 'all' | 'where' | 'shapeless';

/** A node to delete: a concrete id, a `{id}` ref, or a live query-context reference. */
export type DeleteId = NodeId | PendingQueryContext;

/** A prefixed-name id is expanded against the app's prefix map (an unknown prefix throws). */
const expandId = (id: DeleteId): DeleteId => (typeof id === 'string' ? resolveNodeId(id) : targetRef(id));

/**
 * Internal state bag for DeleteBuilder.
 */
interface DeleteBuilderInit<S extends Shape> {
  /** Absent for a shapeless delete (`mode: 'shapeless'`). */
  shape?: ShapeConstructor<S>;
  /** The catalog the builder resolves in; absent = captured from the active one. */
  catalog?: ShapeCatalog;
  ids?: DeleteId[];
  mode?: DeleteMode;
  /** Every `.where()` called, in order; all must hold (with `where`). */
  whereFns?: readonly WhereClause<S>[];
  /** A pre-resolved where path (used by fromJSON; no live callback). */
  where?: WherePath;
  /** The graph `.into()` names; never serialized (`toJSON` refuses a builder that has one). */
  into?: string;
  /** Keep the incoming links of the deleted ids (internal; carried as `keepIncoming` in DSL-JSON). */
  keepIncoming?: boolean;
}

/**
 * An immutable, fluent builder for delete mutations.
 *
 * Implements PromiseLike so mutations execute on `await`:
 * ```ts
 * const result = await DeleteBuilder.from(Person, {id: '...'});
 * await DeleteBuilder.from(Person).all();  // returns void
 * ```
 *
 * R is the resolved type: DeleteResponse for ID-based, void for bulk operations.
 */
export class DeleteBuilder<S extends Shape = Shape, R = DeleteResponse>
  extends MutationThenable<R>
{
  protected readonly _tag = 'DeleteBuilder';
  private readonly _shape: ShapeConstructor<S> | undefined;
  private readonly _ids?: DeleteId[];
  private readonly _mode?: DeleteMode;
  private readonly _whereFns?: readonly WhereClause<S>[];
  private readonly _where?: WherePath;
  private readonly _into?: string;
  private readonly _keepIncoming?: boolean;

  private readonly _catalog: ShapeCatalog | undefined;

  private constructor(init: DeleteBuilderInit<S>) {
    super();
    this._shape = init.shape;
    this._catalog = 'catalog' in init ? init.catalog : captureCatalog(init.shape ?? null);
    this._ids = init.ids;
    this._mode = init.mode;
    this._whereFns = init.whereFns;
    this._where = init.where;
    this._into = init.into;
    this._keepIncoming = init.keepIncoming;
  }

  private clone(overrides: Partial<DeleteBuilderInit<S>> = {}): DeleteBuilder<S, any> {
    return new DeleteBuilder<S>({
      shape: this._shape,
      ids: this._ids,
      mode: this._mode,
      whereFns: this._whereFns,
      where: this._where,
      into: this._into,
      keepIncoming: this._keepIncoming,
      catalog: this._catalog,
      ...overrides,
    });
  }

  // ---------------------------------------------------------------------------
  // Static constructors
  // ---------------------------------------------------------------------------

  static from<S extends Shape>(
    shape: ShapeConstructor<S> | string,
    ids?: DeleteId | DeleteId[],
  ): DeleteBuilder<S, DeleteResponse> {
    const resolved = resolveShape<S>(shape);
    if (ids !== undefined) {
      // Normalize any context reference (unset PendingQueryContext or a resolved
      // context shape) to a {@ctx} marker so set/unset behave identically.
      const idsArray = (Array.isArray(ids) ? ids : [ids]).map(
        (id) => asContextRef(id) ?? expandId(id),
      );
      return new DeleteBuilder<S>({shape: resolved, ids: idsArray, mode: 'ids'});
    }
    return new DeleteBuilder<S>({shape: resolved});
  }

  /**
   * A shapeless delete (what `Shape.delete(ids)` on the base class builds): every triple whose
   * subject is one of `ids`, and every link to one of them, in every data graph of the dataset
   * (see `IRDeleteShapelessMutation`). The types of the nodes need not be known. Built in the
   * active shape catalog (the one a receiver checks rights in).
   */
  static forNodes(ids: DeleteId | DeleteId[] | NodeReferenceValue[]): DeleteBuilder<Shape, DeleteResponse> {
    const list = (Array.isArray(ids) ? ids : [ids]) as DeleteId[];
    if (list.length === 0) {
      throw new Error('Shape.delete(ids) needs at least one id.');
    }
    const idsArray = list.map((id) => asContextRef(id) ?? expandId(id));
    return new DeleteBuilder<Shape>({ids: idsArray, mode: 'shapeless'});
  }

  /** Reconstruct a DeleteBuilder from its DSL-JSON (inverse of `toJSON`). */
  static fromJSON(json: DeleteMutationJSON, options?: InboundMutationOptions): DeleteBuilder {
    assertWireVersion(json.v);
    refuseTxIdIn(json, 'DeleteBuilder');
    parseRequires((json as {requires?: unknown}).requires);
    assertMutationOp(json, 'delete');
    assertMutationTarget(json);
    if (json.mode === 'shapeless') {
      if ('shape' in json && (json as {shape?: unknown}).shape !== undefined) {
        throw new Error('DeleteBuilder.fromJSON(): a shapeless delete names no shape.');
      }
      if (!Array.isArray(json.ids) || json.ids.length === 0) {
        throw new Error('DeleteBuilder.fromJSON(): a shapeless delete needs a non-empty "ids" array.');
      }
      const ids: DeleteId[] = json.ids.map((id) => {
        if (isContextRefJSON(id)) return new PendingQueryContext(id['@ctx']);
        if (typeof id !== 'string') throw new Error('DeleteBuilder.fromJSON(): a shapeless delete\'s ids are IRI strings.');
        return {id};
      });
      return new DeleteBuilder({ids, mode: 'shapeless', keepIncoming: readKeepIncoming(json, options)});
    }
    const resolved = resolveShape(json.shape);
    if (json.mode === 'ids') {
      // A `{@ctx}` id rehydrates as a live context ref (resolved at lower).
      const ids: DeleteId[] = json.ids.map((id) =>
        isContextRefJSON(id) ? new PendingQueryContext(id['@ctx']) : {id},
      );
      return new DeleteBuilder({shape: resolved, ids, mode: 'ids', keepIncoming: readKeepIncoming(json, options)});
    }
    if (readKeepIncoming(json)) {
      throw new Error('DeleteBuilder.fromJSON(): "keepIncoming" needs a delete by ids.');
    }
    if (json.mode === 'all') {
      return new DeleteBuilder({shape: resolved, mode: 'all'});
    }
    const where = deserializeWherePath(resolved.shape, json.where);
    return new DeleteBuilder({shape: resolved, mode: 'where', where});
  }

  // ---------------------------------------------------------------------------
  // Fluent API
  // ---------------------------------------------------------------------------

  /**
   * Delete all instances of this shape type. Returns void. Refused after `.where()`, and with any
   * argument: it takes no list of nodes.
   */
  all(...none: []): DeleteBuilder<S, void> {
    assertNoArgument('all', none, DELETE_SOME);
    this.refuseOnShapeless('.all()');
    if (this._mode === 'where') throw targetWithFilterError('delete', '.all()', '.where()');
    return this.clone({mode: 'all', ids: undefined}) as DeleteBuilder<S, void>;
  }

  /**
   * Delete instances matching a condition. Returns void. Several calls must all hold (AND). A
   * delete by ids takes no condition: put the id in it, `.where((p) => p.equals({id}).and(…))`.
   */
  where(fn: WhereClause<S>): DeleteBuilder<S, void> {
    this.refuseOnShapeless('.where()');
    if (!fn) throw new Error('DeleteBuilder.where() requires a condition callback.');
    if (this._mode === 'ids') throw targetWithFilterError('delete', '.where()', 'ids');
    return this.clone({mode: 'where', whereFns: [...(this._whereFns ?? []), fn]}) as DeleteBuilder<S, void>;
  }

  // ---------------------------------------------------------------------------
  // Build & execute
  // ---------------------------------------------------------------------------

  /** Discriminator for the free `lower()` function and dataset routing. */
  readonly __queryKind = 'delete' as const;

  /**
   * The shape this query targets — the routing key datasets/`LinkedStorage` use. `undefined` for
   * a shapeless delete (`Shape.delete(ids)`).
   */
  get shape(): NodeShapeData | undefined {
    return this._shape?.shape;
  }

  /** Whether this is a shapeless delete (`Shape.delete(ids)` on the base class). */
  get isShapeless(): boolean {
    return this._mode === 'shapeless';
  }

  /**
    * The features beyond the baseline this delete needs (`'shapelessDelete'` for a shapeless one)
   * and the query extensions its where calls: checked against the dataset before it is sent.
   */
  requiredFeatures(): QueryFeature[] {
    if (this._mode === 'shapeless') return ['shapelessDelete'];
    if (queryExtensionNames().length === 0) return [];
    const catalog = this._catalog;
    if (catalog !== getActiveShapeCatalog()) return withShapeCatalog(catalog, () => this.requiredFeatures());
    return extensionFeaturesOf(processWhereClauses(this._where, this._whereFns, this._shape));
  }

  /** The whole filter: the one restored from JSON and every `.where()` since. */
  private wherePath(shapeClass: ShapeConstructor<S>): WherePath {
    const wherePath = processWhereClauses(this._where, this._whereFns, shapeClass);
    if (!wherePath) throw new Error('DeleteBuilder.where() requires a condition callback.');
    return wherePath;
  }

  private refuseOnShapeless(method: string): void {
    if (this._mode === 'shapeless') {
      throw new Error(`${method} is not available on a shapeless delete (Shape.delete(ids)): it deletes by ids only.`);
    }
  }

  /** The catalog this builder resolves shapes in (undefined = the global registry). */
  get catalog(): ShapeCatalog | undefined {
    return this._catalog;
  }

  /**
   * Write into `graph` instead of the graph the store's routing picks for this shape. Server-side
   * only: the graph is never carried in DSL-JSON (a receiving process derives the graph itself;
   * `toJSON` refuses a builder that has one),
   * and the store refuses a graph its routing does not allow for the shape (its routed read set:
   * the shape's graph and its sub-shapes' graphs) with `GraphQueryError('graph-not-routed')`.
   */
  into(graph: string): DeleteBuilder<S, R> {
    this.refuseOnShapeless('.into()');
    if (typeof graph !== 'string' || !graph) {
      throw new Error('.into() takes a graph IRI.');
    }
    return this.clone({into: graph}) as unknown as DeleteBuilder<S, R>;
  }

  /**
   * @internal Delete only the description of each id (its triples, blank values and owned
   * subtree) and keep the links other nodes hold to it. By ids only. Serializable: DSL-JSON
   * carries it as `keepIncoming: true` on a `mode: 'ids'` delete. It removes strictly less than a
   * plain delete, so a receiver applies the same access rules as for any delete.
   */
  _keepingIncoming(): DeleteBuilder<S, R> {
    return this.clone({keepIncoming: true}) as unknown as DeleteBuilder<S, R>;
  }

  /** @internal The IR-free lowering spec consumed by `lower()`. Validates inputs. */
  _lowerSpec(): DeleteLowerSpec<S> {
    if (this._mode === 'shapeless') {
      return {
        mode: 'shapeless',
        ids: this._ids,
        ...(this._keepIncoming ? {keepIncoming: true} : {}),
      };
    }
    let spec = this._lowerSpecWithoutGraph();
    if (this._into !== undefined) spec = {...spec, into: this._into};
    if (this._keepIncoming) {
      if (spec.mode !== 'ids') throw new Error('DeleteBuilder: keeping incoming links needs a delete by ids.');
      spec = {...spec, keepIncoming: true};
    }
    return spec;
  }

  private _lowerSpecWithoutGraph(): DeleteLowerSpec<S> & {shapeClass: ShapeConstructor<S>} {
    const shapeClass = this._shape;
    if (!shapeClass) throw new Error('DeleteBuilder: a delete in this mode needs a shape.');
    const catalog = this._catalog;
    if (catalog !== getActiveShapeCatalog()) {
      return withShapeCatalog(catalog, () => this._lowerSpecWithoutGraph());
    }
    const mode = this._mode || (this._ids ? 'ids' : undefined);

    if (mode === 'all') {
      return {shapeClass, mode: 'all'};
    }

    if (mode === 'where') {
      return {shapeClass, mode: 'where', wherePath: this.wherePath(shapeClass)};
    }

    // Default: ID-based delete
    if (!this._ids || this._ids.length === 0) {
      throw new Error(
        'DeleteBuilder requires at least one ID to delete. Use DeleteBuilder.from(shape, ids), .all(), or .where().',
      );
    }
    return {shapeClass, mode: 'ids', ids: this._ids};
  }

  /** Serialize this delete mutation to lightweight DSL-JSON. */
  toJSON(): DeleteMutationJSON {
    const catalog = this._catalog;
    if (catalog !== getActiveShapeCatalog()) {
      return withShapeCatalog(catalog, () => this.toJSON());
    }
    refuseSerializedInto('DeleteBuilder', this._into);
    if (this._mode === 'shapeless') return this.shapelessJSON();
    const shapeClass = this._shape;
    if (!shapeClass) throw new Error('DeleteBuilder: a delete in this mode needs a shape.');
    const shape = shapeClass.shape.id;
    const mode = this._mode || (this._ids ? 'ids' : undefined);
    if (this._keepIncoming && mode !== 'ids') {
      throw new Error('DeleteBuilder: keeping incoming links needs a delete by ids.');
    }
    if (mode === 'all') {
      return {v: WIRE_VERSION, op: 'delete', shape, mode: 'all'};
    }
    if (mode === 'where') {
      return {
        v: WIRE_VERSION,
        op: 'delete',
        ...extensionRequires(this.requiredFeatures()),
        shape,
        mode: 'where',
        where: serializeWherePath(this.wherePath(shapeClass), shapeClass.shape),
      };
    }
    if (!this._ids || this._ids.length === 0) {
      throw new Error(
        'DeleteBuilder requires at least one ID, .all(), or .where() before .toJSON().',
      );
    }
    return {
      v: WIRE_VERSION,
      op: 'delete',
      shape,
      mode: 'ids',
      ids: this._ids.map((id) =>
        // An unresolved context ref travels as a `{@ctx}` marker; a concrete id
        // (string or `{id}`, incl. a resolved context shape) as a plain string.
        isLinkedInstance(id, PendingQueryContext)
          ? encodeContextRef(id.contextName)
          : typeof id === 'string'
            ? id
            : id.id,
      ),
      ...(this._keepIncoming ? {keepIncoming: true as const} : {}),
    };
  }

  /** The DSL-JSON of a shapeless delete: its ids and `keepIncoming`. */
  private shapelessJSON(): DeleteMutationJSON {
    if (!this._ids || this._ids.length === 0) {
      throw new Error('DeleteBuilder: a shapeless delete needs at least one id before .toJSON().');
    }
    return {
      v: WIRE_VERSION,
      op: 'delete',
      mode: 'shapeless',
      ids: this._ids.map((id) =>
        isLinkedInstance(id, PendingQueryContext)
          ? encodeContextRef(id.contextName)
          : typeof id === 'string'
            ? id
            : id.id,
      ),
      ...(this._keepIncoming ? {keepIncoming: true as const} : {}),
    };
  }

  /**
   * Execute the mutation.
   *
   * @param target Optional explicit dataset (a store or a router) to run against. Omitted →
   *   the global query dispatch. A `target` runs on that dataset only; the global router is
   *   untouched. Rejects if the target dataset doesn't implement delete.
   */
  async exec(target?: IDataset): Promise<R> {
    const mode = this._mode || (this._ids ? 'ids' : undefined);
    if (target) assertQuerySupported(target, this);
    const result = resolveMutationDispatch('delete', target).deleteQuery(this);
    // Bulk (all/where) resolves to void; id-based resolves to the DeleteResponse.
    if (mode === 'all' || mode === 'where') {
      return result.then(() => undefined) as Promise<R>;
    }
    return result as Promise<R>;
  }

}
brandLinkedClass(DeleteBuilder, '@_linked/core', 'DeleteBuilder');

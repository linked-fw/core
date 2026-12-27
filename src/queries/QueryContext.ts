import {type ContextSource, INTEROP_PASSTHROUGH_KEYS, type QShape, QueryShape} from './SelectQuery.js';
import {Shape, type ShapeConstructor, createShapeTarget} from '../shapes/Shape.js';
import {brandLinkedClass, brandLinkedError, isLinkedError, isLinkedInstance} from '../utils/linkedError.js';
import {sharedState} from '../utils/sharedState.js';
import {ABSOLUTE_IRI} from '../utils/graphTargets.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';

/** What a function of a query context answers: its node, an absolute IRI, or nothing: then it is nobody. */
export type QueryContextAnswer = string | NodeReferenceValue | null | undefined;
/** Asked for the value of a query context each time a query that uses it runs. */
export type QueryContextFunction = () => QueryContextAnswer | Promise<QueryContextAnswer>;

type AskedValue = {
  ask: QueryContextFunction;
  shape?: ShapeConstructor<any>;
  /** How many answers are on their way. */
  waiting: number;
};
/** `null`: known to be nobody. A name that is not known here has no value at all. */
type ContextValue = QShape<any, any, any> | AskedValue | null;

type ContextState = {
  contexts: Map<string, ContextValue>;
  listeners: Set<QueryContextListener>;
  /** The piece of work that runs now, in a process that works for several users ({@link scopeQueryContexts}). */
  currentScope?: () => object | undefined;
  /** What was set in each piece of work. `undefined`: not known there, whatever the process has. */
  scopes: WeakMap<object, Map<string, ContextValue | undefined>>;
  /** Stands in for every context without a value ({@link withUnknownNodes}). */
  standIn?: string;
};

/**
 * The context map and its listeners, shared by every copy of core in the runtime: a context
 * the app sets through one copy must resolve for a query lowered by the other, and a React
 * layer subscribed through one copy must hear a change made through the other.
 */
const contextState = sharedState<Partial<ContextState>>('@_linked/core', 'QueryContext', () => ({
  contexts: new Map(),
  listeners: new Set(),
})) as ContextState;
contextState.scopes ??= new WeakMap(); // an older copy made the container without it
const queryContext = contextState.contexts;

/**
 * For a host that works for several users at the same time in one process. `current` answers the piece of
 * work that runs now, such as a job or a call it handles: an object, the same one for as long as that work
 * takes (from the async storage of the host; core has none), or nothing.
 *
 * What {@link setQueryContext} sets during such work is seen by that work only. What was set outside it is seen
 * there only when it is a function, asked again for each query. A plain node counts as nobody: it is somebody else's.
 */
export function scopeQueryContexts(current: () => object | undefined): void {
  contextState.currentScope = current;
}

/** What was set in the piece of work that runs now, if any runs. */
function scopeOf(): Map<string, ContextValue | undefined> | undefined {
  const work = contextState.currentScope?.();
  if (!work) return undefined;
  let own = contextState.scopes.get(work);
  if (!own) contextState.scopes.set(work, (own = new Map()));
  return own;
}

/** The value of a context: of the work that runs, else of the process, whose plain node is nobody to such work and to `received` queries. */
function valueOf(name: string, received = false): ContextValue | undefined {
  const own = scopeOf();
  if (own?.has(name)) return own.get(name);
  const value = queryContext.get(name);
  return (own || received) && value && !isAsked(value) ? null : value;
}

const isAsked = (value: ContextValue | undefined): value is AskedValue => !!value && !isLinkedInstance(value, QueryShape);

/** @internal Whether any context has a value here. */
export const anyContextKnown = (): boolean => queryContext.size > 0 || !!scopeOf()?.size;

/** @internal The id a context has now. A function is not asked: it has none until a query runs. */
export function contextIdOf(name: string): string | undefined {
  const value = valueOf(name);
  return (isAsked(value) ? undefined : value?.id) || contextState.standIn;
}

/** @internal Whether `node` is a context without a node here, nor a function to ask for it. */
export const isUnsetContext = (node: unknown): boolean =>
  isLinkedInstance(node, PendingQueryContext) && !contextIdOf(node.contextName) && !isAsked(valueOf(node.contextName));

/** @internal Whether `error` says that nobody knew the context `node`: a query about that node is about none. */
export const isUnresolvedNode = (error: unknown, node: unknown): boolean =>
  isLinkedError(error, UnresolvedContextError) && isLinkedInstance(node, PendingQueryContext) && error.contextName === node.contextName;

/** @internal Whether this process works for several users at the same time. */
export const isScoped = (): boolean => !!contextState.currentScope;

/** So many answers under way are worth a warning. */
const MANY_WAITING = 10_000;

/**
 * @internal The id `name` has for a query that runs now, its function asked. `received`: a query of somebody
 * else. `null`: it is nobody. `undefined`: it is not known here. `via`: the contexts whose functions answered this one.
 */
export async function askContextId(name: string, received = false, via: readonly string[] = []): Promise<string | null | undefined> {
  const value = valueOf(name, received);
  if (!isAsked(value)) return value && (value.id || null);
  if (via.includes(name)) throw new Error(`The functions of the query contexts "${[...via, name].join('", "')}" answer each other.`);
  if (++value.waiting === MANY_WAITING) {
    console.warn(`[linked] ${MANY_WAITING} queries wait for the function of the query context "${name}". It is slow, or it waits for a query that uses this context itself, which never ends.`);
  }
  let answer: QueryContextAnswer;
  try {
    answer = await value.ask();
  } catch (error) {
    throw error && typeof error === 'object' ? error : new Error(`The function of the query context "${name}" threw ${JSON.stringify(error)}.`);
  } finally {
    value.waiting--;
  }
  if (isLinkedInstance(answer, PendingQueryContext)) return (await askContextId(answer.contextName, received, [...via, name])) ?? null;
  const id = typeof answer === 'string' ? answer : answer?.id;
  if (!answer || id === '') return null;
  if (typeof id !== 'string' || !ABSOLUTE_IRI.test(id)) {
    throw new Error(`The function of the query context "${name}" answered ${id === undefined ? 'an object without an id' : JSON.stringify(id)}: it answers a node, an absolute IRI, or nothing.`);
  }
  return id;
}

/** @internal The node that stands for every context without a value in {@link withUnknownNodes}. */
export const UNKNOWN_NODE = 'urn:linked:unknown-node';

/** @internal Run `read` with {@link UNKNOWN_NODE} for every context without a value: to see what a query touches, never to run it. */
export function withUnknownNodes<T>(read: () => T): T {
  const before = contextState.standIn;
  contextState.standIn = UNKNOWN_NODE;
  try {
    return read();
  } finally {
    contextState.standIn = before;
  }
}

/**
 * A live reference returned by getQueryContext when the context hasn't been set yet.
 * Its `id` getter resolves lazily from the global context map, so queries built with
 * a PendingQueryContext will pick up the value once it's set (e.g. after auth completes).
 */
export class PendingQueryContext {
  constructor(public readonly contextName: string) {}

  /** The id it has now. One that is given by a function has none to read: a query gets it. */
  get id(): string | undefined {
    if (isAsked(valueOf(this.contextName))) {
      throw new Error(`The query context "${this.contextName}" is given by a function, which is asked when a query runs: it has no id to read. Use the context itself, as in \`.for(getQueryContext('${this.contextName}'))\`.`);
    }
    return contextIdOf(this.contextName);
  }
}
brandLinkedClass(PendingQueryContext, '@_linked/core', 'PendingQueryContext');


/**
 * Thrown by the store that runs a query, before it asks its database anything, for a query context that
 * nobody on the way there had a value for. A query without its subject would be about every node.
 */
export class UnresolvedContextError extends Error {
  constructor(public readonly contextName: string) {
    super(`Query context "${contextName}" is not set and could not be resolved at lowering time.`);
    this.name = 'UnresolvedContextError';
  }
}
brandLinkedError(UnresolvedContextError, '@_linked/core', 'UnresolvedContextError');

/** Listener notified (with the changed context name) whenever a context is set or cleared. */
export type QueryContextListener = (name: string) => void;
const contextListeners = contextState.listeners;

/**
 * Subscribe to query-context changes. Returns an unsubscribe function.
 *
 * This is the primitive that makes context resolution reactive: a consuming layer
 * (e.g. React components) subscribes and re-runs affected queries when the context
 * lands — so a query that resolved to `null` while the context was unset simply
 * re-runs and resolves once it's available ("waiting"), and re-runs again on any
 * later change ("auto re-resolve"). Core only emits the change; re-execution is the
 * consumer's responsibility.
 */
export function subscribeQueryContext(listener: QueryContextListener): () => void {
  contextListeners.add(listener);
  return () => contextListeners.delete(listener);
}

function notifyContextChange(name: string): void {
  // Snapshot so a listener that (un)subscribes or re-sets a context during
  // notification can't mutate the set mid-iteration.
  for (const listener of [...contextListeners]) {
    try {
      listener(name);
    } catch (err) {
      // A listener must never break setQueryContext for the others.
      console.error('[linked] query context listener failed', err);
    }
  }
}

/**
 * Normalize any query-context value to a {@link PendingQueryContext} carrying its name,
 * or return `undefined` if the value is not a context reference.
 *
 * A context appears in two runtime forms: a `PendingQueryContext` (the context was unset
 * when `getQueryContext()` was called) or a resolved `QueryShape` stamped with
 * `__queryContextName` (it was already set). Both must be treated as the same `{@ctx}`
 * reference wherever a node value/id is accepted (mutation field values, delete ids), so
 * that context-bound mutations behave identically whether the context is set or unset at
 * build time — resolution always happens at lowering.
 */
export function asContextRef(value: unknown): PendingQueryContext | undefined {
  if (isLinkedInstance(value, PendingQueryContext)) return value;
  if (!value || typeof value !== 'object') return undefined;
  // A resolved context is a QueryShape proxy wrapping a Shape stamped with
  // `__queryContextName`. Read it via `originalValue` (a known QueryShape field)
  // so we don't trip the proxy's "undecorated property" guard (it now throws);
  // a bare Shape
  // carries the stamp directly.
  const v = value as {originalValue?: {__queryContextName?: unknown}; __queryContextName?: unknown};
  const source = v.originalValue ?? v;
  const name = (source as {__queryContextName?: unknown}).__queryContextName;
  if (typeof name === 'string') return new PendingQueryContext(name);
  return undefined;
}

/**
 * The query context `name`: the node it stands for when the query runs. With `shape` its properties
 * can be read before it has a value (`getQueryContext('user', Person).bestFriend.name`), and it is
 * read as a node of that shape, whatever shape it was set with. Without `shape` they can be read
 * only once it is set.
 */
export function getQueryContext<T extends Shape>(name: string, shape?: ShapeConstructor<T>): QShape<T, ContextSource, 'queryContext'> {
  const value = valueOf(name);
  if (value && !isAsked(value)) return shape && value.originalValue.nodeShape?.id !== shape.shape.id ? value.as(shape as unknown as typeof Shape) as unknown as QShape<T, ContextSource, 'queryContext'> : value;
  // A live reference that gets its id when the context is set: a query of a module is built
  // before that (e.g. before a useEffect has fired).
  return pendingContext(name, shape ?? (isAsked(value) ? value.shape : undefined)) as unknown as QShape<T, ContextSource, 'queryContext'>;
}

/** A context without a value, whose properties are those of `shape`. Without one, reading a property says what is missing. */
function pendingContext(name: string, shape?: ShapeConstructor): PendingQueryContext {
  let node: QueryShape | undefined;
  if (shape) {
    const target = createShapeTarget(shape);
    target.__queryContextName = name;
    node = QueryShape.create(target);
  }
  return new Proxy(new PendingQueryContext(name), {
    get(target, key) {
      // `@@…` and `_…` are asked by libraries that look at any value.
      if (typeof key !== 'string' || key in target || INTEROP_PASSTHROUGH_KEYS.has(key) || /^[@_]/.test(key)) return Reflect.get(target, key, target);
      if (node) return node[key];
      throw new Error(
        `\`getQueryContext('${name}').${key}\`: the query context "${name}" has no value yet, so its shape is not known. ` +
          `Give the shape as the second argument: \`getQueryContext('${name}', Person).${key}\`.`,
      );
    },
  });
}

/** Set or clear a context: for the piece of work that runs now, or for the process. */
function keepContext(name: string, value?: ContextValue): void {
  const own = scopeOf();
  if (own) {
    // The listeners are of the process, which does not see this value.
    own.set(name, value);
    return;
  }
  if (value === undefined) queryContext.delete(name);
  else queryContext.set(name, value);
  notifyContextChange(name);
}

/**
 * Set the query context `name`: to a node, or to a function that is asked for it each time a query that uses
 * the context runs ({@link QueryContextFunction}).
 *
 * `null` says that it is nobody: a query that uses it ends here. `undefined` says that it is not known here, as
 * if it was never set: such a query is sent on, for whoever it reaches to fill in.
 *
 * Listeners are told each time ({@link subscribeQueryContext}), so live queries that use the context run
 * again. Call it with `undefined` when a value that is known elsewhere changed, such as who is signed in.
 */
export function setQueryContext(name: string, value: any, shapeType?) {
  if (isLinkedInstance(value, PendingQueryContext)) {
    const from = valueOf(value.contextName);
    if (from === undefined) {
      throw new Error(`setQueryContext('${name}'): the query context "${value.contextName}" is not set, so there is nothing to give "${name}". Set that one first.`);
    }
    // The same function, or nobody.
    value = isAsked(from) ? from.ask : from;
    shapeType ??= isAsked(from) ? from.shape : undefined;
  }

  if (!value) {
    keepContext(name, value === undefined ? undefined : null);
    return;
  }

  if (typeof value === 'function') {
    keepContext(name, {ask: value, shape: shapeType, waiting: 0});
    return;
  }

  // A node of its own for each name: the value given may be another context, or the caller's object.
  const keepNode = (shape: typeof Shape, id: string | undefined): void => {
    const node = createShapeTarget(shape, id);
    node.__queryContextId = id;
    node.__queryContextName = name;
    keepContext(name, QueryShape.create(node) as any);
  };

  // These two know their shape. (Checked before the plain `{id}` below, which a QueryShape has too.)
  if (isLinkedInstance(value, QueryShape)) {
    keepNode((value as any).originalValue.constructor, value.id);
    return;
  }
  if (isLinkedInstance(value, Shape)) {
    keepNode(value.constructor as typeof Shape, value.id);
    return;
  }

  // A plain QResult `{id}` — materialize a shape (requires shapeType).
  if (typeof value.id === 'string') {
    if (!shapeType) {
      // A silent no-op here is a trap: the context never sets and the caller
      // gets no signal. A `{id}` value cannot be materialized without its shape.
      throw new Error(
        `setQueryContext('${name}'): a {id} value requires a shapeType so the shape can be materialized. Pass the Shape class as the third argument.`,
      );
    }
    keepNode(shapeType, value.id);
    return;
  }

  throw new Error(
    `setQueryContext('${name}'): value is not a QueryShape, Shape, or {id} result. Got ${typeof value}. Pass a Shape instance, a query-context shape, or a {id} result (with its shapeType).`,
  );
}

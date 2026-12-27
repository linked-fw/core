import {type ContextSource, INTEROP_PASSTHROUGH_KEYS, type QShape, QueryShape} from './SelectQuery.js';
import {Shape, type ShapeConstructor, createShapeTarget} from '../shapes/Shape.js';
import {brandLinkedClass, brandLinkedError, isLinkedInstance} from '../utils/linkedError.js';
import {sharedState} from '../utils/sharedState.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';

/** What a provider of a server context answers: its node, an IRI, or nothing. */
export type ServerContextValue = string | NodeReferenceValue | null | undefined;
export type ServerContextProvider<R = any> = (request: R) => ServerContextValue | Promise<ServerContextValue>;

/** The contexts of one request. A name with an `undefined` value has none here, whatever the process has. */
export type RequestContexts = {
  request: object;
  values: Map<string, {id?: string} | undefined>;
  /** The answers of providers that are on their way. */
  loading: Map<string, Promise<void>>;
};

type ContextState = {
  contexts: Map<string, QShape<any, any, any>>;
  listeners: Set<QueryContextListener>;
  /** The names the server fills in (`serverContext.ts`). */
  server: Map<string, {shape: ShapeConstructor<any>; provide?: ServerContextProvider}>;
  /** The running request, in a process that serves them (`scopeQueryContexts`). */
  currentRequest?: () => object | undefined;
  requests: WeakMap<object, RequestContexts>;
  /** Whether a server context without a value stands for a node of its own now (`withContextStandIns`). */
  standIns?: boolean;
};

/**
 * The context map and its listeners, shared by every copy of core in the runtime: a context
 * the app sets through one copy must resolve for a query lowered by the other, and a React
 * layer subscribed through one copy must hear a change made through the other.
 * @internal
 */
export const contextState = sharedState<Partial<ContextState>>('@_linked/core', 'QueryContext', () => ({
  contexts: new Map(),
  listeners: new Set(),
})) as ContextState;
// An older copy made the container without these.
contextState.server ??= new Map();
contextState.requests ??= new WeakMap();
const queryContext = contextState.contexts;

/**
 * Give each request its own query contexts, in a process that serves several at the same time.
 * `currentRequest` answers the running request (from the server's async storage; core has none), or
 * nothing outside one. In a request `setQueryContext` holds for that request alone, and a value is
 * looked up there first. What was set outside a request, at boot, stays visible to all.
 */
export function scopeQueryContexts(currentRequest: () => object | undefined): void {
  contextState.currentRequest = currentRequest;
}

/** @internal The contexts of the running request, if there is one. */
export function requestOf(): RequestContexts | undefined {
  const request = contextState.currentRequest?.();
  if (!request) return undefined;
  let own = contextState.requests.get(request);
  if (!own) contextState.requests.set(request, (own = {request, values: new Map(), loading: new Map()}));
  return own;
}

/** @internal The id a context has now: in this request, or else in the process. */
export function contextIdOf(name: string): string | undefined {
  const own = requestOf()?.values;
  const id = (own?.has(name) ? own.get(name) : queryContext.get(name))?.id;
  return id || (contextState.standIns && isServerContext(name) ? standInFor(name) : undefined);
}

/** @internal Whether the server fills in `name`. */
export const isServerContext = (name: string): boolean => contextState.server.has(name);

/**
 * @internal Whether `node` is a context the app has not set yet, which is "nobody" for the app that runs the
 * query. A server context is not: its value is known where the query arrives, or once it is asked for.
 */
export const isUnsetContext = (node: unknown): boolean =>
  isLinkedInstance(node, PendingQueryContext) && !isServerContext(node.contextName) && !node.id;

/** @internal Whether this process leaves `name` in a query it sends: it is a server context, and nobody provides it here. */
export const leavesContext = (name: string): boolean => {
  const context = contextState.server.get(name);
  return context !== undefined && !context.provide;
};

/** @internal Whether a value of `name` belongs to a request, so that nothing that outlives one may read it. */
export const belongsToRequest = (name: string): boolean =>
  !!contextState.currentRequest && (isServerContext(name) || !!requestOf()?.values.has(name));

/** @internal The node a server context stands for where only what a query touches is asked, not whom. */
export const standInFor = (name: string): string => `urn:linked:context:${encodeURIComponent(name)}`;

/** @internal The nodes all server contexts stand for. */
export const serverContextStandIns = (): string[] => [...contextState.server.keys()].map(standInFor);

/** @internal Run `read` with a node for every server context without a value. For analysis only: never for a query that runs. */
export function withContextStandIns<T>(read: () => T): T {
  const before = contextState.standIns;
  contextState.standIns = true;
  try {
    return read();
  } finally {
    contextState.standIns = before;
  }
}

/**
 * A live reference returned by getQueryContext when the context hasn't been set yet.
 * Its `id` getter resolves lazily from the global context map, so queries built with
 * a PendingQueryContext will pick up the value once it's set (e.g. after auth completes).
 */
export class PendingQueryContext {
  constructor(public readonly contextName: string) {}

  get id(): string | undefined {
    return contextIdOf(this.contextName);
  }
}
brandLinkedClass(PendingQueryContext, '@_linked/core', 'PendingQueryContext');


/**
 * Thrown when a query carrying a context reference is lowered but the context
 * isn't set in the current process. A context ref is carried in DSL-JSON and
 * resolves at lowering time against whatever context map is available (e.g.
 * server-side auth); if it can't resolve, lowering throws this rather than
 * silently producing a subject-less query.
 */
export class UnresolvedContextError extends Error {
  constructor(public readonly contextName: string) {
    super(
      `Query context "${contextName}" is not set and could not be resolved at lowering time.` +
        (leavesContext(contextName) ? ' It is a server context, and this process has no provider for it (`provideServerContext`).' : ''),
    );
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

/** @internal */
export function notifyContextChange(name: string): void {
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
  // Always by reference: its value is another one in each request.
  const server = contextState.server.get(name);
  if (server) return pendingContext(name, shape ?? server.shape) as unknown as QShape<T, ContextSource, 'queryContext'>;
  const own = requestOf()?.values;
  const value = (own?.has(name) ? own.get(name) : queryContext.get(name)) as QShape<T, ContextSource, 'queryContext'> | undefined;
  if (value) return shape && value.originalValue.nodeShape?.id !== shape.shape.id ? value.as(shape as unknown as typeof Shape) as unknown as QShape<T, ContextSource, 'queryContext'> : value;
  // A live reference that gets its id when the context is set: a query of a module is built
  // before that (e.g. before a useEffect has fired).
  return pendingContext(name, shape) as unknown as QShape<T, ContextSource, 'queryContext'>;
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

/** Set or clear a context: for the running request alone, or for the process. */
function keepContext(name: string, value?: QShape<any, any, any>): void {
  const own = requestOf();
  if (own) {
    // The listeners are of the process, which does not see this value.
    own.values.set(name, value);
    return;
  }
  if (value) queryContext.set(name, value);
  else queryContext.delete(name);
  notifyContextChange(name);
}

/**
 * Set the query context `name`, or clear it with an empty value. In a request of a server
 * ({@link scopeQueryContexts}) it holds for that request only. A server context is refused: only the
 * server knows its value (`provideServerContext`).
 */
export function setQueryContext(name: string, value: any, shapeType?) {
  if (isServerContext(name)) {
    throw new Error(`setQueryContext('${name}'): "${name}" is a server context, so only the server gives it a value, with provideServerContext().`);
  }
  if (!value) {
    keepContext(name);
    return;
  }

  // Already a QShape — stamp the underlying shape and store as-is. (Checked before
  // the plain-`{id}` branch below: a QueryShape's `.id` getter is also a string, so
  // testing for `{id}` first would wrongly require a shapeType and no-op.)
  if (isLinkedInstance(value, QueryShape)) {
    const orig = (value as any).originalValue;
    if (orig) {
      orig.__queryContextName = name;
      if (typeof orig.id === 'string') orig.__queryContextId = orig.id;
    }
    keepContext(name, value as any);
    return;
  }

  // A Shape-shaped value (e.g. a `createShapeTarget` proxy target) — stamp it and
  // wrap as a QShape. Needs no shapeType (it already carries its shape class).
  if (isLinkedInstance(value, Shape)) {
    value.__queryContextName = name;
    if (typeof value.id === 'string') value.__queryContextId = value.id;
    keepContext(name, QueryShape.create(value) as any);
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
    const shape = createShapeTarget(shapeType as any, value.id);
    shape.__queryContextId = value.id;
    shape.__queryContextName = name;
    keepContext(name, QueryShape.create(shape) as any);
    return;
  }

  throw new Error(
    `setQueryContext('${name}'): value is not a QueryShape, Shape, or {id} result. Got ${typeof value}. Pass a Shape instance, a query-context shape, or a {id} result (with its shapeType).`,
  );
}

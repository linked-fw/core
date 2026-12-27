/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Query contexts whose value the server knows, per request: who is signed in.
 *
 * Shared code defines the name ({@link defineServerContext}), the server says what it is
 * ({@link provideServerContext}). A process without a provider sends the name as `{"@ctx": name}`.
 * One with a provider asks it once per request, before a query is lowered or sent, so that from
 * there on a server context is read like any other.
 */
import type {Shape, ShapeConstructor} from '../shapes/Shape.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {ABSOLUTE_IRI} from '../utils/graphTargets.js';
import {brandLinkedError} from '../utils/linkedError.js';
import type {QShape} from './SelectQuery.js';
import {contextNamesIn, fillQueryContexts, resolveContextId} from './ContextRef.js';
import {
  asContextRef,
  contextState,
  getQueryContext,
  notifyContextChange,
  requestOf,
  type RequestContexts,
  type ServerContextProvider,
  type ServerContextValue,
} from './QueryContext.js';

/**
 * Define a query context the server fills in. Call it in code that client and server share.
 *
 * ```ts
 * export const currentUser = defineServerContext('currentUser', Person);
 * Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(currentUser)));
 * ```
 *
 * The name is the server's: `setQueryContext` refuses it. The same definition twice (a second copy
 * of the module, a hot reload) is one; the same name with another shape is an error.
 */
export function defineServerContext<T extends Shape>(name: string, shape: ShapeConstructor<T>): QShape<T> {
  const defined = contextState.server.get(name);
  if (defined && defined.shape.shape.id !== shape.shape.id) {
    throw new Error(`The server context "${name}" is defined with the shape <${defined.shape.shape.id}> already, and now with <${shape.shape.id}>.`);
  }
  if (!defined && contextState.contexts.has(name)) {
    throw new Error(`"${name}" is set with setQueryContext already, so it cannot be a server context: a name belongs to one side.`);
  }
  if (defined) defined.shape = shape; // the class of the last copy
  else contextState.server.set(name, {shape});
  return getQueryContext(name, shape);
}

/**
 * Say, in the server, which node a server context is. `provider` gets the running request (what
 * `scopeQueryContexts` was given) and answers its node or id, or nothing (nobody is signed in). It
 * runs at most once per request, when a query first uses the context. It may run queries, but not wait for
 * one that uses this same context: that waits for the provider. Returns the function that takes it back.
 */
export function provideServerContext<R = any>(context: QShape<any>, provider: ServerContextProvider<R>): () => void {
  const name = asContextRef(context)?.contextName;
  const defined = name === undefined ? undefined : contextState.server.get(name);
  if (!defined) throw new Error('provideServerContext(): the first argument is what defineServerContext() returned.');
  defined.provide = provider;
  return () => {
    if (defined.provide === provider) delete defined.provide;
  };
}

/** The provider of a server context failed, or answered no node. `cause` has its own error. */
export class ServerContextProviderError extends Error {
  readonly cause?: unknown;
  constructor(public readonly contextName: string, reason: string, cause?: unknown) {
    super(`The provider of the server context "${contextName}" ${reason}`);
    this.name = 'ServerContextProviderError';
    Object.defineProperty(this, 'cause', {value: cause});
  }
}
brandLinkedError(ServerContextProviderError, '@_linked/core', 'ServerContextProviderError');

/** The IRI a provider's answer stands for; undefined is nobody. */
function answeredId(name: string, node: ServerContextValue): string | undefined {
  const id = typeof node === 'string' ? node : node?.id;
  if (!node || id === '' || (id === undefined && asContextRef(node))) return undefined;
  if (typeof id !== 'string') throw new ServerContextProviderError(name, `answered ${typeof node} without an id: it answers a node, an IRI or nothing.`);
  if (!ABSOLUTE_IRI.test(id)) throw new ServerContextProviderError(name, `answered ${JSON.stringify(id)}, which is no absolute IRI.`);
  return id;
}

/** Ask the provider of `name` for this request, once: queries that run at the same time share the answer. */
function load(name: string, provide: ServerContextProvider, {request, answers, loading}: RequestContexts): Promise<void> {
  const running = loading.get(name);
  if (running) return running;
  // After a tick, so that the promise is there for a query the provider runs itself.
  const asked = Promise.resolve().then(() => provide(request)).then(
    (node) => {
      const id = answeredId(name, node);
      // Not when the login changed meanwhile: `refreshServerContexts` forgot this answer.
      if (loading.get(name) === asked) answers.set(name, id);
    },
    (error) => {
      throw new ServerContextProviderError(name, `failed: ${(error as Error)?.message ?? error}`, error);
    },
  );
  loading.set(name, asked);
  return asked;
}

const askProviders = async (names: ReadonlySet<string>, own: RequestContexts | undefined): Promise<void> => {
  await Promise.all([...names].map((name) => {
    const provide = contextState.server.get(name)?.provide;
    if (!provide || own?.answers.has(name)) return undefined;
    if (own) return load(name, provide, own);
    if (contextState.currentRequest) return undefined; // work outside a request has no value
    throw new Error(`The server context "${name}" has a provider, but this process does not say which request is running: call scopeQueryContexts() once, at boot.`);
  }));
};

/**
 * @internal Get the values of the server contexts `query` uses, before it is lowered or sent. Every
 * query comes by here on its way to a store. Undefined when there is nothing to wait for.
 */
export function loadServerContexts(query: object): Promise<void> | undefined {
  const own = requestOf();
  if (![...contextState.server].some(([name, {provide}]) => provide && !own?.answers.has(name))) return undefined;
  if (typeof (query as {__queryKind?: unknown}).__queryKind !== 'string') return undefined; // a read of triples has none
  // Without its `.into()` graph, which has no JSON.
  const names = contextNamesIn((Object.create(query, {_into: {value: undefined}}) as {toJSON(): unknown}).toJSON());
  return names.size > 0 ? askProviders(names, own) : undefined;
}

/** A query names a context that this server does not provide: its sender has to fill it in, or it does not exist. */
export class UnknownServerContextError extends Error {
  constructor(public readonly contextName: string) {
    super(`The query context "${contextName}" is not one this server provides. Another context is filled in by the client that sends the query.`);
    this.name = 'UnknownServerContextError';
  }
}
brandLinkedError(UnknownServerContextError, '@_linked/core', 'UnknownServerContextError');

/**
 * For a server: the DSL-JSON of a query it received, with the contexts filled in for this request.
 * Do it once, before the query is checked, so that the check and the store see the same nodes.
 *
 * Rejects with {@link UnknownServerContextError} for a name without a provider, before any provider
 * runs; with `UnresolvedContextError` for one without a value: a select answers `null` for that,
 * everything else is refused; with {@link ServerContextProviderError} when a provider fails; and with
 * `InvalidQueryJSONError` for a context that is malformed.
 */
export async function fillServerContexts<J>(json: J): Promise<J> {
  const names = contextNamesIn(json);
  if (names.size === 0) return json;
  for (const name of names) {
    if (!contextState.server.get(name)?.provide) throw new UnknownServerContextError(name);
  }
  await askProviders(names, requestOf());
  return fillQueryContexts(json, (name) => resolveContextId(name, false));
}

/**
 * The login changed. In a browser: call it after signing in or out, and every live query that uses a
 * server context drops what it has and runs again. In a request: its providers are asked again.
 */
export function refreshServerContexts(): void {
  const own = requestOf();
  for (const name of [...contextState.server.keys()]) {
    if (own) {
      own.answers.delete(name);
      own.loading.delete(name);
    } else notifyContextChange(name);
  }
}

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The unified wire encoding for a *query-context reference*.
 *
 * A context reference is a placeholder for a node id that is not known when the
 * query is authored — e.g. "the currently authenticated user". Instead of
 * resolving it eagerly (which loses the reference and breaks queries built
 * before auth completes), the reference is carried on the wire as a tagged
 * marker and resolved at lowering time against whatever context map is
 * available (client-side React context, server-side auth, …).
 *
 * The same `{@ctx: "<name>"}` marker is used in *every* position a node id can
 * appear: the select subject, the update target, where-clause arguments, and
 * mutation field values. One marker, one resolver, everywhere.
 */
import {asContextRef, contextIdOf, leavesContext, PendingQueryContext, UnresolvedContextError} from './QueryContext.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {brandLinkedError, isLinkedInstance} from '../utils/linkedError.js';

/**
 * The reserved key that tags a **context reference** in DSL-JSON (`{@ctx: name}`).
 *
 * It is one of the DSL-JSON system value-tags — the `@`-sigiled vocabulary for
 * tagged *values* (`@id`, `@date`, `@list`, `@add`/`@remove`, `@unset`, `@path`,
 * `@ctx`). The `@` sigil frees every user property name: a property literally
 * named `date`/`id`/`path`/… no longer collides with a tag. (Structural
 * node-data keys stay `__id`/`__shape`.) The full tag set is defined by the
 * `MutationValueJSON` union (MutationSerialization.ts) + the DSL-JSON codecs and
 * documented in `documentation/dsl-json.md`; only `@ctx` needs a named constant
 * because it is shared across the select/mutation builders and the IR resolver.
 */
export const CONTEXT_REF_KEY = '@ctx';

/** The wire shape of a context reference: `{@ctx: "<contextName>"}`. */
export interface ContextRefJSON {
  [CONTEXT_REF_KEY]: string;
}

/** Build a context-reference marker for the given context name. */
export function encodeContextRef(name: string): ContextRefJSON {
  return {[CONTEXT_REF_KEY]: name};
}

/** Type guard: is this value a `{@ctx: "..."}` context-reference marker? */
export function isContextRefJSON(value: unknown): value is ContextRefJSON {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as Record<string, unknown>)[CONTEXT_REF_KEY] === 'string' &&
    Object.keys(value as object).length === 1
  );
}

/**
 * Resolve a context name to its node id against the current context map.
 *
 * @param name     the context name (e.g. `'user'`)
 * @param required when true, throw {@link UnresolvedContextError} if the context
 *   isn't set (the mutation contract — a mutation must not silently target
 *   nothing). When false, return `undefined` (the select contract — an
 *   unresolved subject simply yields no results, and a reactive layer re-runs
 *   the query once the context lands).
 */
export function resolveContextId(
  name: string,
  required: boolean,
): string | undefined {
  const id = contextIdOf(name);
  if (!id && required) {
    throw new UnresolvedContextError(name);
  }
  return id;
}

/**
 * The id of a node reference, when the query is lowered. A context without a value throws
 * {@link UnresolvedContextError}: a read answers `null` for it ("not ready"), a write fails. It never
 * becomes a `null` among the ids.
 */
export function resolvedId(ref: NodeReferenceValue): string {
  if (!ref.id && isLinkedInstance(ref, PendingQueryContext)) throw new UnresolvedContextError(ref.contextName);
  return ref.id;
}

/** A node reference where the wire has a place for ids (`subjects`, `@remove`): its id, or the context. */
export function encodeNodeId(ref: NodeReferenceValue): string | ContextRefJSON {
  return isLinkedInstance(ref, PendingQueryContext) ? encodeContextRef(ref.contextName) : ref.id;
}

/** The names of the query contexts in a query's DSL-JSON, itself or a path of them. */
export function contextNamesIn(json: unknown, names: Set<string> = new Set()): Set<string> {
  if (Array.isArray(json)) for (const item of json) contextNamesIn(item, names);
  else if (json && typeof json === 'object') {
    const name = (json as Record<string, unknown>)[CONTEXT_REF_KEY];
    if (typeof name === 'string') names.add(name);
    else for (const item of Object.values(json)) contextNamesIn(item, names);
  }
  return names;
}

/** A node or a target in a query's DSL-JSON that is none. The rest of the JSON is checked by `fromJSON`. */
export class InvalidQueryJSONError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidQueryJSONError';
  }
}
brandLinkedError(InvalidQueryJSONError, '@_linked/core', 'InvalidQueryJSONError');

/** The node an object names on its own, `{"@id": …}` or `{"@ctx": …}`. Any other member would say more than the node. */
export function bareNode(json: Record<string, unknown>, key: '@id' | '@ctx'): string {
  const value = json[key];
  if (typeof value !== 'string' || value === '' || Object.keys(json).length > 1) {
    throw new InvalidQueryJSONError(`Invalid ${JSON.stringify(json)}: a node is {"${key}": text that is not empty}, with "@path" for what is read from it, and nothing else.`);
  }
  return value;
}

/** The target of an envelope (`subject`, `targetId`, one of `subjects` or `ids`): its IRI as text, or a context. */
export function targetFromJSON<T>(target: T): Exclude<T, ContextRefJSON> | PendingQueryContext {
  if (target && typeof target === 'object') {
    if ('@ctx' in target) return new PendingQueryContext(bareNode(target as Record<string, unknown>, '@ctx'));
  }
  // A target that is lost would read or write other nodes.
  if (typeof target !== 'string' || target === '') throw new InvalidQueryJSONError(`Invalid target ${JSON.stringify(target)}: it is the IRI as text that is not empty, or {"@ctx": name}.`);
  return target as Exclude<T, ContextRefJSON>;
}

/** As {@link targetFromJSON}, for a builder that keeps a target as a node reference. */
export function targetRefFromJSON(json: string | ContextRefJSON): NodeReferenceValue {
  const target = targetFromJSON(json);
  return isLinkedInstance(target, PendingQueryContext) ? target : {id: target};
}

/** What {@link fillQueryContexts} asks for a context: its node, or {@link KEEP_CONTEXT}. No value is an error. */
export type ResolveQueryContext = (name: string) => string | typeof KEEP_CONTEXT | null | undefined;

/** Answered for a context that whoever reads the JSON fills in: it stays `{"@ctx": name}`. */
export const KEEP_CONTEXT = Symbol('keep this query context');

/** The members of an envelope that hold a node's IRI as text, as `@remove` does; everywhere else a node is `{"@id": iri}`. */
const IRI_PLACES: ReadonlySet<string> = new Set(['subject', 'subjects', 'targetId', 'ids']);

/**
 * A query's DSL-JSON with its query contexts filled in, for a store that sends it to a server,
 * whose contexts are not those of the caller. `{"@ctx": "user"}` becomes `{"@id": iri}` (the IRI
 * as text where a target stands), and a path of a context keeps its path: `{"@id": iri, "@path": "name"}`.
 *
 * `resolve` gives the id of a context, by default its value in this process now; a server context
 * that this process has no provider for stays. A context without a value throws
 * {@link UnresolvedContextError}, so that nothing is sent.
 */
export function fillQueryContexts<J>(json: J, resolve: ResolveQueryContext = (name) => (leavesContext(name) ? KEEP_CONTEXT : resolveContextId(name, false))): J {
  const fill = (value: unknown, isTarget: boolean): unknown => {
    if (Array.isArray(value)) return value.map((item) => fill(item, isTarget));
    if (!value || typeof value !== 'object') return value;
    if (Object.hasOwn(value, CONTEXT_REF_KEY)) {
      const {[CONTEXT_REF_KEY]: name, ...rest} = value as Record<string, unknown>;
      if (isTarget || !('@path' in rest)) bareNode(value as Record<string, unknown>, CONTEXT_REF_KEY);
      const id = resolve(name as string);
      if (id === KEEP_CONTEXT) return value;
      if (!id) throw new UnresolvedContextError(name as string);
      return isTarget ? id : {'@id': id, ...rest};
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, key === '@remove')]));
  };
  if (!json || typeof json !== 'object') return json;
  return Object.fromEntries(Object.entries(json).map(([key, item]) => [key, fill(item, IRI_PLACES.has(key))])) as J;
}

/**
 * A target of a query as a builder keeps it. A context stays one, also when it has a value: it is resolved
 * when the query runs. A path of one (`getQueryContext('user').bestFriend`) is refused: it has no id, and a
 * query whose target is lost reads or writes other nodes.
 */
export function targetRef(ref: NodeReferenceValue): NodeReferenceValue {
  const context = asContextRef(ref);
  if (context) return context;
  const {id, property} = ref as {id?: unknown; property?: {label: string}};
  // A plain node can have a field named `property` too, beside its id.
  if (typeof id !== 'string' && property?.label !== undefined) {
    throw new Error(`"${property.label}" of a query context is no target: a query's target is an id or a query context itself.`);
  }
  return ref;
}

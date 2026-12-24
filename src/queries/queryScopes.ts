/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The scopes of a query's callbacks, so a callback can use the paths of the callbacks around it:
 *
 *   District.select((d) => d.shops.where((s) => s.location.within(d.boundary)))
 *
 * Each callback is a scope of its own, rooted at the node its parameter stands for. A path is
 * traced from the root it was taken from; when it is used in a callback further in, it is written
 * as an *outer* path: one leading `^` per callback out (`['^', boundary]`; on the wire
 * `^.boundary`), and `['^']` alone is that callback's node itself.
 *
 * A path is stored without its scope while its expression is being built, and gets its `^`s when
 * the callback that uses it returns ({@link closeCondition}, {@link closeExpression}): the same
 * expression may be used at several depths.
 */
import {ExistsCondition, ExpressionNode, type PropertyRefMap} from '../expressions/ExpressionNode.js';
import {isLinkedInstance} from '../utils/linkedError.js';
import {sharedState} from '../utils/sharedState.js';

/** The step of a path that leaves its callback for the one around it. */
export const OUTER = '^';

/**
 * The scopes being evaluated and where paths start, shared by every copy of core in the process: a
 * select of one copy may hold `Shape.match()` or a path of another.
 */
const {open, parameters, closed, rootOf, writtenIn} = sharedState('@_linked/core', 'queryScopes', () => ({
  /** The roots of the callbacks being evaluated, outermost first. */
  open: [] as object[],
  /** The callbacks' parameters, beside `open`. */
  parameters: [] as unknown[],
  /** The roots whose callback has returned: a path from one belongs to a query that is finished. */
  closed: new WeakSet<object>(),
  /** The root a traced path (its array of segment ids) starts at. */
  rootOf: new WeakMap<readonly string[], object>(),
  /** The callback a quantifier was written in, by its path: what the `^`s in its condition count from. */
  writtenIn: new WeakMap<readonly string[], object>(),
}));

/** On a value that is the root of a scope, or that names its root itself: the root. A symbol, as the query proxies refuse unknown names. */
export const SCOPE_ROOT = Symbol.for('@_linked/core/scopeRoot');

type PathLike = {subject?: PathLike; originalValue?: unknown; [SCOPE_ROOT]?: object};

/** What identifies the callback a query path starts in: its root node's own value. */
export function rootOfPath(path: unknown): object {
  let current = path as PathLike;
  for (;;) {
    const scope = current[SCOPE_ROOT];
    if (scope) return scope;
    if (!current.subject) break;
    current = current.subject;
  }
  const value = current.originalValue;
  return value && typeof value === 'object' ? value : (current as object);
}

/** Evaluate a callback in the scope of `root` (the parameter it is given, or a path from it). */
export function inScopeOf<T>(root: unknown, evaluate: () => T): T {
  const scope = rootOfPath(root);
  open.push(scope);
  parameters.push(root);
  try {
    return evaluate();
  } finally {
    open.pop();
    parameters.pop();
    if (!open.includes(scope)) closed.add(scope);
  }
}

/** The parameter of the callback being evaluated, or undefined outside one. */
export function currentParameter(): unknown {
  return parameters[parameters.length - 1];
}

/** Record that `segmentIds` starts at the root of `path`. */
export function traceFrom<S extends readonly string[]>(segmentIds: S, path: unknown): S {
  rootOf.set(segmentIds, rootOfPath(path));
  return segmentIds;
}

/** Record that the quantifier over `segmentIds` is written in the callback being evaluated. */
export function writtenHere(segmentIds: readonly string[]): void {
  if (open.length > 0) writtenIn.set(segmentIds, open[open.length - 1]);
}

/** How many callbacks out of the one being evaluated `root` is: 0 for its own, or for a path of no callback. */
function distanceTo(root: object | undefined): number {
  if (!root) return 0;
  const at = open.lastIndexOf(root);
  if (at >= 0) return open.length - 1 - at;
  if (open.length > 0 && closed.has(root)) {
    throw new Error(
      'A path of another query is used in this one: its callback has already returned. Use the ' +
        'parameters of this query and of the callbacks around it.',
    );
  }
  return 0;
}

/** How many callbacks out of the one being evaluated a query path starts. */
export function outerDistanceOf(path: unknown): number {
  return distanceTo(rootOfPath(path));
}

const outer = (steps: number, segmentIds: readonly string[]): readonly string[] =>
  steps > 0 ? [...(Array(steps).fill(OUTER) as string[]), ...segmentIds] : segmentIds;

/** An outer path split into how many callbacks out it starts and the path from there. */
export function splitOuterPath(segmentIds: readonly string[]): {steps: number; path: readonly string[]} {
  let steps = 0;
  while (segmentIds[steps] === OUTER) steps++;
  return {steps, path: steps > 0 ? segmentIds.slice(steps) : segmentIds};
}

function mapRefs<E extends ExpressionNode>(node: E, change: (path: readonly string[]) => readonly string[]): E {
  let refs: Map<string, readonly string[]> | undefined;
  for (const [placeholder, path] of node._refs) {
    const changed = change(path);
    if (changed !== path) (refs ??= new Map(node._refs)).set(placeholder, changed);
  }
  return refs ? new (node.constructor as new (ir: E['ir'], refs: PropertyRefMap) => E)(node.ir, refs) : node;
}

/** `node` as the callback being evaluated returns it: paths of the callbacks around it become outer paths. */
export function closeExpression<E extends ExpressionNode>(node: E): E {
  return mapRefs(node, (path) => outer(distanceTo(rootOf.get(path)), path));
}

/** {@link closeExpression} of a condition, quantifiers included. */
export function closeCondition<C extends ExpressionNode | ExistsCondition>(condition: C): C {
  if (!isLinkedInstance(condition, ExistsCondition)) return closeExpression(condition as ExpressionNode) as C;
  const path = condition.pathSegmentIds;
  // A quantifier written further out, and used here: the outer paths of its condition count from there.
  const moved = distanceTo(writtenIn.get(path));
  return new ExistsCondition(
    outer(distanceTo(rootOf.get(path)), path),
    moved > 0 ? shiftOuterPaths(condition.predicate, moved) : condition.predicate,
    condition.negated,
    condition.chain.map(({op, condition: link}) => ({op, condition: closeCondition(link)})),
    condition.memberShapeId,
  ) as ExistsCondition as C;
}

/**
 * `condition`, a quantifier's, with `by` more callbacks between it and what is around it: its paths
 * that leave the quantifier go `by` further out. `depth` counts the quantifiers entered.
 */
export function shiftOuterPaths<C extends ExpressionNode | ExistsCondition>(condition: C, by: number, depth = 1): C {
  const shift = (path: readonly string[]) => (splitOuterPath(path).steps >= depth ? outer(by, path) : path);
  if (!isLinkedInstance(condition, ExistsCondition)) return mapRefs(condition as ExpressionNode, shift) as C;
  return new ExistsCondition(
    shift(condition.pathSegmentIds),
    shiftOuterPaths(condition.predicate, by, depth + 1),
    condition.negated,
    condition.chain.map(({op, condition: link}) => ({op, condition: shiftOuterPaths(link, by, depth)})),
    condition.memberShapeId,
  ) as ExistsCondition as C;
}

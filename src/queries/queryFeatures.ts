/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import {asContextRef} from './QueryContext.js';
import type {IRExpression} from './IntermediateRepresentation.js';
import {extensionOfCall, isQueryExtension, queryExtensionNames, type ExtensionName} from '../extensions/queryExtensions.js';

/**
 * A query feature a store must declare before it is sent a query that uses it
 * (`IDataset.supports`).
 *
 * Only features added after the baseline are listed: a plain select, `.size()` and an
 * aggregate comparison in a where clause need nothing, so a store written before this list
 * existed keeps answering everything it answered before.
 *
 * - `groupBy`: a grouped select (`.groupBy(…)`, with its `having` and group ordering);
 * - `min` / `max`: `.min()` / `.max()`;
 * - `shapelessDelete`: a delete by ids with no shape (`Shape.delete(ids)` on the base class,
 *   IR kind `delete_shapeless`). A store that predates it would not know the IR kind; one that
 *   lowered it as a typed delete would delete nothing or the wrong thing.
 * - `triplesPattern`: a triples read that fixes the predicate or the object
 *   (`TriplesBuilder.toNode`, `withPredicate`; `TriplesQuery.predicate`, `.object`). A store that
 *   predates them would drop the fields and answer a graph or subject read: every triple of the
 *   graphs instead of the matching ones.
 * - `ask`: an ask query answered natively (`ASK WHERE { … }`). Unlike the others, a dataset
 *   without it is still asked: the dispatch sends the ask's pattern as a select of ids with
 *   `LIMIT 1` (`resolveRead`), and refuses only a shapeless ask, which has no select to write.
 * - `triples`: a triples read (`TriplesBuilder`, `NamedGraph.readContent`; plain data,
 *   `kind: 'triples'`). There is no shape to answer it with a select instead, so a dataset
 *   without it is refused.
 * - `triplesTerms`: a terms read (`TriplesBuilder.whichExist()`, `kind: 'triples_terms'`), which
 *   also needs `triplesPattern`.
 * - `transactions`: not a feature a query uses but one a dataset has: it holds store
 *   transactions (`beginTransaction`, `commit`, `rollback`, and a txId on every query; see
 *   `utils/Transaction.ts`). A query that carries a txId needs it. It is not in
 *   {@link ALL_QUERY_FEATURES}, so a store that lists those (as `SparqlDataset` does) does not
 *   claim it, and a DSL-JSON `requires` naming it is refused.
 * - `sharedNodes`: fields of a select named with `.as('x')` that end at the same node
 *   (`IRSelectQuery.shared`).
 * - the name of a query extension (`geo`): a query calls one of its functions or aggregates (see
 *   `extensions/queryExtensions.ts`). Not in {@link ALL_QUERY_FEATURES} either: a store that
 *   answers the extension declares it, as it declares `transactions`.
 *
 * Counting is baseline: every count (`.size()`, `.countDistinct()`, `Expr.count()`) is an
 * `aggregate_expr` named `count`, and a count always counts distinct values (see
 * `IRAggregateExpression`).
 *
 * Why a declared list rather than a new query kind: a grouped select still answers rows, so a
 * store that ignored the grouping would answer *something* — ungrouped rows — and nothing
 * downstream could tell. A store that does not declare a feature is refused before it is asked.
 */
export type QueryFeature =
  | 'groupBy'
  | 'min'
  | 'max'
  | 'shapelessDelete'
  | 'triplesPattern'
  | 'transactions'
  | 'ask'
  | 'triples'
  | 'triplesTerms'
  | 'sharedNodes'
  | ExtensionName;

/** Every query feature this build of core can express (what a SPARQL store supports); not `transactions`. */
export const ALL_QUERY_FEATURES: readonly QueryFeature[] = Object.freeze([
  'groupBy',
  'min',
  'max',
  'shapelessDelete',
  'triplesPattern',
  'ask',
  'triples',
  'triplesTerms',
  'sharedNodes',
] as QueryFeature[]);

const KNOWN = new Set<string>(ALL_QUERY_FEATURES);

/**
 * The features a set of expression trees uses, plus `groupBy` when the query is grouped.
 * The one place features are derived: the builder calls it on its expressions before dispatch
 * (without lowering), and lowering calls it on the IR it produced, so the two cannot disagree.
 */
export function featuresOfExpressions(
  expressions: readonly (IRExpression | undefined)[],
  grouped = false,
): QueryFeature[] {
  const found = new Set<string>();
  const extensions = new Set<string>();
  const seen = new Set<object>();
  if (grouped) found.add('groupBy');
  const visit = (expr: unknown): void => {
    if (!expr || typeof expr !== 'object' || seen.has(expr)) return;
    seen.add(expr);
    // The data of a write may hold a query context: no expression, and its proxy refuses to be read as one.
    if (asContextRef(expr)) return;
    if (Array.isArray(expr)) {
      expr.forEach(visit);
      return;
    }
    const node = expr as {kind?: string; name?: string};
    if (node.kind === 'aggregate_expr') {
      if (node.name === 'min') found.add('min');
      else if (node.name === 'max') found.add('max');
    }
    if ((node.kind === 'function_expr' || node.kind === 'aggregate_expr') && typeof node.name === 'string') {
      const extension = extensionOfCall(node.name);
      if (extension) extensions.add(extension);
    }
    for (const value of Object.values(expr as Record<string, unknown>)) {
      if (value && typeof value === 'object') visit(value);
    }
  };
  expressions.forEach(visit);
  return [...ALL_QUERY_FEATURES.filter((f) => found.has(f)), ...([...extensions].sort() as QueryFeature[])];
}

/**
 * The extensions a mutation's parts (its where, its data) call. Mutations need no other feature
 * of an expression, and a process without extensions has none to look for.
 */
export function extensionFeaturesOf(...parts: unknown[]): QueryFeature[] {
  if (queryExtensionNames().length === 0) return [];
  return featuresOfExpressions(parts as IRExpression[]).filter((f) => !KNOWN.has(f));
}

/**
 * The `requires` of a count, an ask or a write: the extensions it calls, or no member at all. What
 * else it needs a reader sees from its `op`.
 */
export function extensionRequires(features: readonly QueryFeature[]): {requires?: QueryFeature[]} {
  const requires = features.filter((f) => !KNOWN.has(f));
  return requires.length > 0 ? {requires} : {};
}

/** The parts of a read's raw input that hold expressions (`toRawInput()` of a select, count or ask). */
type ReadParts = {
  entries?: readonly {
    expressionNode?: unknown;
    scopedFilter?: unknown;
    sharedAs?: string;
    subSelect?: {entries: ReadParts['entries']};
    preloadSubSelect?: {entries: ReadParts['entries']};
  }[];
  where?: unknown;
  minusEntries?: readonly {where?: unknown}[];
  sortBy?: {keys: readonly {expression?: unknown; where?: unknown}[]};
};

/**
 * The extensions a read calls anywhere: its fields at any depth with their filters, its where, its
 * minus and its sort. `raw` is built only when the process has extensions; when building it throws,
 * the error is the query's and surfaces when the dataset lowers it (see `SelectBuilder.requiredFeatures`).
 */
export function extensionFeaturesOfRead(raw: () => object): QueryFeature[] {
  if (queryExtensionNames().length === 0) return [];
  let input: ReadParts;
  try {
    input = raw() as ReadParts;
  } catch {
    return [];
  }
  const parts: unknown[] = [input.where, ...(input.minusEntries ?? []).map((m) => m.where)];
  for (const key of input.sortBy?.keys ?? []) parts.push(key.expression, key.where);
  const collect = (entries: ReadParts['entries']) => {
    for (const entry of entries ?? []) {
      parts.push(entry.expressionNode, entry.scopedFilter);
      collect(entry.subSelect?.entries);
      collect(entry.preloadSubSelect?.entries);
    }
  };
  collect(input.entries);
  return extensionFeaturesOf(...parts);
}

/** Whether a field at any depth is named with `.as('x')`. */
export function sharesNodes(entries: ReadParts['entries']): boolean {
  return (entries ?? []).some(
    (e) => e.sharedAs !== undefined || sharesNodes(e.subSelect?.entries) || sharesNodes(e.preloadSubSelect?.entries),
  );
}

/** The names two or more fields share (`.as('x')` on both), at any depth. */
export function sharedNodeNames(entries: ReadParts['entries']): string[] {
  const seen = new Set<string>();
  const shared = new Set<string>();
  const visit = (list: ReadParts['entries']): void => {
    for (const {sharedAs, subSelect, preloadSubSelect} of list ?? []) {
      if (sharedAs !== undefined) (seen.has(sharedAs) ? shared : seen).add(sharedAs);
      visit(subSelect?.entries);
      visit(preloadSubSelect?.entries);
    }
  };
  visit(entries);
  return [...shared];
}

/** `features` with those of `more` it does not have. */
export function mergeFeatures(features: QueryFeature[], more: QueryFeature[]): QueryFeature[] {
  return [...features, ...more.filter((f) => !features.includes(f))];
}

/**
 * Check a `requires` list read from the wire: every entry must be a feature this build knows.
 * An unknown one is a feature of a newer core that this one would silently drop, so it throws.
 */
export function parseRequires(value: unknown): QueryFeature[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`DSL-JSON "requires" must be an array of feature names, got ${typeof value}.`);
  }
  for (const entry of value) {
    if (typeof entry !== 'string' || (!KNOWN.has(entry) && !isQueryExtension(entry))) {
      throw new Error(
        `DSL-JSON query requires the feature ${JSON.stringify(entry)}, which this build of ` +
        `@_linked/core does not know (it knows: ${[...ALL_QUERY_FEATURES, ...queryExtensionNames()].join(', ')}). ` +
        'It was written by a newer version, or needs a query extension this process did not import; ' +
        'answering it here would drop that part of the query.',
      );
    }
  }
  return value as QueryFeature[];
}

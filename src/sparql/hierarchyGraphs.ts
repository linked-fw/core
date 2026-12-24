/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Chains of `rdfs:subClassOf` that go from one of `SparqlOptions.hierarchyGraphs` into another. A
 * property path stays within one graph, so a class check alone would miss `A` below `C` when the
 * default graph says `A ⊑ B` and a named graph `B ⊑ C`.
 *
 * Before a query with a class check on `C` is sent, `SparqlDataset` asks for the classes below `C`
 * where a chain enters another graph (here `B`) and hands them to the generator
 * (`SparqlOptions.chainClasses`): the check then follows the path to `C` or to any of them. Only
 * those are listed, not every class below `C`: mostly none, and the query stays as short, and as
 * fast, as one over a single graph whatever the size of the hierarchy.
 *
 * The answer is kept per dataset and class for {@link CHAIN_CLASSES_MAX_AGE_MS}, and dropped by an
 * update of this process that may change the hierarchy.
 */
import {rdfs} from '../ontologies/rdfs.js';
import {sharedState} from '../utils/sharedState.js';
import {assertSafeIri} from './sparqlUtils.js';

/** An answer older than this is asked again, for writes of another process (30 seconds). */
export const CHAIN_CLASSES_MAX_AGE_MS = 30_000;

type Entry = {classes: Promise<readonly string[]>; at: number};

/** Shared by every copy of core in the process, as the graph registry's cache is. */
const datasets = sharedState('@_linked/core', 'hierarchyGraphs', () => new Map<string, Map<string, Entry>>());

const SUB_CLASS = `<${rdfs.subClassOf.id}>`;

/**
 * The classes below `classes` that one of `graphs` puts below one of them and where another of
 * `graphs` goes on. A subclass both graphs state is no such place: the first follows it itself.
 */
export function chainClassesQuery(classes: readonly string[], graphs: readonly string[]): string {
  [...classes, ...graphs].forEach(assertSafeIri);
  const arms = graphs.flatMap((from) =>
    graphs
      .filter((to) => to !== from)
      .map(
        (to) =>
          `{ GRAPH <${from}> { ?c ${SUB_CLASS}+ ?above } GRAPH <${to}> { ?below ${SUB_CLASS} ?c } ` +
          `FILTER NOT EXISTS { GRAPH <${from}> { ?below ${SUB_CLASS} ?c } } }`,
      ),
  );
  return `SELECT DISTINCT ?c WHERE { VALUES ?above { ${classes.map((c) => `<${c}>`).join(' ')} } ${arms.join(' UNION ')} }`;
}

/** Every class below `target` where a chain enters another graph; `ask` sends a query and answers its `?c`. */
export async function findChainClasses(
  target: string,
  graphs: readonly string[],
  ask: (sparql: string) => Promise<string[]>,
): Promise<string[]> {
  const known = new Set([target]);
  for (let next = [target]; next.length > 0; ) {
    const found = await ask(chainClassesQuery(next, graphs));
    next = [...new Set(found)].filter((c) => !known.has(c));
    next.forEach((c) => known.add(c));
  }
  known.delete(target);
  return [...known].sort();
}

/** {@link findChainClasses} from the cache of the dataset `key`, or by `load`. */
export function cachedChainClasses(key: string, target: string, load: () => Promise<string[]>): Promise<readonly string[]> {
  let dataset = datasets.get(key);
  if (!dataset) datasets.set(key, (dataset = new Map()));
  const entries = dataset;
  const entry = entries.get(target);
  if (entry && Date.now() - entry.at <= CHAIN_CLASSES_MAX_AGE_MS) return entry.classes;
  const loaded: Entry = {classes: load(), at: Date.now()};
  entries.set(target, loaded);
  loaded.classes.catch(() => {
    if (entries.get(target) === loaded) entries.delete(target);
  });
  return loaded.classes;
}

/** Ask again for the dataset `key`: its hierarchy may have changed. */
export function invalidateChainClasses(key: string): void {
  // A load that runs keeps the map it began with, so it is not stored after this.
  datasets.delete(key);
}

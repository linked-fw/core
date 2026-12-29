/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {catalogOf} from '../utils/ShapeClass.js';
import {contextNamesIn, fillKnownQueryContexts} from './ContextRef.js';
import {fromJSON, type QueryJSON} from './fromJSON.js';
import {anyContextKnown} from './QueryContext.js';

type BuiltQuery = {__queryKind?: string; _into?: string; toJSON(): QueryJSON};

/** The queries made here: they are not filled in again by a router on their way. */
const filled = new WeakSet<object>();

/**
 * @internal `query` with the query contexts filled in that this process has a value for: what a store is
 * given. The query itself keeps its references, for the next time it runs. Undefined when it stays as it is.
 * (In an object: a promise of a builder would run it.)
 */
export function withKnownContexts<Q extends object>(query: Q): Promise<{query: Q}> | undefined {
  if (!anyContextKnown() || filled.has(query)) return undefined;
  const {__queryKind, _into: graph} = query as BuiltQuery;
  if (typeof __queryKind !== 'string') return undefined; // a read of triples has no contexts
  let json: QueryJSON;
  try {
    // Without its `.into()` graph, which is no part of the JSON.
    json = (graph === undefined ? query as BuiltQuery : Object.create(query, {_into: {value: undefined}}) as BuiltQuery).toJSON();
  } catch {
    return undefined; // one that is not valid: the store says why
  }
  if (contextNamesIn(json).size === 0) return undefined;
  return fillKnownQueryContexts(json).then((known) => {
    const built = fromJSON(known, {catalog: catalogOf(query)}) as {into?(graph: string): object};
    const result = graph === undefined ? built : built.into!(graph);
    filled.add(result);
    return {query: result as Q};
  });
}

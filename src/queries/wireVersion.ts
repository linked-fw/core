/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Current DSL-JSON wire-format version, stamped onto every `toJSON` envelope as `v`.
 *
 * 1.5: `txId` on every query envelope, the store transaction it runs in (see
 * `queries/transactionQuery.ts`).
 * 1.6: the `$type` path segment, a node's `rdf:type` values (`$type()` in the select DSL).
 * 1.7: `sortBy` entries for a computed expression (`{value, direction}`) and a filtered path
 * (`{path: {direction, where, whereIndex}}`); a quantifier as the condition of another
 * (`{"friends.some": {"$type": …}}`).
 * 1.8: a quantifier key carries its relation's cast (`pets.as(Dog).some`); condition and `sortBy`
 * paths carry `as(X)` casts as fields do; a `sortBy` filter on any relation segment of its path.
 * 1.9: a triples read lists `objects` or `predicates` (a terms read:
 * which of the listed terms occur).
 * 1.10: a terms read is `kind: 'triples_terms'` (a `kind: 'triples'` with `objects` or
 * `predicates` is refused); every read goes to `readQuery`.
 * 1.11: `^.name`, a path of the scope around a condition, filter or nested select (one `^` per
 * scope); the `match(Shape)` path segment, every node of a shape; `sharedAs` on a field (feature
 * `sharedNodes`); literals with their datatype (`{"@value", "@type"}`) and the functions and
 * aggregates of query extensions (features named after the extension).
 * 1.12: a path of any length from a query context, `{"@ctx", "@path"}`, or from a node by its IRI,
 * `{"@id", "@path"}`; a quantifier over such a relation (`["some", {"@ctx", "@path"}, condition]`).
 * Such a node is read as an instance of the shape the path starts at.
 * 1.13: `{"@ctx"}` among the `subjects` of a read and the nodes of `@remove`, for a context whose value
 * only the server knows (`defineServerContext`).
 */
export const WIRE_VERSION = '1.13';

/**
 * Validate an incoming envelope's `v`. A missing `v` is tolerated (pre-versioned /
 * assumed current). A different MAJOR version is rejected — the structures may differ.
 */
export function assertWireVersion(v: unknown): void {
  if (v === undefined || v === null) return;
  const incomingMajor = String(v).split('.')[0];
  const ourMajor = WIRE_VERSION.split('.')[0];
  if (incomingMajor !== ourMajor) {
    throw new Error(
      `Unsupported DSL-JSON wire version "${v}". This build speaks ${WIRE_VERSION}.`,
    );
  }
}

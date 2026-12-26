---
date: 2026-12-26
summary: >
  Follow-ups to report 126: a read of an empty list of targets, commits without a clear answer, a
  minCount above an inherited maxCount, computed updates without a result, paths as conditions and as
  arguments of `Expr` functions, casts, and `requires` on every envelope. Released as a minor version.
packages: [core]
---

# 128 — Follow-ups to the DSL-JSON fixes

The numbers in brackets are those of `docs/backlog/121-dsl-json-encoder-findings.md`, which comes with the wire
contract. Each change has a test that fails without it, but for 112, whose test holds what 5.1 changed.

## What changed

### `forAll([])` reads nobody (109)

The wire form is `"subjects": [], "nullSubject": true`. Neither member is new. An older `fromJSON` read
`"subjects": []` alone as everyone, since it looked at the length, and `nullSubject` as `.for(null)`, nobody. So an
older reader of the new form never reads everyone. Its select answers `null` instead of `[]`; a count is 0 and an
ask false there as well. A reader from now on takes an empty `subjects` as nobody with or without `nullSubject`.
`.one()` after it answers `null`. Such a query is answered before any store is asked, also in a transaction, and a
live query of it depends on nothing.

### A write to everyone takes no list

`update(…).forAll(ids)` from untyped code ignored the list and wrote every instance, and an envelope with
`"subjects"` was read so too. Now that an empty list means nobody on a read, that is worse than before. Any
argument of `forAll()`, `all()` and `deleteAll()` is refused, `undefined` included, and so is `subjects` on an update,
upsert or delete envelope, `null` included. The error names `.for(id)`, `.where(…)` or `.delete(ids)`.

### A commit without a clear answer is `unknown` (89), and a kept write is `failed` (101)

`isOutcomeUnknown(err)` (`src/utils/outcomeUnknown.ts`) holds the rule, and follows `cause`. It reads the
`status`, `url` and `detail` that the errors of `RemoteDataset` have already, so `@_linked/server` needs no change. A store
of another kind sets `outcomeUnknown` on its error. A 501 is a refusal also without the server's words: there is no such
method, so nothing ran.

| Case | `tx.state` |
|---|---|
| Refused, nothing kept | `rolledBack` |
| No clear answer, nothing committed before | `unknown` |
| No clear answer or refused, after another store had committed | `failed`; the error names both stores and answers `isOutcomeUnknown` |
| A store without transactions ran a write, then a rollback, a failed query or a failed commit | `failed` |
| A write in a store without transactions got no clear answer, and nothing else was kept | `unknown` |

The stores that have not committed are rolled back in each case, the unclear one too: a server that still holds the
transaction drops it then, and one that committed it ignores the call. That call proves nothing, so the state
stays `unknown`. A later `rollback()` is a no-op; a query or a `commit()` throws `TransactionEndedError`, which says that
the outcome is not known. The writes of the unclear store are reported to the dispatch listeners with
`outcomeUnknown: true`: a live query that fetches once too often is right, one that does not may stay wrong.
So is a write without a clear answer in a store without transactions, with an undefined `result`. A live query also
fetches again after such a write outside a transaction.

An error alone does not tell whether it was a read or a write, or whether it was rolled back. So the transaction and the
dispatch state it on the error (`outcomeUnknown`, not enumerable): false for a query that was lost in a store
transaction, true for a write outside one and for a commit. `LinkedStorage.transaction` states false on any other error
when all was rolled back. A write that `fn` sends by a method of the store itself, not by `exec`, is not
seen, and a frozen error cannot be marked.

### A `minCount` above an inherited `maxCount` is refused

This is the reverse of "Disallowing a required property" in report 126 and shares its code (`overrideWidenings`).
A decorated shape throws, one known only as data warns, and `checkShapeHierarchy` reports both.

### A computed update without a result keeps the old value (34)

The old value and what it owns are matched after the `BIND`, in an `OPTIONAL` with
`FILTER(!BOUND(?drop_x) || !sameTerm(?drop_x, ?computed_x))`. Without a result `sameTerm` is an error, so nothing is dropped. A
value that is computed as itself stays too; its owned nodes were deleted while the link stayed. When the
expression reads the property it writes, each old value goes by its own result; the dropped value is then bound from the
one that was read (`BIND(IF(BOUND(?computed_x), ?old_x, ?computed_x) AS ?drop_x)`). On a multi-valued path one result
is enough to replace the old value.

Compared with a plain JavaScript reference over some 13,000 generated updates on oxigraph, and 1,500 on Jena:
own, linked and context values, by id, `where` and `forAll`, on stores with shape graphs. Two differ, on data where one node
is spread over several graphs, and they differed before (item 16 of report 126). The time on 20,000 nodes is
unchanged within the noise. `InMemoryDataset` refuses computed values; it now does so before it writes the other
fields.

Matching the dropped value a second time cost the square of the number of values. Bound from the value read it is
as fast as before this change, on one node with 4,000 values 28 ms on oxigraph and 85 on Jena, where the second match took 1,780
and 4,907. Two such fields in one update still multiply, as they always did: 400 values each take 406 and 661 ms. A
property that owns its values, or holds blank ones, keeps the second match, since what they hold goes with them.

### A path as an argument of an `Expr` function was read of every node

Found on the way, and wrong since 5.1.0. Since then a bare path is accepted there, but its reference to the query's node was
lost: `Expr.concat(p.name, p.hobby)` read `?any <name> ?x`. An update wrote the values of other nodes.
Before 5.1 the path was refused. It is released on its own (#457), as a patch.

### A path as a condition (111)

A boolean property is one everywhere: alone, in `and`, `or`, `not` and in a quantifier. What core knows to be no boolean is
refused: a relation, a node, a text, and a property with another stated datatype. A literal property that states no
datatype is taken as a part of `and`, `or` and `not`, and refused alone in a callback, both as before: `p.friends.where((f) => f.name)`
is a mistake worth catching. An envelope with `["and", {"@path": …}]` of such a property is still read, since taking back a
negation writes it. A missing value is
not true: `p.flag` leaves the node out and `p.flag.not()` finds it, also inside `and(…).not()`. On the wire it stays
`["and", {"@path": "flag"}]` and `["not", {"@path": "flag"}]`.

### Small ones

- A filtered relation with a name and no fields is answered under its name (112). A test holds it now.
- `as(Shape)` always answers a new path, so a cast to the same shape works, and one behind a set does not crash (113).
- The rows of a select on a shape catalog are read with that catalog (120).
- `requires` names the extensions a count, an ask, an update, an upsert and a delete call (118). A reader without the
  extension refused the call already; now it can tell from the envelope alone.

## Decisions

| Decision | Instead of | Why |
|---|---|---|
| `"subjects": []` with `nullSubject` | `"subjects": []` alone | An older reader took that for everyone |
| `failed` when one store committed and another is unclear | `unknown` | Something was kept for certain; the error tells the rest |
| Status and body decide, with a flag to override | A flag only | The errors of `RemoteDataset` have what is needed |
| A literal property without a datatype is taken as a part | Refuse it | It may be a flag, and code that uses one works today |
| Two computed fields still multiply their values | A `UNION` with a branch for each | A branch cannot see the node of a `where` update, so it would match every node |
| `requires` without a new wire version | 1.12 | A reader that ignores it refuses the call by its name |

## Left

- The server side of 114 and 115 (`RemoteDataset` lists neither `sharedNodes` nor an extension; the `JSONWriter` of
  `@_linked/server-utils` writes a `TypedLiteral` as a plain object).
- 116, 117 and 119 stay on the backlog, with the open items of report 126.
- An owned relation with several values, computed to several nodes of which some are the old ones, still loses what
  those old nodes hold.

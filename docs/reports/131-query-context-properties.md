---
summary: Paths of any length on a query context (part 1 of plan 130) - what was built, the decisions, what a data server has to check, and what is open.
packages: [core]
---

# 131 — Paths of a query context

Part 1 of [plan 130](../plans/130-server-query-contexts.md). How to use it: README, "Query context". The JSON: `documentation/dsl-json.md`, "Context references", and the contract's SPEC, section 15.

| Written | JSON |
| --- | --- |
| `p.name.equals(getQueryContext('user', Person).bestFriend.name)` | `{"name":{"@ctx":"user","@path":"bestFriend.name"}}` |
| `user.friends.some(f => f.name.equals('Moa'))` | `["some",{"@ctx":"user","@path":"friends"},{"name":"Moa"}]` |
| `user.friends.size()` | `["count",{"@ctx":"user","@path":"friends"}]` |
| `fillQueryContexts(json)` | `{"@id":"<iri>","@path":"bestFriend.name"}`; a target becomes the IRI as text |

## Decisions

1. **A context is the first step of an ordinary path**, not an expression of its own. The step is a property id made from the shape and the node; lowering turns it into a `traverse` with `node` and `shape`, and the SPARQL is `<iri> rdf:type <class>` with the rest of the path below it. So conditions, fields, counts, quantifiers and writes read longer paths with the code they had, and `context_property_expr` is gone.
2. **The node has to be an instance of the shape**, as with `.for(id)`. If it is not, its values are missing, also in a negation, for a cast and for a count. Later steps follow the rule of every path: the link is followed and the type at its end is not asked for; a cast on the way only says on which shape the next property is read.
3. **Quantifiers have an array form**, since the path of a context is an object and cannot be a key.
4. **Wire version 1.12, without `requires`.** A new form needs a new minor version (SPEC 34). A 1.11 reader drops the path of `{"@id","@path"}` in silence; there are no old servers to protect.
5. **A target takes no path.** `subject`, `targetId` and `ids` name nodes.
6. **`fillQueryContexts` asks `resolve` for each name.** An id fills it in, `KEEP_CONTEXT` leaves it, anything else is an `UnresolvedContextError`.
7. **On a store with shape graphs** a context's type and values are read in the graphs routed for its shape, each value in a graph of its own.
8. **In `having`** what a condition reads of a context stands in an `EXISTS` beside the groups, so a group is never split by its values. One of several is enough and a negation asks that none fits, as in `where`; a negation inside a condition is computed first, as a value of the group. A context property is no group key, and a field that reads one is an aggregate.

9. **The IRI of a context stands in each triple from the start.** `VariableRegistry.term` gives it for the alias of the step; nothing is replaced afterwards. A known node without an IRI is an error, and so is a plan in which its alias is left as a variable (`withoutFreeNodes`): that variable would match every node, in a delete too. The JSON reader refuses an empty id in every place.
10. **An inverse path is read where it is stored**, with its members, also when a write starts it at a context in another graph and the members are in the written one.
11. **A context behaves as the node it stands for.** Paths are shared by node, not by name: two contexts with one node read one path, as `p.nicks` used twice does (backlog 121, 102). Filling in loses the names, so by name a query would mean something else in process than in a server, also in a delete.
12. **A selected property without a name answers as `expr`**: under its own label it would clash with the node's. The types say the same.

## For a data server that checks access

`matchedShapeOf(id)` and `knownNodeStepOf(id)?.shape` give the shape of a step, `LinkedStorage.getDatasetForShape`, `getDatasetForQuery` and `getDatasetForRecordClass` the store.

The lowered query says what is read. Every `traverse` with a `node` has the `shape` that node is read as, and each step after it and each `property_expr` has the id of a property shape. A cast in the middle of a path shows only as the property that is read on it, which is declared by that shape or one above it. A check has to look at both: every `shape`, and the declaring shape and value shape of every property, also inside `exists_expr` and in the traversals of a write.

## Open

- `RemoteDataset` of `@_linked/server` still refuses a path of a context before sending; the recorded `store.contexts/path*` cases show that. It can use `fillQueryContexts` once its server reads 1.12.
- `InMemoryDataset` reads one property of a context, not more, as it does for the queried node.
- A create or upsert takes no computed value, so no path of a context either.
- The live Fuseki tests were not run (no Docker). The answers were checked on Oxigraph, and generated conditions in reads and writes, with and without shape graphs, against JavaScript (`context-conditions-against-javascript.test.ts`).

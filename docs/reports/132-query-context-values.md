---
summary: Query contexts filled in wherever their value is known (part 2 of plan 130, the core side) - the design, what a host calls, and what is open.
packages: [core]
---

# 132 — Where a query context gets its value

The core side of part 2 of [plan 130](../plans/130-query-contexts.md). How to use it: README, "Query context". The JSON: SPEC, section 15.

## Design

1. **Filled in at the dispatch.** Every query passes `resolveRead`, or the write methods of the instrumented dispatch, on its way to a store. There `withKnownContexts` makes a copy of it, through its JSON, with the contexts filled in that have a value here. The query itself keeps its references. So lowering has no async code, a store gets ids or names that are open, and stores that exist already work.
2. **The last stop is `lower()`.** A store that runs the query lowers it before any request, and that throws for an open name. A store that passes the query on does not lower. Nothing has to be declared.
3. **A function is asked once per query and name.** Nothing is kept: an answer kept for longer would need a rule for who may see it. A function that waits for a query with its own context never ends. That cannot be told from many slow callers without async storage, so nothing fails: 10,000 under way give one warning. A function that answers a context with a function asks that one too; a circle of those is an error.
4. **Values of one piece of work** are in a `WeakMap` on the object the host gives. A plain node of the process counts as nobody there. That one rule holds for lowering too, so a receiver that forgets to fill a query in does not run it as somebody else.
5. **`null` ends, `undefined` travels.** Nobody and not known are two things: a query of a signed-out visitor that a backend sent on by name would be answered for the backend's own account. A plain node of the process is nobody in a piece of work, for the same reason.
6. **Always by reference.** Every context in every place keeps the reference until the query runs. A builder kept over requests used to write to the node of the first. This is wire 1.13: `subjects` and `@remove` held ids only.
7. **`fillQueryContexts` is as released in 5.5.0**: not async, asks no functions. `KEEP_CONTEXT` belongs to it.

## Live queries

- A context without a value is keyed by its name, and the query is sent. When the last stop refuses it, an instance about that node is `pending`.
- What a query reads and a write touches is found with one node that stands in for every unknown one. A write to it counts as one to any node. A write by id reaches the instances about an unknown node whose answer has no id.

## What a host calls

At boot: `scopeQueryContexts(() => the running work)`, and `setQueryContext(name, function, shape)` by the app.

For a query it receives, inside that work: `await fillReceivedQueryContexts(json)`, `fromJSON`, the access check, the store.

| Error | Answer |
| --- | --- |
| `UnresolvedContextError` | a select: `null`. Anything else: an error the sender makes an `UnresolvedContextError` again |
| `InvalidQueryJSONError` | 400. `fromJSON` throws it too, for a target or node that is none |
| any other | 500: the function failed, or answered no node or no absolute IRI |

A store that passes queries on sends `await fillKnownQueryContexts(query.toJSON())`.

## Open

- `undefined` where an app means nobody (`setQueryContext('user', session?.user, Person)`) sends the query on. The README says so.
- A backend that never set the name at all sends its own queries on too, and the next one sees only the token of the backend.
- A sender can use every name that has a function or a value in the running work, also one meant for the app's own use. It learns that node's id. Keep such values out of query contexts.
- `store.readQuery(query)` called directly, without `exec`, asks no functions. A store that runs the query refuses the name. One that sends queries on has to call `fillKnownQueryContexts` itself: otherwise it sends a name that is nobody here, and the receiver answers for whoever it knows.
- The live Fuseki tests were not run (no Docker). The answers were checked on Oxigraph.
- The server side.

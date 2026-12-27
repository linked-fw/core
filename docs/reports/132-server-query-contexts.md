---
summary: Query contexts whose value the server knows (part 2 of plan 130, the core side) - the design, what a server calls and in which order, and what is open.
packages: [core]
---

# 132 — Server query contexts

The core side of part 2 of [plan 130](../plans/130-server-query-contexts.md). How to use it: README, "Query context". The JSON: SPEC, section 15, "Server contexts".

## Design

A process keeps, per name, the shape and maybe a provider (`queries/serverContext.ts`; the state is shared by copies of core). Per request it keeps values, answers and answers under way, in a `WeakMap` on the request object.

1. **Loaded before, read as always.** `loadServerContexts(query)` runs at the two points every query passes on its way to a store: `resolveRead`, and the write methods of the instrumented dispatch. It asks the providers of the names in the query. After that a server context has an id like any other, so lowering has no async code and no new cases. Without a provider in the process nothing is awaited.
2. **Core runs the provider once per request**, not the server. The server only says which request is running (`scopeQueryContexts`). So a store that is called on the server itself, and a query that arrives, share one answer. The promise is kept too: queries at the same time ask once, and a provider that failed is not asked again.
3. **One hook for both kinds of context.** `setQueryContext` in a request writes to the same per-request map. It does not tell the listeners, which belong to the process.
4. **Always by reference.** `defineServerContext` never gives the value itself, so a constant of a module is right in every request. The same now holds for every context in every place: `.for`, `.forAll` and `{remove}` keep the reference as conditions do, and it is resolved when the query runs. A builder kept over requests used to write to the node of the first.
5. **Wire 1.13.** `subjects` and `@remove` held ids only, and hold `{"@ctx"}` too.
6. **What is set never stands in for what a provider answers.** The two are kept apart, so a name that a request set before it was defined has only the provider's value. `setQueryContext` stores a node of its own, never the object it was given.

## Live queries

- The key of an instance has the name in place of the id. `refreshServerContexts()` drops the data of every instance that uses a server context, and ignores answers under way.
- What a query reads and a write touches is found with a node that stands in for the context. A write to a server context counts as one to an unknown node. A write by id reaches the instances about a server context whose answer has no id.
- In a server a live query on a value of a request is refused: its answer would be shared by requests.

## What a server calls

At boot: `scopeQueryContexts(() => the running request)`, then the app's `provideServerContext`.

For a query it receives, inside the request: `await fillServerContexts(json)`, `fromJSON`, the access check, the store.

| Error of `fillServerContexts` | Answer |
| --- | --- |
| `UnknownServerContextError` | 400 |
| `UnresolvedContextError` | a select: `null`. Anything else: an error the client makes an `UnresolvedContextError` again |
| `InvalidQueryJSONError` | 400. `fromJSON` throws it too, for a target or node that is none; its other refusals are plain errors |
| `ServerContextProviderError` (`contextName`, `cause`) | 500: the provider failed, or answered no node or no absolute IRI |
| any other | 500: `scopeQueryContexts` was not called |

In the store that sends (`RemoteDataset`): `fillQueryContexts(query.toJSON())` and nothing else. After a login within a request: `refreshServerContexts()`.

## Open

- A provider that waits for a query on its own context waits for itself. Core cannot tell such a query from another of the request without async storage, so this is a line in the README. It is asked once, not again and again.
- `store.readQuery(query)` called directly, without `exec`, does not load the values: it is an `UnresolvedContextError`, never a wrong answer.
- The live Fuseki tests were not run (no Docker). The answers were checked on Oxigraph.
- The server side, and contexts that hold a text, number or date.

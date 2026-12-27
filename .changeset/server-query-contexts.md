---
"@_linked/core": minor
---

Query contexts whose value the server knows, such as who is signed in.

```ts
export const currentUser = defineServerContext('currentUser', Person);              // shared code
provideServerContext(currentUser, (request) => request.session?.userIri);           // server
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(currentUser)));
```

- `defineServerContext(name, shape)`: the client sends the name, a process with a provider fills it in. `setQueryContext` refuses the name.
- `provideServerContext(context, provider)`: runs at most once per request, may be async. Without a value a select gives `null`; a count, an ask and a write are an `UnresolvedContextError`.
- `refreshServerContexts()`: the login changed. Live queries that use a server context drop their data and run again.
- For a server: `scopeQueryContexts(currentRequest)` gives each request its own contexts, so that `setQueryContext` in a request holds for that request only, and `fillServerContexts(json)` fills in a query that was received. A name without a provider is an `UnknownServerContextError`, malformed JSON an `InvalidQueryJSONError`, a provider that fails a `ServerContextProviderError`. `contextNamesIn(json)` lists the contexts of a query.
- `fillQueryContexts(json)` leaves a server context without a provider as it is.
- Wire version 1.13: `{"@ctx"}` among `subjects` and in `@remove`. Upgrade servers first.

A server context is not an access rule: a client can send another id.

Changed

- A query context is resolved when the query runs, in every place. `.for(getQueryContext('user'))` and `.forAll([…])` took the id at the call when the context had a value, so a query that was kept read or wrote the node of an earlier user. They keep the reference now, in the JSON too, as does `{remove}`. For the id of this moment, pass `getQueryContext('user').id`.
- `.forAll([context])` and `{remove: [context]}` can be written as JSON while the context has no value. Running them is as before.
- `setQueryContext(name, value)` no longer writes on `value`. Given another context, it gave that one its own name, so that both meant the last.
- `TriplesBuilder.forNode` and the like refuse a query context: they would keep its id. Pass `{id: context.id}`.
- A live query in a server on a context that `setQueryContext` set in a request is refused as a subject too.

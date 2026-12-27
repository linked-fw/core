---
"@_linked/core": minor
---

Query contexts whose value the server knows, such as who is signed in.

```ts
export const currentUser = defineServerContext('currentUser', Person);              // shared code
provideServerContext(currentUser, (request) => request.session?.userId);            // server
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(currentUser)));
```

- `defineServerContext(name, shape)`: the client sends the name, a process with a provider fills it in. `setQueryContext` refuses the name.
- `provideServerContext(context, provider)`: runs at most once per request, may be async. Without a value a select gives `null`; a count, an ask and a write are an `UnresolvedContextError`.
- `refreshServerContexts()`: the login changed. Live queries that use a server context drop their data and run again.
- For a server: `scopeQueryContexts(currentRequest)` gives each request its own contexts, so that `setQueryContext` in a request holds for that request only, and `fillServerContexts(json)` fills in a query that was received. A name without a provider is an `UnknownServerContextError`.
- `fillQueryContexts(json)` leaves a server context without a provider as it is.
- Wire version 1.13: `{"@ctx"}` among `subjects` and in `@remove`, for a server context. Upgrade servers first.

A server context is not an access rule: a client can send another id.

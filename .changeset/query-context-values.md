---
"@_linked/core": minor
---

A query context is filled in wherever its value is known, in a frontend or a backend.

```ts
setQueryContext('user', () => currentUser(), Person); // new: a function, asked each time a query that uses it runs
```

- The function may be async, and answers a node, an absolute IRI, or nothing.
- `null`, set or answered by the function, is nobody: a query that uses it ends here, as before.
- A context that was never set, or set to `undefined`, no longer stops a query before it is sent. It travels on by name, `{"@ctx": "user"}`. The store that runs the query refuses it before it asks its database anything: a select gives `null`, as before. A store of your own that answers without `lower()` now gets such queries.
- `setQueryContext('user', undefined)` makes live queries on that name run again, also when it was never set here. They show nothing of the answer before.
- For a host: `scopeQueryContexts(current)` gives each piece of work of a process that serves several users its own contexts, and `fillReceivedQueryContexts(json)` fills in a query that somebody else sent. Both use functions, and what was set for the running work, never a plain node that was set for the process.
- For a store that sends queries on: `fillKnownQueryContexts(json)` fills in what is known here, also when the store is called without `exec()`. It throws for a name that is nobody, so that the query is not sent.
- `setQueryContext('viewer', getQueryContext('user'))` gives `viewer` the same function, when `user` has one. `getQueryContext('user').id` throws for it.
- Wire version 1.13: `{"@ctx"}` among `subjects` and in `@remove`. Upgrade the receivers first.

A query context is not an access rule: a client can send another id, or any name the receiver answers for.

Changed

- A query context is resolved when the query runs, in every place. `.for(getQueryContext('user'))` and `.forAll([…])` took the id at the call when the context had a value, so a query that was kept read or wrote the node of an earlier user. They keep the reference now, in the JSON too, as does `{remove}`. For the id of this moment, pass `getQueryContext('user').id`.
- `exec()` gives a store a copy of the query with the known contexts filled in.
- `.forAll([context])` and `{remove: [context]}` can be written as JSON while the context has no value.
- `setQueryContext(name, value)` no longer writes on `value`. Given another context, it gave that one its own name, so that both meant the last.
- `TriplesBuilder.forNode` and the like refuse a query context: they would keep its id. Pass `{id: context.id}`.
- Malformed nodes and targets in DSL-JSON are an `InvalidQueryJSONError`.

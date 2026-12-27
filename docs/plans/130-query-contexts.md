---
summary: Query contexts in two steps - properties of a context resolved inside the query, then a value that is filled in wherever it is known
packages: [core, server-utils, server]
---

# Query contexts: properties, and a value from wherever it is known

One rule for the JSON: **`@id` is known, `@ctx` still has to be filled in.**

```json
{"@id": "https://my.app/user1", "@path": "hobby"}
{"@ctx": "user", "@path": "hobby"}
```

## Part 1: properties of a context

```ts
Person.select((p) => p.name).where((p) => p.hobby.equals(getQueryContext('user', Person).hobby));
```

The store reads the property while it runs the query. Nothing is read upfront.

- `getQueryContext(name, shape)`: the shape is known before the context has a value. Without the shape the call works as before.
- Paths of several steps: `getQueryContext('user', Person).bestFriend.name`.
- `{"@id", "@path"}` is new in the JSON. A store that sends to a server fills in the id and keeps the path.
- Filling in is one function in core, not in each store: `(json, resolve) => json`. Part 2 uses the same one on the server.
- The access rules check the property like any other read of its shape. Otherwise a query could test the data of a person the caller may not read.
- For that, the lowered query names the shape of every step, and the store reads the property only from a node that is an instance of the stated shape, as `.for(id)` does. The client picks both the id and the shape, so it could otherwise call a secret a `Person`.

## Part 2: filled in wherever it is known

Core works without a backend, so there is one kind of context and no word for a side. The first set-up, with a second kind defined in shared code, was dropped for that reason.

```ts
getQueryContext('user', Person)                       // in any query
setQueryContext('user', {id}, Person)                 // a value
setQueryContext('user', () => currentUser(), Person)  // a function, asked when a query runs
setQueryContext('user', null)                         // nobody: a query that uses it ends here
setQueryContext('user', undefined)                    // not known here: it travels on, as when it was never set
```

### Rules

1. **Filled in where it is known**, frontend or backend. What was never set there travels on as `{"@ctx"}`. `null`, set or answered by a function, is nobody, and ends there: a backend that knows that nobody is signed in must not let the next one answer for the backend's own account.
2. **The last stop refuses.** The store that runs the query throws `UnresolvedContextError` before it asks its database anything. `exec()` makes `null` of that for a select. A store that passes queries on declares nothing: it just does not refuse.
3. **One value per name within a query**, that of the moment it runs. The query itself keeps the reference.
4. **A process for several users** says which piece of work runs (`scopeQueryContexts`). What is set there is seen there only, and a plain node of the process counts as nobody there: a signed-out request would act as that user. Functions are.
5. **A received query** is filled in before the access check, by functions and by what was set for the running work, never by a plain node of the process. It ends at any other name, with one error for all reasons.
6. **Not an access rule.** A client can send another id, or any name the receiver answers for.
7. **Live queries** run again when a name is set, to anything, also when it had no value here, and show nothing of the answer before.

### Not in this plan

- Contexts that are a text, number or date. `Expr.now()` covers the time.
- The language libraries.

### Steps

1. Core: functions, the scope, filling in at the dispatch and for a received query, live queries, contract and SPEC.
2. `server-utils` and `server`: connect the scope to the call context, fill in before the access check, let `RemoteDataset` send names it does not know.
3. End-to-end tests: two users and a signed-out one at the same time with a plain `user` set at boot, a transaction, and a property the caller may not read.

### Order of releases

Core first, then `server-utils`, then `server`. The last two are on core 3 and move to core 5 first.

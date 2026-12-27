---
summary: Query contexts in two steps - properties of a context resolved inside the query, then contexts the server fills in per request
packages: [core, server-utils, server]
---

# Query contexts: properties, and values from the server

One rule for the JSON: **`@id` is filled in by the client, `@ctx` has to be filled in by the server.**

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

## Part 2: contexts of the server

### For the developer

Shared code states the name and its shape:

```ts
export const currentUser = defineServerContext('currentUser', Person);

Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(currentUser)));
```

The server says who it is, per request:

```ts
provideServerContext(currentUser, ({linkedAuth}) => linkedAuth?.userAccount);
```

### Rules

1. **A name belongs to one side.** `setQueryContext` refuses a name that is defined as a server context.
2. **A process without a provider for the name sends `@ctx` as it is**, and fills in all other names. A browser never knows the value. A backend that has the provider fills it in itself, also when its store is another data server: that server would refuse the name or use its own user.
3. **The server accepts only names with a provider.** Any other `@ctx` stays a 400.
4. **Filled in once, before the access check.** The check and the store see the same id. A provider runs at most once per request and name, and may be async.
5. **No value** (nobody is signed in): a select answers `null`, a write, a count and an ask are refused as unresolved. Never "everyone".
6. **Values belong to a request.** On a server, `setQueryContext` inside a request holds for that request only. Values set at boot stay visible to all. Core has no async storage of its own, so it gets a hook, which the server connects to its call context.
7. **Not an access rule.** A client can still send a query with another id. Documentation says so where the feature is explained.
8. **Queries on the server itself** use the same providers, in the scope of the running request. Work outside a request has no value.
9. **Live queries** that use a server context run again when the client says the login changed.

### Not in this plan

- Server contexts that are a text, number or date. `Expr.now()` covers the time.
- The language libraries.

### Steps

1. Core: `defineServerContext`, the refusal in `setQueryContext`, the scope hook, live queries, contract cases and SPEC.
2. `server-utils` and `server`: `provideServerContext`, values per request, filling in before the access check, refusals.
3. End-to-end tests with two users at the same time, nobody signed in, an unknown name, a transaction, and a property of a server context the caller may not read.

### Order of releases

Core first, then `server-utils`, then `server`. The last two are on core 3 and move to core 5 first.

---
"@_linked/core": minor
---

Paths of any length on a query context.

```ts
const user = getQueryContext('user', Person);
Person.select((p) => p.name).where((p) => p.hobby.equals(user.bestFriend.hobby));
Person.select((p) => p.name).where((p) => user.friends.some((f) => f.equals(p)));
```

- `getQueryContext(name, shape)`: with a shape, properties can be read before the context has a value, and are typed from it. Without one, reading a property of an unset context is an error that names the argument; it used to be `undefined`.
- A path of a context works wherever one property did, at any length, through sets and casts, and in `some`, `none`, `every` and `size()` on a relation of the context.
- `fillQueryContexts(json, resolve?)` fills in the contexts of a query's JSON, for a store that sends it to a server. `KEEP_CONTEXT` leaves one as it is.
- `matchedShapeOf` and `knownNodeStepOf` are exported, and `LinkedStorage` has `getDatasetForShape`, `getDatasetForQuery` and `getDatasetForRecordClass` (`resolveDatasetFor…`, private before): what the access check of a data server asks.
- Wire version 1.12: longer paths beside `@ctx`, the quantifiers `["some", {"@ctx", "@path"}, condition]`, and `{"@id", "@path"}`, a path from a node by its IRI. A reader before 1.12 reads that last form as the node alone, so upgrade servers first.

**Changed:**

- A context whose node is not an instance of the shape it is read as now gives no value, as `.for(id)` gives no row. Before, its properties were read whatever its type. The data has to hold the type.
- JSON with an id that is empty or no text is refused, wherever an id is read. It could match every node.
- `["count", x]` in JSON, where `x` is a text, a node or `null`, is refused. It counted 1.
- JSON with another member beside `@id` or `@ctx` (but `@path`), or a target with a `@path`, is refused. It was dropped.
- The IR kind `context_property_expr` is gone: a context is a `traverse` with `node` and `shape`.

**Fixed:**

- An update with a computed value over a path that misses a step (`p.bestFriend.bestFriend.name`) matched every such link in the store. It now has no value.
- `having` on a grouped select that compares with a property of a context answered no group. Of several values one is enough, as in `where`.
- A write on a store with shape graphs that reads an inverse relation of a context (`star.fans.size()`) looked in the wrong graph and found no members.
- The type of a context's property that is a node has its `id`, and an unnamed one is typed as the `expr` it answers.
- `minus` with a condition that reads only a context removed nothing.
- `InMemoryDataset` answers a property of a query context instead of refusing it.

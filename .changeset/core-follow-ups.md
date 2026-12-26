---
"@_linked/core": minor
---

An empty list of targets reads nobody, a computed update without a result keeps the old value, a commit without a clear answer says so, and a path given to an `Expr` function is read of the right node.

```ts
await Person.select((p) => p.name).forAll([]); // [], and count() 0, exists() false; it answered everyone

await Person.update((p) => ({name: p.nickName.ucase()})).for({id});
// without a nickName the name stays; it was deleted

try {
  await tx.commit();
} catch (err) {
  if (isOutcomeUnknown(err)) await readAgain(); // tx.state is 'unknown' or, when another store had committed, 'failed'
}
```

- **Fixed, wrong data since 5.2:** a path as an argument of `Expr.concat`, `Expr.firstDefined`, `Expr.ifThen` or `Expr.not`, or as the second part of `and` and `or` after a quantifier, was read of every node that has the property, not of the query's own. `Person.update((p) => ({name: Expr.concat(p.first, p.last)}))` could write the names of others.
- **Breaking:** `.forAll([])` on a select, a count and an ask reads nobody and is answered without a request, also in a transaction and live. `.forAll()` still reads everyone. On the wire it is `"subjects": [], "nullSubject": true`; `"subjects": []` alone is read as nobody too.
- **Breaking:** a computed value without a result (a value it reads is missing, or a function of it fails) keeps the old value of the property and what that value owns, with every target. `null` and `undefined` still clear it. Write `p.hobby.defaultTo('…')` for another value.
- **Breaking:** `tx.state` has the new value `'unknown'` for a commit without a clear answer: the connection broke off, a timeout, 408, 502, 504 or 524, or a 5xx or an unreadable 2xx that is not the server's own answer. It was `'rolledBack'`, though the store may have committed. The new `isOutcomeUnknown(err)` tells such an error from a refusal; a store of your own can set `outcomeUnknown` on its error. The dispatch reports such a write with `outcomeUnknown: true`, so live queries fetch again.
- **Breaking:** a transaction that ends without a commit is `'failed'`, not `'rolledBack'`, when a store without transactions kept a write of it. `rollback()` still resolves.
- **Breaking:** a sub-shape is refused when a `minCount` (or `required: true`) of it is above the `maxCount` of a shape it extends, a `maxCount` of 0 included: no data would conform to both. A shape known only as data is registered with a warning, and the shape check reports it.
- **Breaking:** where a condition stands (`where`, `and`, `or`, `not`, a quantifier) a path must be a boolean property, stated as `datatype: xsd.boolean`. Any other path, a node or a text is refused, also in an envelope. A boolean property may now stand alone: `.where((p) => p.isActive)`, `p.friends.some((f) => f.isActive)`.
- A filtered relation with a name and no fields (`{chess: p.friends.where(…)}`) is answered under its name since 5.1, where it was `friends`.
- A cast to the shape a path already has (`p.bestFriend.as(Person).name`), and one of a relation behind a set (`Article.match().topics.as(Topic)`), no longer throw. An unnamed `match` in a query on a shape catalog is answered.
- A count, an ask, an update, an upsert and a delete name the query extensions they call in `requires`, as a select does.
- `InMemoryDataset` refuses an update with a computed value before it writes the other fields.

Migration: replace `.forAll(ids)` with `.forAll()` where an empty list was meant to read everyone; treat `'unknown'` in code that switches on `tx.state`; add `datatype: xsd.boolean` to a flag that is used as a condition, or compare it with `.equals(true)`.

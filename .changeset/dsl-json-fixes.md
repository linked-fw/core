---
"@_linked/core": minor
---

Queries keep every filter, target and count they were given and answer them right, or are refused; envelopes read back as written; stored shapes say what the code declares.

```ts
await Person.select((p) => p.name).where((p) => p.hobby.equals('Chess')).where((p) => p.age.gt(18));
// both hold; the second replaced the first before

await Person.update({status: 'archived'}).where((p) => p.status.equals('inactive')).for({id});
// Error: .for(id) cannot follow .where() on this update: a target and a filter do not combine on a write.
await Person.update({status: 'archived'}).where((p) => p.equals({id}).and(p.status.equals('inactive')));

await Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).size());
// counts the friends who play chess, not all friends

await Person.select((p) => p.name).where((p) => p.hobby.equals('Chess').and(p.friends.size().gt(1)));
// found nobody before

await Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Chess')).not());
// now also finds a person without a hobby
```

This is a minor release, but some queries now answer other rows, reach other nodes or throw where they lost a part of what they said. Those changes are marked "Breaking" below: read them before you upgrade, and the migration at the end.

- Breaking: several `.where()` calls must all hold (AND), on a select, count, ask, update and delete. The last one used to win.
- Breaking: an update or delete refuses a target together with a filter, in either order. One of the two was dropped, and more nodes were written than the code said.
- Breaking: an update, upsert or delete envelope is refused when its `mode` is missing or unknown, lacks its target, or stands beside a `where`, `targetId` or `ids` the mode does not use, also when that member is `null`. `{mode: 'all', where: …}` deleted every instance. `CreateBuilder`, `UpdateBuilder` and `DeleteBuilder` `.fromJSON` refuse an envelope of another `op`.
- A path of an outer node inside a callback on a relation (`p.friends.some((f) => f.name.equals(p.name))`) keeps its meaning as in 5.1, and now follows the rules for missing and several values below too, also as a count (`p.friends.size()`) or a quantifier of the outer node. The `orderBy` of a sub-select refuses such a path, one of several steps, and one with a filter.
- Breaking: a comparison with a value the node does not have is false, and its negation is true. `.not()` and `or` keep nodes without the value or the relation, `isNotDefined()` holds behind a missing relation, and `every` fails for a member without the value. Updates and deletes with such a `where` match the same nodes.
- Breaking: the negation of a comparison on a path with several values (`p.friends.name.equals('Moa').not()`, `p.nickNames.equals('Mo').not()`, also in `every`) holds when none of the values fits. It held when one value did not fit.
- Breaking: a decoded read of nobody (`.for(null)`) is answered by `SparqlDataset`, `InMemoryDataset`, `LinkedStorage` and `resolveRead` with `null`, `0` or `false`, without a request. A select answered an arbitrary node, a count and an ask failed. `lower()` refuses such a select, and one for a query context that is not set (`UnresolvedContextError`), which also answered an arbitrary node; `exec()` still gives `null` for both; `answerForNobody(query)` is exported for a dataset of your own.
- Breaking: a computed field or a count inside a sub-select stands on its member, not on the root row, and a computed field over a missing relation gives a row with `null`.
- Breaking: two fields that would be answered under one key are refused: two filters on one relation without names of their own on a sub-select, a field named like the relation another one reads, two computed fields without a name. One of them was lost. The same field twice is one field, also a count or a computed field.
- Breaking: a path of more than one step on a query context (`user.bestFriend.name`), and a callback on its relation, are refused. They were read as another property, or as the queried node's.
- Breaking, for stores that lower the IR themselves: a count or other aggregate outside a grouped select is an `entity_aggregate_expr` when it stands in a condition or a computed value, or beside a field of its relation; `exists_expr` names its `member`, which can be the node the condition stands on.
- Breaking: a filter that has no form where it stands (a filtered path or a filtered `.size()` in a computed value, a condition, an update or `minus`) is refused instead of dropped.
- Breaking: `limit` and `offset` take an integer of 0 or more, on a select, a sub-select and in an envelope.
- Breaking: `validate`, `validateByClass`, creates and updates check nested data at every level. It stopped at ten levels without saying so; an explicit `maxDepth` that leaves something out now adds an `sh:Info` result.
- Breaking: `@disallowProperty` on a property that a parent shape requires, and an override with a `maxCount` below the `minCount` of a parent, throw when the shape is declared. No data could conform to both shapes. Make the property optional in the parent, or do not extend it. A shape known only as data is registered with a warning.
- Breaking: a second property decorator on one accessor is checked like the first. One that widens the inherited property is refused, and what it does not state stays as the first or the parent has it. The property keeps its own IRI; it lost it.
- Breaking, for hand-written IR: `wherePatterns` of an `update_where` or `delete_where` holds only plain links that the `where` reads. Another link, or a `union`, `optional`, `minus` or `exists` in it, is refused; it was dropped, and the write reached more nodes. Put it in `where`.
- Breaking: a property with `@disallowProperty` takes no value. A property that stated no `maxCount` still accepted data, and a computed value or a query context was not checked.
- Breaking: `p.friends.name.max()` or `.min()` beside a field of `p.friends` is one value of the root, over all friends. It was a value per friend.
- `.size()` selected on a filtered relation counts what the filter keeps. An unfiltered `.size()` works in any condition, also of a count, an `exists()`, `minus` and a quantifier, as the argument of a property's method, and beside a field of its relation. `.where(…)` before `some`, `every`, `none` and `preloadFor` is kept.
- A count in the callback of `some`, `every` or `none` is computed per node on Jena. An engine that evaluates each sub-select on its own, such as oxigraph, computes it over the whole store for every node: half a minute for 2,000 people with eight friends each.
- On a store with shape graphs, an update or delete by a property of a query context finds the context's node in any graph, as a select does. Its values may stand in different graphs. With two properties apart, a select, a delete or a `minus` by both found nobody, and an update computed from both deleted the old value and wrote nothing. With two values of one property apart, a negated comparison missed the second.
- Breaking: a condition compared with a boolean or another condition (`p.hobby.equals('Go').equals(false)`) counts a missing value as not fitting, like `.not()`. It left the node out. Two conditions compare by whether each holds, so they need not fit one value.
- `@disallowProperty` on a property that the parent deactivated is checked. It copied the deactivation, so nothing was.
- Breaking, for hand-written IR: a filtered `minus` with a link and beside it another pattern, or a link that the filter does not read, is refused; the other one was dropped.
- Two properties with one label (`p.name` and `p.as(Other).name`, of a node, a linked node or a query context), two labels that differ only in a character such as `-` and `_`, and two context ids that do, are kept apart. An update could write the value of the one to the field of the other, and a select could answer it. Two such properties selected without names of their own are refused; name them: `{a: p.name, b: p.as(Other).name}`.
- A count of a relation or property is not limited by an inline filter that reads the same property, and `oneOf([p.friends.size(), 7])` takes a path or a count in its list.
- A write can compute a value from a property of a query context (`{name: user.name.ucase()}`); it was refused as a context that is not set. `{"@ctx", "@path"}` as the value of a decoded write is that property; it wrote the context node.
- `isDefined()` compared with a value (`.isDefined().equals(false)`) holds behind a missing relation.
- Unchanged: a field on the path a filter reads holds the fitting values only (`p.friends.where((f) => f.nickNames.equals('n1')).select((f) => f.nickNames)` answers `n1`). A count is not limited.
- `min` and `max` in a grouped select are over the members that have a value. One member without it made them `null` for the whole group, also in `having` and `orderBy`. A `sum` or `avg` in an envelope leaves such members out too, and is no longer multiplied by another path of the select.
- `minus` with a condition on a property that is also selected removes the right nodes.
- A step after `inTransaction(query, txId)` stays in the transaction.
- A property of a query context is read from the context's shape, also when the query is on another shape, and can be selected as a field.
- An update with `{add, remove}` answers `{added, removed}`; it answered `null`.
- A shape of a `ShapeCatalog` reads the dataset pinned for its IRI, or for a shape it extends.
- `owl.DatatypeProperty` is added; `owl.DataProperty` is deprecated.
- A cast in a computed field, a sort key or a mutation value, and a boolean property used as a condition, can be read back by `fromJSON`.
- `.for(id)` and `.forAll(…)` after `.for(null)` read the later target. A context that is still unset in `.forAll([…])` or `{remove: […]}` is an `UnresolvedContextError`, not a `null` among the ids.
- Shape sync and Turtle write prefixed names in a property path as full IRIs, a pattern's flags as `sh:flags`, and `languageIn` and `uniqueLang`. An unknown prefix in a path throws `UnknownPrefixError`.
- Shape sync checks that it can write a shape before it deletes the stored one, its IRIs included, names the shape it cannot write, and the orphan sweep accepts a store that answers `null`.
- `SHAPE_HASH_VERSION` 6: every stored shape is rewritten once by the next sync. In the default graph (`syncShapes`) that is a delete and a create per shape, as before, not one transaction: when a thunk rejects, run the sync again, since that shape may be missing until then. Package graphs are replaced in one update. The wire version stays 1.11, and envelopes of older versions are still accepted, with the answers described above.
- Upgrade the servers that read envelopes before, or together with, the code that sends them: an older reader accepts a filtered `.size()` and counts the whole relation.

Migration: join conditions that were meant to replace each other into the one you want. On a write, name the node in the condition: `.where((p) => p.equals({id}).and(…))`. Where `.not()` or `every` relied on leaving out nodes without a value, add `.isDefined()`. Load your prefixes (`Prefix.load`) before you sync or build shapes whose paths use them.

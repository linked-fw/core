# Changelog

## 5.6.0

### Minor Changes

- [#462](https://github.com/linked-fw/core/pull/462) [`1fc7aa5`](https://github.com/linked-fw/core/commit/1fc7aa5f3b8166fb8402e30a0869610be3c4a643) Thanks [@flyon](https://github.com/flyon)! - A query context is filled in wherever its value is known, in a frontend or a backend.
  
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

## 5.5.1

### Patch Changes

- [#465](https://github.com/linked-fw/core/pull/465) [`4b956a8`](https://github.com/linked-fw/core/commit/4b956a8eda71613f7cdb40c881b5a5fd247870b9) Thanks [@flyon](https://github.com/flyon)! - Security: every value of a query is checked before it is written into SPARQL. Upgrade servers that take queries from clients.
  
  - A sort direction is `ASC` or `DESC`. Anything else is refused, where a query is read, built and written.
  - The SPARQL writer also checks operators, limits and offsets, language tags, property paths and the prefix map itself, so a query that did not come through a builder is held to the same rules.

- [#465](https://github.com/linked-fw/core/pull/465) [`4b956a8`](https://github.com/linked-fw/core/commit/4b956a8eda71613f7cdb40c881b5a5fd247870b9) Thanks [@flyon](https://github.com/flyon)! - A write whose JSON has a member core does not know is refused. A misspelled filter was dropped before, and the write went to every instance. `.for()` with a list is refused too, on a select, an update and an upsert: use `.forAll([a, b])` to read several nodes.

## 5.5.0

### Minor Changes

- [#461](https://github.com/linked-fw/core/pull/461) [`fea5510`](https://github.com/linked-fw/core/commit/fea55105637c23bf1d8e2a12e757e1a746e4035d) Thanks [@flyon](https://github.com/flyon)! - Paths of any length on a query context.
  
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

## 5.4.0

### Minor Changes

- [#458](https://github.com/linked-fw/core/pull/458) [`900a275`](https://github.com/linked-fw/core/commit/900a2750d106b76fa0ac14f3825794d72ca7dd74) Thanks [@flyon](https://github.com/flyon)! - An empty list of targets reads nobody, a computed update without a result keeps the old value, and a commit without a clear answer says so.
  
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
  
  - **Breaking:** `.forAll([])` on a select, a count and an ask reads nobody and is answered without a request, also in a transaction and live. `.forAll()` still reads everyone. On the wire it is `"subjects": [], "nullSubject": true`; `"subjects": []` alone is read as nobody too.
  - **Breaking:** a write to every instance takes no argument: `update(…).forAll(ids)`, `.all(ids)` and `deleteAll(ids)` from untyped code are refused, and so is `"subjects"` on an update, upsert or delete envelope. They were ignored, and every instance was written. Use `.for(id)`, `.where(…)` or `.delete(ids)`.
  - **Breaking:** a computed value without a result (a value it reads is missing, or a function of it fails) keeps the old value of the property and what that value owns, with every target. `null` and `undefined` still clear it. Write `p.hobby.defaultTo('…')` for another value.
  - **Breaking:** `tx.state` has the new value `'unknown'` for a commit without a clear answer: the connection broke off, a timeout, 408, 502, 504 or 524, or a 5xx (but 501, no such method) or an unreadable 2xx that is not the server's own answer. It was `'rolledBack'`, though the store may have committed. The new `isOutcomeUnknown(err)` tells such an error from a refusal; a store of your own can set `outcomeUnknown` on its error. The dispatch reports such a write with `outcomeUnknown: true`, so live queries fetch again.
  - `isOutcomeUnknown(err)` is false for a read, a write or a begin that was lost in a transaction, and for an error of `fn` itself: all was rolled back. It is true for a commit, for a write outside a transaction, and for one in a store without transactions; the state is `'unknown'` then too, and live queries fetch again.
  - **Breaking:** a transaction that ends without a commit is `'failed'`, not `'rolledBack'`, when a store without transactions kept a write of it. `rollback()` still resolves.
  - **Breaking:** a sub-shape is refused when a `minCount` (or `required: true`) of it is above the `maxCount` of a shape it extends, a `maxCount` of 0 included: no data would conform to both. A shape known only as data is registered with a warning, and the shape check reports it.
  - **Breaking:** where a condition stands (`where`, `and`, `or`, `not`, a quantifier) a relation, a node, a text and a property with a stated datatype other than `xsd:boolean` are refused, also in an envelope. `a.and(p.friends)` found nobody. A literal property without a stated datatype is taken as a part of `and`, `or` and `not`, as before, and refused alone, as before. A property that states `xsd:boolean` may now stand alone: `.where((p) => p.isActive)`, `p.friends.some((f) => f.isActive)`.
  - A filtered relation with a name and no fields (`{chess: p.friends.where(…)}`) is answered under its name since 5.1, where it was `friends`.
  - A cast to the shape a path already has (`p.bestFriend.as(Person).name`), and one of a relation behind a set (`Article.match().topics.as(Topic)`), no longer throw. An unnamed `match` in a query on a shape catalog is answered.
  - A count, an ask, an update, an upsert and a delete name the query extensions they call in `requires`, as a select does.
  - `InMemoryDataset` refuses an update with a computed value before it writes the other fields.
  
  Migration: replace `.forAll(ids)` with `.forAll()` where an empty list was meant to read everyone; treat `'unknown'` in code that switches on `tx.state`; write `p.friends.some()` where a relation stood as a condition.

## 5.3.1

### Patch Changes

- [#457](https://github.com/linked-fw/core/pull/457) [`4f64bb4`](https://github.com/linked-fw/core/commit/4f64bb43620569379b7d5c3ba6f0a4213adaed8d) Thanks [@flyon](https://github.com/flyon)! - A path given directly to `Expr.concat`, `Expr.firstDefined`, `Expr.ifThen` or `Expr.not`, or to `.and`/`.or` after a quantifier, reads the query's own node again. Since 5.1.0 it read every node that has the property, so a select could answer, and an update write, values of other nodes: check what `Person.update((p) => ({name: Expr.concat(p.name, p.hobby)}))` wrote with 5.1.0 to 5.3.0.

## 5.3.0

### Minor Changes

- [#450](https://github.com/linked-fw/core/pull/450) [`f804013`](https://github.com/linked-fw/core/commit/f80401381df317bff2e6de9dde763fc73f597f7e) Thanks [@flyon](https://github.com/flyon)! - Queries keep every filter, target and count they were given and answer them right, or are refused; envelopes read back as written; stored shapes say what the code declares.
  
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

## 5.2.0

### Minor Changes

- [#454](https://github.com/linked-fw/core/pull/454) [`a52b209`](https://github.com/linked-fw/core/commit/a52b209f95cb36db812438a99d0ca4a92e4eae61) Thanks [@flyon](https://github.com/flyon)! - Literals of custom datatypes keep their datatype when read, and merged field sets keep every field.
  
  - **Changed**: a literal whose datatype no extension registered is read as a `TypedLiteral`; it was read as its text. `row.code` is then an object: use `row.code.lexical` (or `` `${row.code}` ``) for the text, and `row.code.sameTerm(other)` to compare. Only datatypes outside XSD and RDF change: strings, numbers, booleans, dates, language-tagged text, `xsd:time`, `xsd:anyURI`, `rdf:HTML` and the like read as before.
  - Fixed: `FieldSet.merge` and `.add` dropped a field whose path an earlier field had, also when the two differed in filter, result key or computed value. `merge([{a: d.from.plus(1)}, {b: d.to.plus(1)}])` lost `b`. The nested fields of one relation (`p.friends.select(…)` in two sets) now come together, where only the first set's were kept. A named field keeps its name when it is merged with fields that have none.
  - Fixed: an expression made with two loaded copies of core could compare a property with itself, because both copies numbered their references from 0.

## 5.1.0

### Minor Changes

- [#449](https://github.com/linked-fw/core/pull/449) [`5bd9eeb`](https://github.com/linked-fw/core/commit/5bd9eeb36a8664e3ca3b98022b03156285eeb958) Thanks [@flyon](https://github.com/flyon)! - Queries can be extended by a package, compare shapes that no property links, and share nodes between paths.
  
  - **Query extensions**: `registerQueryExtension` (`@_linked/core/extensions/queryExtensions`) adds functions, aggregates and value types to the DSL when a package is imported (`@_linked/geo`). A dataset lists the extension in `supports`, or a query that uses it is refused, as with `transactions`.
  - **`TypedLiteral`** holds a literal of any datatype, in filters, creates and updates. A property of an extension's datatype reads as that extension's value; a datatype no extension registered still reads as its text.
  - **`Shape.match(condition)`** inside another query is the set of that shape's nodes that fit the row: `District.select((d) => ({shops: Shop.match((s) => s.postcode.equals(d.postcode)).select((s) => [s.name])}))`, or `.size()`, `.some()`, `.every()`, `.none()`.
  - **`.as('name')` and `.matches()`** make selected paths end at the same node (one SPARQL variable), also as `{path, as}` in field lists. This is the new query feature `sharedNodes`. A select with such paths has no `.count()` or `.exists()`: they throw.
  - **Conditions, filters and nested selects read the callbacks around them**: `p.friends.where((f) => f.hobby.equals(p.hobby))`. This used to compare the friend with itself.
  - **Changed result key**: a named nested select answers under its name. `select((p) => ({buddies: p.friends.select(…)}))` gives `row.buddies`; it was `row.friends`, and the types now say so too.
  - Fixed: `.where(…).size()` ignored the filter; a filter through a relation dropped rows; `.minus()` on a property the query also selects removed nothing; a computed value in a nested select landed on the row and dropped rows without members; `.some()` with `or` or `isNotDefined` required every value it reads.
  - DSL-JSON 1.11: `^.name`, `match(Shape)`, `sharedAs`, `{"@value", "@type"}`.
  - A custom store that lists its features itself and compiles the IR has to handle `IRSelectQuery.shared` before it lists `sharedNodes`.

## 5.0.0

### Major Changes

- [#429](https://github.com/linked-fw/core/pull/429) [`71ff2a1`](https://github.com/linked-fw/core/commit/71ff2a1c8a7c06fe7345b71d0a0924ecf607bcb2) Thanks [@flyon](https://github.com/flyon)! - Child IRIs use `.` under their parent: core mints every node that belongs to another at `{parent}.{local}`, so they print as prefixed names.
  
  ```ts
  const {linkedShape} = linkedPackage('my-pkg', {baseUri: 'https://example.org/'});
  
  @linkedShape
  class Book extends Shape {
    static targetClass = ex.Book;
    @literalProperty({path: ex.title, maxCount: 1}) get title(): string { return null; }
    @linkedProperty({path: ex.tags, list: true}) get tags(): string[] { return null; }
  }
  
  shapesToTurtle([Book], {ownNamespace: 'https://example.org/shape/my-pkg/'});
  // @prefix : <https://example.org/shape/my-pkg/> .
  // :Book a sh:NodeShape ; sh:property :Book.tags ; sh:property :Book.title .
  
  await Book.create({title: 'Dune', tags: ['sci-fi', 'classic']}).withId('https://example.org/book1');
  // <https://example.org/book1> ex:tags <https://example.org/book1.tags.0> .
  // <https://example.org/book1.tags.0> rdf:first "sci-fi" ; rdf:rest <https://example.org/book1.tags.1> .
  ```
  
  - Breaking: a property shape is `{shape IRI}.{accessor}` (`https://example.org/shape/my-pkg/Archive.title`), not `{shape IRI}/{accessor}`. `NODE_TYPE_PROPERTY_ID` is `…/shape/core/Shape.$type`.
  - Breaking: list cells are `{subject}.{accessor}.{i}`, for instance data (`https://example.org/data/a1.tags.0`) and shape lists alike (`….Archive.status.in.0`, `{shape}.ignoredProperties.0`, `{shape}.and.0`, `{shape}.xone.0`, `{property shape}.languageIn.0`); `rdfList(items, {base})` mints `{base}.{i}`.
  - Breaking: a generated single-owner shape is `{shape}.{accessor}.singleOwner`, its property shape `….singleOwner.owners`.
  - A package's `shapes.ttl` (`packageShapesTurtle`) binds the package's shape namespace to the empty prefix: `@prefix : <https://example.org/shape/my-pkg/> .`, with `:Archive`, `:Archive.title`. `shapesToTurtle` takes it as `ownNamespace`. Other packages' shapes stay full IRIs.
  - Result keys, SPARQL variable names and DSL-JSON paths take a property's label from its registered property shape (`propertyLabelOf`), not from the last segment of its IRI.
  - New exports: `childIri`, `parentIriOf`, `childLocalNameOf`, `propertyLabelOf`.
  - `SHAPE_HASH_VERSION` 5: every stored shape is rewritten once by the next sync, at its new IRIs.
  
  Migration: build a child IRI with `childIri(parent, local)` instead of joining `${shapeIri}/${accessor}`, and take a property's name from `propertyLabelOf(id)` instead of the IRI's last `/` segment. Stored shapes move to the new IRIs on the next sync; list cells already stored at `/` IRIs still read (a select follows `rdf:rest`, whatever the cell IRI), and the next update of that list writes it at the new IRIs.

### Minor Changes

- [#430](https://github.com/linked-fw/core/pull/430) [`a36e199`](https://github.com/linked-fw/core/commit/a36e1997f9169e51b0286d9f89f2140908c6798f) Thanks [@flyon](https://github.com/flyon)! - A property decorator takes `deactivated: true` (`sh:deactivated`): the property stays declared, with its accessor and its constraints, and the shape's Turtle and synced shapes state `sh:deactivated true`.
  
  ```ts
  @linkedShape
  class Book extends Shape {
    static targetClass = ex.Book;
    @literalProperty({path: ex.title, minCount: 1, maxCount: 1}) get title(): string { return null; }
    @literalProperty({path: ex.isbn, minCount: 1, maxCount: 1, pattern: /^\d{13}$/, deactivated: true})
    get isbn(): string { return null; }
    @literalProperty({path: ex.status, maxCount: 1, defaultValue: 'draft'})
    get status(): string { return null; }
  }
  
  shapesToTurtle([Book]);
  // :Book.isbn   … sh:deactivated "true"^^xsd:boolean ; sh:minCount 1 ; sh:pattern "^\\d{13}$" .
  // :Book.status … sh:defaultValue "draft" .
  validate(Book, {title: 'Dune', isbn: '12-34'}, {mode: 'complete'}).conforms; // true: no pattern result for isbn
  validate(Book, {title: 'Dune'}, {mode: 'complete'}).conforms;                // true: no minCount result for isbn
  ```
  
  - `validate` checks none of a deactivated property's constraints (no `minCount`, `maxCount`, datatype, length, pattern, range or `sh:in` results for it), and its values are not reported as undeclared.
  - A property's `defaultValue` is now written as `sh:defaultValue` by `shapesToTurtle` and shape sync.
  - An override of an inherited property keeps its `deactivated` unless it restates it; an override cannot deactivate an inherited active property (refused, as other widenings), and may reactivate a deactivated one with `deactivated: false`.

## 4.0.0

### Major Changes

- [#428](https://github.com/linked-fw/core/pull/428) [`34e11a1`](https://github.com/linked-fw/core/commit/34e11a147e305d20ef5a6514722b0ad8940561d2) Thanks [@flyon](https://github.com/flyon)! - List properties: `list: true` declares a property whose value is an ordered `rdf:List`, read and written as its members.
  
  ```ts
  @linkedShape
  class Book extends Shape {
    static targetClass = ex.Book;
    @literalProperty({path: ex.tags, list: true})
    get tags(): string[] { return null; }
  }
  
  await Book.create({tags: ['sci-fi', 'classic', 'sci-fi']}).withId(book1);
  // writes <book1> ex:tags <book1/tags/0> .
  //        <book1/tags/0> rdf:first "sci-fi" ; rdf:rest <book1/tags/1> .  … <book1/tags/2> rdf:rest rdf:nil .
  await Book.select((b) => [b.tags]).for(book1);
  // {id: '…/book1', tags: ['sci-fi', 'classic', 'sci-fi']}   (list order, duplicates kept)
  ```
  
  - A select returns the members in list order (IRIs as `{id}`, literals typed), reading blank-node and IRI cells alike; a cell without `rdf:first` is skipped and a cyclic list stops, each with a warning.
  - A create or update with an array writes the list, with cells minted at `{subject}/{accessor}/{i}` and ending in `rdf:nil`; an update replaces the old cells, which the subject owns.
  - The in-memory store reads and writes list properties too.
  - The decorator states the members' kind: `@literalProperty({path, list: true})` holds literals (tags, language tags), `@objectProperty({path, list: true})` `{id}` references, `@linkedProperty` either; a member of the wrong kind is refused at validation. A list property states no `nodeKind` (nor `datatype`, `shape`, `class`, `contains` or `maxCount`): its list node, a cell or `rdf:nil`, has no `sh:nodeKind`.
  - Breaking: `PropertyShape.in` and `NodeShape.ignoredProperties` are list properties. `in` selects as its members instead of the list's first cell, and is written as an array (`{in: ['a', 'b']}`), not with `rdfList(...)`. `ignoredProperties` is written as an `rdf:List` (cells at `{shape IRI}/ignoredProperties/{i}`) instead of one triple per property, and selects as its members in order.
  - A select types an array of node references (`{id}[]`, alone or mixed with literals) as those members. A list is read as a whole: a query offers no operations over its members or cells (`.min()`, `.size()`, `.where()`, `.equals()`); its type has none for a list with `{id}` members, and a literal list refuses them when the query is built, saying why.
  - A select types a `boolean[]` property as an array of booleans (it was typed as a single boolean).
  - A sub-shape that redeclares a list property without `list: true` keeps it a list; an override that declares what a list cannot have (`shape`, `class`, `datatype`, `nodeKind`, `contains`, `maxCount`), changes its members' kind, or makes a non-list property a list is refused.
  - `groupBy` refuses a list field as a group key.
  - Live queries: a select of a list depends on its cells' `rdf:first` and `rdf:rest`, and a list write reports them among the predicates it writes.
  
  Migration: write `in` as a plain array (`{in: rdfList(['a', 'b'])}` → `{in: ['a', 'b']}`), and read a selected `in` / `ignoredProperties` as the array of its members, not as the `{id}` of the first cell.

## 3.0.0

### Major Changes

- [#424](https://github.com/linked-fw/core/pull/424) [`3a64295`](https://github.com/linked-fw/core/commit/3a6429585e761f05fcb9785984654bdbdbddea72) Thanks [@flyon](https://github.com/flyon)! - Prefixes are the app's, and ontologies register with one call per package.
  
  - `registerOntologies(ontologies, moduleUrl)` replaces `linkedOntology`, which is removed. A package's `src/ontologies/index.ts` imports its terms modules (only `{id}` literals) and registers them all: `registerOntologies([{name, namespace, terms, data?, suggestedPrefix?}], import.meta.url)`, `data` relative to `moduleUrl`. It registers no prefix. `OntologyRegistration` has `namespace` and `suggestedPrefix` instead of `ns`; `suggestedPrefixes()` lists `{packageName, name, namespace, prefix}`.
  - `registerInstalledOntologies` imports `<pkg>/ontologies/index` instead of `ontologies/*.register` modules.
  - No ontology registers a prefix, core's own included (`rdf`, `rdfs`, `owl`, `xsd`, `shacl`, `sd`, `prov`, `core`; the deprecated `linked_core` label is gone). An app loads its map with `Prefix.load(map)` (replaces the map in use; `PrefixMap` is `Record<prefix, namespace>`); `Prefix.toMap()` returns it.
  - An unknown prefix throws `UnknownPrefixError` (naming the prefix and the value) wherever a prefixed name is expanded: `Prefix.toFull`, query subjects (`.for('ex:a')`), `update().for` and `delete` ids (which were never expanded before), and property path steps (which were written as `<p:x>` with a warning). A string with `://` or the scheme `http`, `https`, `urn`, `mailto`, `did`, `file` or `data` is a full IRI (`Prefix.isFullIri`).
  - Expansion and compaction take an optional explicit map, for code acting for another app: `Prefix.toFull`, `toPrefixed`, `toPrefixedIfPossible`, `getFullURI`, `getPrefix`, `findMatch`, `resolveUriOrThrow`, `resolveNodeId`, `pathRefIri`, `expandPrefixedName`.
  - Removed: `Prefix.toFullIfPossible`, `resolvePrefixedUri`, `expandRegisteredPrefixedName` (now `expandPrefixedName`, which throws), `linked-core.register`. `linked-core.ts` exports `coreOntology` only (no `ns`, `_self`, `dataFiles`, `loadData`).

### Minor Changes

- [#424](https://github.com/linked-fw/core/pull/424) [`7e2ca24`](https://github.com/linked-fw/core/commit/7e2ca245eae87c7f77df96d763b8c10a951e05fb) Thanks [@flyon](https://github.com/flyon)! - `linkedOntology(terms, ns, name, loadData?, dataFiles?)`: the third argument is the ontology's name within its package (unique in the package, need not equal the module's file name), not a prefix. `OntologyRegistration.prefix` is now `.name`, and the registry is keyed by package and name. A registration an older copy of core wrote (a `prefix`, no `name`) is skipped with one warning. `linkedOntology` still registers the name as a prefix with `Prefix`.

### Patch Changes

- [#424](https://github.com/linked-fw/core/pull/424) [`50ef261`](https://github.com/linked-fw/core/commit/50ef2618982cf85fab47ec6f63010d2bd83d1362) Thanks [@flyon](https://github.com/flyon)! - Comments state the IRI and routing rules inline.

- [#424](https://github.com/linked-fw/core/pull/424) [`6fb74a6`](https://github.com/linked-fw/core/commit/6fb74a6aa2ad18b0f01666c0358220a16beb281f) Thanks [@flyon](https://github.com/flyon)! - `@_linked/core/ontology/loadOntologyFiles`: its documentation describes how `registerOntologies` loads an ontology's `data` files.

- [#424](https://github.com/linked-fw/core/pull/424) [`7eac669`](https://github.com/linked-fw/core/commit/7eac6694a267ee3fcc851eba388fe04e1a77ec85) Thanks [@flyon](https://github.com/flyon)! - The ontology is declared in `package.json` `"linkedOntologies"` and its data states its suggested prefix and namespace (`vann:preferredNamespacePrefix`, `vann:preferredNamespaceUri`); the module stays hand-written (`"generated": false`). No import path or export changes.

## 2.48.0

### Minor Changes

- [#418](https://github.com/linked-fw/core/pull/418) [`5ee877b`](https://github.com/linked-fw/core/commit/5ee877b90434dbf7ba77909b2c3299550736339e) Thanks [@flyon](https://github.com/flyon)! - A node in a query, the root subject or a relation's value, has `isIri()` and `isBlank()` (SPARQL `isIRI` / `isBlank`): `.where((p) => p.isIri())` keeps the named subjects, `.minus((p) => p.isBlank())` leaves out the blank nodes, and `p.bestFriend.isBlank()` tests a relation's value. On a paged select the filter applies inside the page of subjects, before its LIMIT, so a page holds as many named subjects as asked.

## 2.47.1

### Patch Changes

- [#417](https://github.com/linked-fw/core/pull/417) [`4d1941d`](https://github.com/linked-fw/core/commit/4d1941da33f1e1c05a4432130c3f11fc075fce67) Thanks [@flyon](https://github.com/flyon)! - `limit`/`offset` and `.one()` now page over subjects whenever a row carries any value besides its subject, whatever the path's declared `maxCount`. Data can hold more values than its shape allows (a `maxCount: 1` label in two languages); a row LIMIT then counted such a subject twice, so a page held fewer subjects than asked. Ties on the sort key are broken by the subject IRI on every page, and an `offset` without an `orderBy` pages in subject order, so consecutive pages neither repeat nor skip a subject. A select of subjects only keeps its plain LIMIT.

## 2.47.0

### Minor Changes

- [#413](https://github.com/linked-fw/core/pull/413) [`1a2a55e`](https://github.com/linked-fw/core/commit/1a2a55eb2fc735e492f6db603a3f04662a8ecc85) Thanks [@flyon](https://github.com/flyon)! - Add `@_linked/core/utils/importPackageModule` (server only), the one way framework code loads a package module it discovered at runtime:
  
  - `importPackageModule(target)` loads a package specifier through the module loader the host installed at `MODULE_LOADER_KEY` (`Symbol.for('@_linked/core:importModule')`, which `linked start` sets in dev), so a package Vite bundles is not loaded a second time by Node; without one it is Node's `import()`. An absolute file path (or `file:` URL) is always Node's `import()`, by its `file:` URL: the host loader is only handed specifiers.
  - `installedModuleLoader()` returns that loader, or undefined.
  
  ```ts
  import {importPackageModule} from '@_linked/core/utils/importPackageModule';
  
  const mod = await importPackageModule('@_linked/fuseki/shapes/FusekiStore');
  ```
  
  `loadStores` and `registerInstalledOntologies` read the host loader through it; their behaviour is unchanged (`registerInstalledOntologies` still imports register modules through the loader by specifier). See `docs/architecture/loading-package-modules.md`.

## 2.46.0

### Minor Changes

- [#407](https://github.com/linked-fw/core/pull/407) [`4aa1b8d`](https://github.com/linked-fw/core/commit/4aa1b8d1ddeb10fe94fefa8c944c0179da330bae) Thanks [@flyon](https://github.com/flyon)! - Component index vocabulary: `core:Component`, `core:SetComponent`, `core:ComponentsGraph`, `core:definesComponent`, `core:exportName`, `core:startShape`, `core:queryShape` and `core:query` in `coreOntology` and `core.ttl`, and `rdf:JSON` in the `rdf` module. `linked build` uses them for a package's `lib/esm/data/components.ttl`.

- [#407](https://github.com/linked-fw/core/pull/407) [`e878273`](https://github.com/linked-fw/core/commit/e87827357715ab84c411d241df2ef48b3b336926) Thanks [@flyon](https://github.com/flyon)! - `ComponentsGraph`, the graph-registry record class of a package's component index graph (`core:ComponentsGraph`, beside `ShapesGraph`), with the record fields `package`, `version`, `commit` and `sources`; the new `core:commit` term (`coreOntology.commit`, `core.ttl`) records the commit a graph's content was built from.

- [#407](https://github.com/linked-fw/core/pull/407) [`6d9a874`](https://github.com/linked-fw/core/commit/6d9a8741d68859837a992a1367bd4c750db38917) Thanks [@flyon](https://github.com/flyon)! - A shape may declare the graphs a read of it covers without `.from()`: `static defaultReadGraphs`,
  inherited by subclasses. `NodeShape` and `PropertyShape` declare `graphs.allShapes`, so a select,
  count or ask of them reads every shape graph the registry lists (with `@_linked/rdfs`'s next minor,
  its `Class` and `Property`, and OWL's term shapes through them, read `graphs.allOntologies`). The
  set is put on the IR when the read is lowered, so access rules see it; an explicit `.from()` wins;
  writes are unchanged. A graph route for such a shape is refused (`graph-name-read-only`).
  `InMemoryDataset` reads its one graph for `graphs.allOntologies` / `graphs.allShapes`. The
  default-graph shape sync (`syncShapes`) reads the default graph explicitly. Code that writes
  NodeShapes into the default graph and reads them back without `.from()` now adds
  `.from(graphs.default)`. See docs/architecture/ontologies.md, "A shape's default read set".

- [#407](https://github.com/linked-fw/core/pull/407) [`3764a57`](https://github.com/linked-fw/core/commit/3764a57b53be3d0691afb980563f1ffc42ad9eab) Thanks [@flyon](https://github.com/flyon)! - Triples reads by object and by predicate, and an IRI-valued graph-record field.
  
  - `TriplesBuilder.toNode({id})` reads the triples whose object is that node, optionally
    `.from(graphs)` (without graphs it looks where a subject read looks).
  - `TriplesBuilder.withPredicate({id})` reads the triples of one predicate; it needs `.from(graphs)`.
    `.withPredicate({id})` on a read narrows it to that predicate.
  - `.exists(target?)` on a triples read: the read with `limit: 1`, `true` when a triple comes back.
  - `TriplesQuery` gains `predicate` and `object`. A read that uses one needs the new query feature
    `triplesPattern` in the dataset's `supports` (`SparqlDataset` lists it); other datasets are
    refused before they are asked. DSL-JSON wire version 1.4.
  - `NamedGraph.attributedTo` (`prov:wasAttributedTo`, an IRI, maxCount 1), on every graph-record
    class: `ShapesGraph.update(g).set({attributedTo: {id}}).replaceContent(c)` writes the mark in the
    same graph query as the content, `set({attributedTo: null})` clears it, and
    `select(g => [g.attributedTo])` reads it as `{id}`. A record field set to `null` is cleared. A record
    field can now be a node (`GraphRecordField` with `nodeKind: 'iri'`, values `{id}`); new terms
    module `@_linked/core/ontologies/prov`.

- [#407](https://github.com/linked-fw/core/pull/407) [`81f3a67`](https://github.com/linked-fw/core/commit/81f3a670a3090feb1b72ca2d8a48e4bca763ad37) Thanks [@flyon](https://github.com/flyon)! - One read method: `IDataset.readQuery(query)` answers every read, by the query's kind.
  
  - `readQuery<Q extends ReadQuery>(query: Q): Promise<ReadResult<Q>>` replaces `selectQuery`,
    `askQuery` and the unreleased `triplesQuery` / `triplesTermsQuery` (no aliases). A select answers
    `SelectResult`, a count a `number`, an ask a `boolean`, a triples read `Triple[]`, a terms read
    `string[]`. `@_linked/core/queries/readQuery` has the types and `readKindOf(query)`,
    `readKindOfJSON(json)` (a wire body's kind, before decoding; refuses writes and graph queries)
    and `readFeaturesOf(query)`. `graphQuery` stays a method of its own: a graph query is a write.
  - New query features `'ask'`, `'triples'` and `'triplesTerms'` (in `ALL_QUERY_FEATURES`; a
    `SparqlDataset` lists them). A read a dataset does not declare is refused before it is sent;
    an ask to a dataset without `'ask'` is still answered, as a select `LIMIT 1`.
    `InMemoryDataset.supports` adds `'ask'`.
  - The dispatch: `QueryDispatch.readQuery`; `resolveRead(target, query)` (the feature checks, the
    ask fallback, the answer checks), `dispatchRead(query, target?)` and
    `assertReadSupported(target, query)` replace `resolveExistence`, `resolveCount`,
    `resolveTriples`, `resolveTriplesTerms`, `dispatchTriplesQuery`, `dispatchTriplesTermsQuery`,
    `assertTriplesTarget` and `assertTriplesTermsTarget`. A router that lists `ALL_QUERY_FEATURES`
    forwards each read through `resolveRead`. Listener event kinds are unchanged.
  - `LinkedStorage.readQuery(query)` replaces the `selectQuery` and `askQuery` statics and routes
    every read as they did. `Transaction.readQuery` runs selects, counts and asks in the
    transaction and refuses triples and terms reads; `TransactionRouter.readQuery` replaces its
    `selectQuery` / `askQuery`.
  - A terms read is a `TriplesTermsQuery` of its own kind, `'triples_terms'`
    (`TriplesBuilder…toTriplesTermsQuery()`, `parseTriplesTermsQuery`, `isTriplesTermsQuery`);
    `TriplesQuery` has no `objects` / `predicates`, and `parseTriplesQuery` refuses them.
  - DSL-JSON wire version 1.10.

- [#407](https://github.com/linked-fw/core/pull/407) [`e15e756`](https://github.com/linked-fw/core/commit/e15e7563dedad3dc436b4ffe5fc5fb2cb51d9f0b) Thanks [@flyon](https://github.com/flyon)! - Grouped selects: `Shape.select((s) => ({key: s.path, n: Expr.count()})).where(…).groupBy('key')` returns a `GroupedSelectBuilder` with `having(field, condition)`, `orderBy(field | fields, direction)`, `limit`, `offset`, `from`, `exec` and its DSL-JSON form. New aggregates `Expr.count()`, `.countDistinct()`, `.min()`, `.max()` (per group, or per row outside a grouped select). Datasets declare the query features they answer in `IDataset.supports` (`SparqlDataset` declares all); a select that needs an undeclared feature is refused before it is sent. DSL-JSON 1.2: such a select carries `op: 'select'` and `requires`. Every count now lowers to `COUNT(DISTINCT …)`, so two counted paths in one select no longer inflate each other. `orderBy` on a plain select refuses an aggregate, and aggregates are refused as update values.

- [#407](https://github.com/linked-fw/core/pull/407) [`7a233db`](https://github.com/linked-fw/core/commit/7a233dbeb4ef06f019fff83ac672987f60be6981) Thanks [@flyon](https://github.com/flyon)! - `$type()` in the select DSL: a node's `rdf:type` values, multi-valued IRI nodes typed `{id}`, on every shape (no property of the shape can shadow it). It works as a field (`Thing.select((t) => [t.name, t.$type()])`), as a group key (`.select((t) => ({kind: t.$type(), n: Expr.count()})).groupBy('kind')`, one group per type, so a node with two types is in two groups), in a where (`t.$type().equals({id: C})`, `.some(…)`, `.none(…)`), as a sort key and on nested paths (`p.bestFriend.$type()`). It answers what the store answers for `rdf:type`, so on an inferring store the stored and the inferred types. `$`-prefixed members are facts about the node, not shape fields; `$type` and `$graph` are reserved query names, and registering a property with either label throws. New: `equals(x)` on a multi-valued relation, which holds when some member is `x` (`p.friends.equals({id})`). DSL-JSON 1.6: the `$type` path segment, in fields, where, sortBy and group keys; `walkPropertyPath` and label selects (`select(['$type'])`) resolve it too. New exports `nodeTypePropertyShape`, `NODE_TYPE_LABEL`, `NODE_TYPE_PROPERTY_ID`.

- [#407](https://github.com/linked-fw/core/pull/407) [`ebed912`](https://github.com/linked-fw/core/commit/ebed912235645849175925c7aad11309b2a183e2) Thanks [@flyon](https://github.com/flyon)! - Select types that match what the query returns.
  
  - A multi-valued literal (`get nickNames(): string[]`, no `maxCount: 1`) in an array select is
    typed as a `string[]` field of the row (`select((p) => [p.nickNames])` was typed as `string[]`
    for the whole row).
  - A single-valued literal on a query path has the expression methods of its type in its type:
    `.where((p) => p.hobby.isDefined())`, `p.name.strlen().gt(3)`, `p.name.lang()`; they already ran.
    `BaseExpressionMethods` adds `lang`, `datatype`, `iri`, `isIri`, `isLiteral`, `isBlank`,
    `isNumeric`, `md5`, `sha256`, `sha512`.
  - A relation on a query path has `isDefined()` and `isNotDefined()` (now reserved names).
  - Fixed: a relation projected bare next to a `where` that traverses it
    (`select((u) => [u.ofKey]).where((u) => u.ofKey.ofShape.equals(…))`) returned `null`; it returns
    its `{id}`.
  - The inline `where` of a primitive (`p.hobby.where((h) => h.equals(…))`) is typed by what it
    answers, `equals`.

- [#407](https://github.com/linked-fw/core/pull/407) [`f58c5d6`](https://github.com/linked-fw/core/commit/f58c5d6ff544f69b696dede142bb3c8e5d507f3d) Thanks [@flyon](https://github.com/flyon)! - Shapeless delete: `Shape.delete(ids)` on the base class deletes nodes whose types the caller does not know. Every triple whose subject is one of the ids, and every triple that links to one, is deleted in every data graph of the dataset: the default graph and each named graph, with or without graph routing (never by way of `graphs.union`, and never the graph registry or a graph it records as a `core:ShapesGraph` or `core:OntologyGraph`). `_keepingIncoming()` keeps the links. IR kind `delete_shapeless`; DSL-JSON 1.3 `{op: 'delete', mode: 'shapeless', ids}` (no shape); SPARQL one update (`VALUES ?x`, the default graph's own pattern, and `GRAPH ?g { {?x ?p ?o} UNION {?s ?p2 ?x} }` over every named graph but the structure graphs; `deleteShapelessToSparql`). A dataset is sent one only when it lists the new query feature `'shapelessDelete'` in `supports` (`SparqlDataset` does). `LinkedStorage` never fans one out: without a target it goes to the one dataset LinkedStorage knows, and is refused when it knows several. It reaches every data graph, so a receiver that runs it for a client decides who may send it. `DeleteQuery.shape` (and `DeleteBuilder.shape`) is now `NodeShapeData | undefined`; `DeleteBuilder.isShapeless` and `requiredFeatures()` are new.

- [#407](https://github.com/linked-fw/core/pull/407) [`ed5fd9c`](https://github.com/linked-fw/core/commit/ed5fd9c1d27994da178aed8023cc1ce0bb230b3c) Thanks [@flyon](https://github.com/flyon)! - `orderBy` sorts by a computed expression (`orderBy((p) => p.hobby.strlen())`), missing values last; before, the key was dropped without a word. An expression holding an aggregate is refused, as an aggregate is, and a callback that returns anything that is neither a path nor an expression is refused instead of ignored. A sort path's inline filter is honoured (`orderBy((p) => p.friends.where((f) => f.name.equals('Anna')).hobby)` sorts by the hobbies of the friends named Anna; the others are kept, last); before, it was dropped. A sort key no longer shares the traversal of a filtered projection, so `select((p) => p.friends.where(…).name).orderBy((p) => p.friends.hobby)` sorts by every friend's hobby.
  
  Fixed: a paged select (or one with a where-aggregate) sorting by a key read through a multi-valued traversal (`p.friends.hobby`) sorted an instance as missing when one of its friends had no hobby (Jena answers `MIN` over such a group as unbound). That key is now computed over the rows that bind it.
  
  `p.friends.nickNames` (a multi-valued literal straight under a multi-valued traversal) no longer throws. A quantifier takes another quantifier as its condition: `p.friends.some((f) => f.$type().equals({id: C}))`, `p.friends.some((f) => f.friends.some(…))`, as an EXISTS inside the EXISTS; DSL-JSON `{"friends.some": {"friends.some": …}}` now decodes. `LinkedStorage` checks every dataset a triples read goes to before it asks the first, so a dataset that cannot answer it (without `triplesPattern`) fails the read wherever it is in the order.
  
  Reserved names: `$`-prefixed names and `and`/`or`/`not` throw at registration; the other reserved names warn. Registering a property whose label starts with `$` throws (any `$` name, not only `$type`/`$graph`). DSL-JSON wire version 1.7: `sortBy` entries `{value, direction}` and `{path: {direction, where, whereIndex}}`; sort directions are read in any case.

- [#407](https://github.com/linked-fw/core/pull/407) [`606aa06`](https://github.com/linked-fw/core/commit/606aa0671bff8fd04d9732d1f340b9f05c210a6d) Thanks [@flyon](https://github.com/flyon)! - A filter further down a sort path or a projection keeps every instance: `orderBy((p) => p.bestFriend.friends.where(…).hobby)` no longer throws, and an instance without a best friend (or without a friend the filter keeps) sorts last; `select((p) => p.bestFriend.friends.where(…).name)` no longer drops the persons without a best friend. A filter before a cast (`p.friends.where(…).as(Employee)`) is kept (it was dropped). DSL-JSON 1.8: a quantifier on a cast relation keeps its cast (`{"pets.as(Dog).some": {"guardDogLevel": 2}}`, was `pets.some` and failed to decode), condition and `sortBy` paths carry `as(X)` casts as fields do, and a `sortBy` filter may name any segment (`whereIndex`; an index that names no segment is refused, in a field too, where it was dropped). Decoding: a quantifier's condition reads the member shape the DSL reads (`sh:node`, the shape targeting `sh:class`, the cast, else core's root `Shape`), never the outer shape; a quantifier may be any operand of `and`/`or`; an empty condition `{}` and an unknown cast label are refused. `not().not()` on a chained quantifier gives the condition back. `FieldSet.pathToStringWithCasts` and `FieldSet.walkPathWithCasts` moved to the internal `castPaths` module.

- [#407](https://github.com/linked-fw/core/pull/407) [`de6d858`](https://github.com/linked-fw/core/commit/de6d8583b1899c6baa08409cd99fa9353afeb4a7) Thanks [@flyon](https://github.com/flyon)! - Sorting never drops an instance, and an instance without a value for a sort key sorts after every instance with one, ascending and descending, for direct and nested paths alike (paged and unpaged selects, `.one()`, a grouped select's `orderBy`, and a nested select's own `orderBy` inside its window). **Visible change:** an `orderBy` on a direct path used to put instances without the value first when ascending; they now come last. An `orderBy` on a nested path (`p.bestFriend.name`, `p.friends.name`) used to return only the instances that have it; it now returns them all. The SPARQL lowering makes a sort path's traversal OPTIONAL and puts `DESC(BOUND(?k))` before each key.
  
  Also fixed: an unpaged select whose `where` holds an aggregate (`p.friends.size().equals(2)`) next to a multi-valued projection applied it per row and matched nobody; it now applies it per instance, through the same sub-SELECT of subjects a page uses. A multi-valued field of a nested entity (`Person.select((p) => p.bestFriend.nickNames)`) mapped to one value; it is now the array of all its values (`[]` when there are none, as on the root), also in a nested select under a multi-valued traversal (`p.friends.select((f) => [f.name, f.nickNames])`). An ungrouped select that projects an aggregate now sorts by a path it does not project. The metamodel's `PropertyShape.path` (`sh:path`) now declares `maxCount: 1`, as SHACL does, so a nested read (`NodeShape.select((ns) => [ns.properties.select((ps) => [ps.path])])`) keeps returning one node.

- [#407](https://github.com/linked-fw/core/pull/407) [`0e55079`](https://github.com/linked-fw/core/commit/0e550795cccfa591d0bc91559e1599059db4ad42) Thanks [@flyon](https://github.com/flyon)! - Store transactions. `LinkedStorage.begin()` (or `LinkedStorage.transaction(async (tx) => …)`)
  opens a transaction that binds to a store at its first query (`exec(tx)`) and calls the store's
  `beginTransaction()`; every later query carries the txId (`query.txId`, and `txId` on DSL-JSON,
  now version 1.5) and is sent at once; `tx.commit()` / `tx.rollback()` end it, and a failed query
  rolls it back. A store declares `'transactions'` in `IDataset.supports` and implements
  `beginTransaction()`, `commit(txId)` and `rollback(txId)`. A store without support
  (`SparqlDataset`) warns once and runs the queries directly; a second store in one transaction gets
  its own, with a warning that the two are not atomic. A query with a txId is refused by a store
  that does not declare support. New `InMemoryDataset` (`@_linked/core/memory/InMemoryDataset`)
  holds transactions for real (snapshot, swap on commit, 30 s idle expiry) and answers a subset of
  queries. `QueryFeature` gains `'transactions'` (not in `ALL_QUERY_FEATURES`). New exports: `Transaction`,
  `TransactionEndedError`, `inTransaction`, `txIdOf`.

- [#407](https://github.com/linked-fw/core/pull/407) [`620c278`](https://github.com/linked-fw/core/commit/620c27892b7e496d765cb73c14c821d18db88c12) Thanks [@flyon](https://github.com/flyon)! - The ontology and shape syncs can follow the storage routing. New module
  `@_linked/core/shapes/syncTargets` (server only):
  
  - `graphSyncTargets()` tells, per package, the datasets of its shape graph (every dataset one of
    its shapes routes to, plus those of the `sh:NodeShape` / `sh:PropertyShape` shapes) and of its
    ontology graph (also wherever a shape targeting one of its classes routes, and the datasets of
    the ontology term shapes), and the datasets of the app's single-owner shape graph. Without pins
    everything goes to the default dataset.
  - `syncShapeGraphsRouted()` and `syncOntologiesRouted()` run the per-dataset syncs once per target
    dataset with that dataset's packages (each package's text read once, the same bytes everywhere),
    drop a package graph routing no longer sends to the default dataset there, report one left in
    another dataset (`leftovers`), and report a dataset that fails (`failed`) while the others sync.
  - `graphContent()` answers what the `'package'`-mode syncs would write (text, hash, sources) for
    each package and for the app's graph, writing nothing.
  - `SHAPE_SHAPE_CLASSES` and `ONTOLOGY_TERM_CLASSES` move here from `@_linked/server`.
  
  `syncShapeGraphs(ds)` and `syncOntologies(ds)` are unchanged. `syncParsedOntologies`,
  `packageSources`, `readOntologyRecords` and `readShapesRecords` are exported for the routed syncs.

- [#407](https://github.com/linked-fw/core/pull/407) [`55e5568`](https://github.com/linked-fw/core/commit/55e5568aa1ea21ab37e244ba22b17fa5d9dd39db) Thanks [@flyon](https://github.com/flyon)! - Triples reads: a graph read and a subject read, without a shape.
  
  - `NamedGraph.readContent(graph)` (and on every graph-record class: `DraftGraph.readContent(g)`)
    reads every triple of a graph, routed like that class's graph queries.
  - `TriplesBuilder.forNode({id})` reads one subject's triples, optionally `.from(graphs)`; without
    graphs it looks where a shapeless ask looks. Both take `.limit(n)`.
  - The answer is `Triple[]` (`{subject, predicate, object, graph?}`): IRIs as `{id}`, blank nodes as
    `{id: '_:label'}`, literals as `{value, datatype, language?}`.
  - A triples read (`TriplesQuery`, `kind: 'triples'`) goes to `IDataset.readQuery`, only to a
    dataset that declares the `'triples'` query feature; `SparqlDataset` answers it with one SELECT
    (`triplesToSparql`, `mapSparqlTriplesResult` in `@_linked/core/sparql`). `LinkedStorage` routes
    it. `TriplesQuery` is plain data, checked at a wire boundary with `parseTriplesQuery`.

- [#407](https://github.com/linked-fw/core/pull/407) [`58bd3cc`](https://github.com/linked-fw/core/commit/58bd3cc807116fb14d4389c360e49e939a6b34ab) Thanks [@flyon](https://github.com/flyon)! - Terms reads: which of a list of terms occur, in one query.
  
  - `TriplesBuilder.toNode([{id}, …])` and `withPredicate([{id}, …])` (static and on a read) take a
    list of terms. `.whichExist(target?)` answers the `Set` of the listed IRIs that some triple of the
    read has in that position; `.exists()` on such a read asks whether any does. A terms read has no
    `exec()`.
  - A terms read is a `TriplesTermsQuery` (`kind: 'triples_terms'`, `objects` or `predicates`, one
    list per read). It goes to `IDataset.readQuery`, only to a dataset that declares the
    `'triplesTerms'` and `'triplesPattern'` query features. `SparqlDataset` answers it with
    `SELECT DISTINCT ?t WHERE { VALUES ?t { … } FILTER EXISTS { … } }`, one query per 400 terms
    (`TRIPLES_TERMS_PER_QUERY`); `LinkedStorage` sends it to every dataset and joins the answers.
    New exports: `triplesTermsToAlgebra`, `triplesTermsToSparql`, `mapSparqlTriplesTermsResult`.

### Patch Changes

- [#407](https://github.com/linked-fw/core/pull/407) [`bc8d50d`](https://github.com/linked-fw/core/commit/bc8d50d179efdd5431478d061a4d9ce76b6b2b3e) Thanks [@flyon](https://github.com/flyon)! - `.select()`, `.where()` and `.selectAll()` on a plural relation whose value shape has no authored class (a data-only `sh:node`, or `sh:class` only) no longer throw "Cannot read properties of undefined (reading 'shape')": they resolve the members' shape through the relation, as `.some()` / `.every()` / `.none()` already do.

- [#407](https://github.com/linked-fw/core/pull/407) [`b49c1c1`](https://github.com/linked-fw/core/commit/b49c1c1ee943ba556fceb1b87f30f99429ba43c3) Thanks [@flyon](https://github.com/flyon)! - `LinkedStorage` logs a notice, once per call site, when a shapeless read that names no dataset is
  sent to more than one dataset: a subject read (`TriplesBuilder.forNode({id})` without `.from()`)
  or a shapeless ask (`Shape.exists(iri)`, `AskBuilder.forNode(iri)`). The notice gives the number
  of datasets and the fix: pass a dataset (`Shape.exists(iri, dataset)`, `.exec(dataset)`) or, for a
  subject read, name graphs with `.from(graph)`. Nothing is logged with one dataset or an explicit
  dataset.

- [#407](https://github.com/linked-fw/core/pull/407) [`535b31a`](https://github.com/linked-fw/core/commit/535b31a8be69540f4cd6f8e6309c507acbd6ef0a) Thanks [@flyon](https://github.com/flyon)! - The query-feature check before dispatch no longer throws when evaluating a select or where callback fails; the error surfaces when the dataset lowers or serializes the query, as it did before the check existed.

- [#407](https://github.com/linked-fw/core/pull/407) [`2d72926`](https://github.com/linked-fw/core/commit/2d72926cbadc03e289d5636893420c93bde35ed2) Thanks [@flyon](https://github.com/flyon)! - Graph-registry records: a record field given an empty list (for example `OntologyGraph.create({..., sources: []})`, or `.update(g).set({sources: []})`) is now left out of the generated SPARQL instead of producing `<p> ;`, which every SPARQL endpoint refused as a parse error. On an update the field's old values are still deleted, so setting a list field to `[]` clears it.

- [#407](https://github.com/linked-fw/core/pull/407) [`6464ae7`](https://github.com/linked-fw/core/commit/6464ae7029495753af4cbf65349b0fdf0cd65322) Thanks [@flyon](https://github.com/flyon)! - `QueryBuilder.fromJSON` reads a `nullSubject` query back as `.for(null)` built it: its `toJSON()` no longer gains a `limit: 1`.

- [#407](https://github.com/linked-fw/core/pull/407) [`4f82a42`](https://github.com/linked-fw/core/commit/4f82a422e79e6f80f1e379705f508fccea3c9bc5) Thanks [@flyon](https://github.com/flyon)! - Registering a property labelled `and`, `or` or `not` throws again, next to the `$`-prefixed names. `$`-prefixed names and `and`/`or`/`not` throw; the other reserved names warn. A shape loaded as data is still only reported.

- [#407](https://github.com/linked-fw/core/pull/407) [`82547c7`](https://github.com/linked-fw/core/commit/82547c7a4c639994ff909fededccf6e607504510) Thanks [@flyon](https://github.com/flyon)! - `limit` and `offset` on a select page over the root subjects instead of SPARQL solution rows: a page holds `limit` instances, each with all its values, and an instance is never split across two pages. An `orderBy` on a multi-valued path sorts an instance by its lowest value ascending and its highest descending, ties broken by IRI. `.one()` reads the first instance with all its values. Grouped selects still count groups.

## 2.45.0

### Minor Changes

- [#405](https://github.com/linked-fw/core/pull/405) [`1240c0a`](https://github.com/linked-fw/core/commit/1240c0aa641a133d3afdab2c66986c723e19517a) Thanks [@flyon](https://github.com/flyon)! - `core:Package rdfs:subClassOf npm:Package` (`https://linked.cm/ont/npm/Package`, by IRI; core does
  not depend on `@_linked/npm`): a Linked package is an npm package, so a shape for a package kind
  may extend `@_linked/npm`'s `NpmPackage`.

- [#405](https://github.com/linked-fw/core/pull/405) [`25109b4`](https://github.com/linked-fw/core/commit/25109b408421d7e65729a06b4ab6c74eb39bfbdd) Thanks [@flyon](https://github.com/flyon)! - Ontology status values: class `core:OntologyStatus` with the named individuals `core:Draft`,
  `core:ReadyForReview` and `core:Published` (`https://linked.cm/ont/core/…`), in `core.ttl` and on
  `coreOntology`. An ontology states its status as `adms:status <iri>`.

- [#405](https://github.com/linked-fw/core/pull/405) [`8262e09`](https://github.com/linked-fw/core/commit/8262e09b48a4361397faddb78fabb1ea564d0704) Thanks [@flyon](https://github.com/flyon)! - Package kinds `core:OntologyPackage` and `core:AssetPackage` (`rdfs:subClassOf core:Package`),
  exported as `coreOntology.OntologyPackage` / `coreOntology.AssetPackage`.
  
  Removed (small breaking changes): the `npm:` module (`@_linked/core/ontologies/npm`, the
  `http://purl.org/on/npm/` terms; npm's terms are now `@_linked/npm` on `https://linked.cm/ont/npm/`),
  `core:packageName` and `core:ontologyTriples` with the `OntologySync.packageName` /
  `ontologyTriples` properties, and the ontology sync's default-graph fallback with its exports
  `ontologySyncNodeIri`, `toNTriplesLine`, `ontologyTriplesText`, `ontologySyncHash` and the
  result's `fallback`. A store without graph queries is now refused by the `'package'` and shared
  `ontologyGraph` modes with an error naming the store; `'default'` still serves it. The
  `'package'` mode no longer removes per-package `OntologySync` nodes an earlier sync left.

- [#405](https://github.com/linked-fw/core/pull/405) [`f18c8eb`](https://github.com/linked-fw/core/commit/f18c8eb02af586f943c818b67e5099a2636ab2a6) Thanks [@flyon](https://github.com/flyon)! - `isRegisteredPackage(name)` and `getRegisteredPackageNames()` (`@_linked/core/utils/Package`) say
  which packages `linkedPackage()` registered, so callers no longer read `globalThis._linked._packages`.
  Fixes: the callbacks waiting on a shape (value-shape links, the deferred tighten-only comparison)
  run for a shape with no decorated properties of its own; `.some()` / `.every()` / `.none()` and
  property access on a plural relation to a data-only shape (or a `sh:class`-only relation) no longer
  throw; `registerInstalledOntologies` hands `importModule` a `/`-separated path.

- [#405](https://github.com/linked-fw/core/pull/405) [`70a6b01`](https://github.com/linked-fw/core/commit/70a6b01ccc4fd0c815565167e11167b39df39771) Thanks [@flyon](https://github.com/flyon)! - Outside production, an update by id that matched no node says so.
  
  `update().for({id})` on an absent id (or an id with properties but no `rdf:type`) writes nothing and still resolves with the fields it was given. A `SparqlDataset` now follows such an update with one `ASK` whether the subject is typed where the update's WHERE looked (its `WITH` graph, every graph of a routed read set, or the default graph), and `console.warn`s naming the id and the shape, and pointing to `upsert()`, when it is not. The result does not change and a failing check is ignored. Skipped when `NODE_ENV` is `production` (no `ASK` is sent), for an upsert, a bulk update (`forAll`/`where`) and a shape without a `targetClass`.

### Patch Changes

- [#405](https://github.com/linked-fw/core/pull/405) [`0faee8b`](https://github.com/linked-fw/core/commit/0faee8bab41ecb33bcc7768174adaa0d72942e59) Thanks [@flyon](https://github.com/flyon)! - `package.json` says what this package is in `"linked": {"kind": "library"}` instead of `"linkedPackage": true`, which the CLI and server no longer read.

## 2.44.0

### Minor Changes

- [#400](https://github.com/linked-fw/core/pull/400) [`cb5864c`](https://github.com/linked-fw/core/commit/cb5864c089043338d0212b1e6fea0a722324dee3) Thanks [@flyon](https://github.com/flyon)! - An update of an absent id writes nothing, and routed reads follow an inverse path where it is stored.
  
  - **Breaking: `update().for({id})` on a node that does not exist is a no-op.** Its WHERE now requires the subject's type, `FILTER(EXISTS { <id> rdf:type ?t })` (any type), in the default graph, under `WITH <g>` and inside `GRAPH ?g_w`. Before, an absent id got its properties written with no `rdf:type`, a node no shape-scoped select finds (unrouted, or a shape routed to one graph); an id with properties but no type (an untyped half-node) is not updated either. The call still resolves with the id and the fields it was given: a SPARQL update does not report what it changed. Use `upsert()` when the node may be absent; it is unchanged. A shape without a `targetClass` (which can only be updated by id) still writes whatever node it names.
  - **The graph lookup of a routed change finds the subject by its type.** When a shape's read set holds several graphs, `{ SELECT DISTINCT ?g_w … GRAPH ?g_w { <s> a ?o } }` replaces `<s> ?p ?o`, so an untyped half-node in one graph no longer decides where an update, upsert or delete runs. An upsert next to such a half-node creates the node in its routed graph. (A shape without a `targetClass` is still found by any triple.)
  - **Routed reads through `^<p>` read the stored triple.** Under graph routing, `?a ^<p> ?b` whose ends may live in different graphs is written `?b <p> ?a` and read in `?b`'s graphs, in selects (a traversal, or the path read as a value: `w.articles`, `w.articles.size()`), where clauses (`EXISTS` included), counts and asks: `Writer.select((w) => w.articles.title)` with `Writer.articles = ^author` finds the articles in their own graph. Before, the triple was read in the writer's graph and matched nothing.
  - **Other complex paths across routed graphs are refused on reads, as on writes.** A sequence, alternative, `*`, `+` or `?` path between ends that may live in different graphs throws `GraphQueryError('unsupported-query-kind')` before anything is sent (a select wraps it as its error's `cause`). Ends that both read the same one graph compile as before, and so do a path to a literal and an alternative of forward IRIs (`<a>|<b>`), which are stored with their subject; a write through such an alternative, refused before, now runs too. Apps without graph routes compile reads byte for byte as before.

## 2.43.0

### Minor Changes

- [#398](https://github.com/linked-fw/core/pull/398) [`8170773`](https://github.com/linked-fw/core/commit/8170773f1bc9a4bed0b5409fa4321db3458c0990) Thanks [@flyon](https://github.com/flyon)! - Client builds no longer contain `loadOntologyFiles`'s dynamic `import()`. `@_linked/core/ontology/loadOntologyFiles` has `browser` and `react-native` export conditions that resolve to a stub, which rejects with a "server only" error; Node (`import`/`default`) still gets the real module. Core's own ontology modules now import it by that package specifier, so a Vite browser build or a Metro (Expo) export of an app on core has no `import(variable)` from it, and a React Native app no longer needs a Babel plugin to compile with Hermes.
  
  A test environment that sets the `browser` condition (jest's `jsdom` environment, Vitest's browser environments) gets the stub too, so `loadData()` rejects there; run such tests with a Node environment.

- [#398](https://github.com/linked-fw/core/pull/398) [`8170773`](https://github.com/linked-fw/core/commit/8170773f1bc9a4bed0b5409fa4321db3458c0990) Thanks [@flyon](https://github.com/flyon)! - A property path step can no longer reach a query verbatim. A string step is written as a prefixed name only when it is one SPARQL `PN_PREFIX ':' PN_LOCAL` token with a registered prefix; every other step goes through `formatUri` (`<…>` plus the IRI check). So a stored `sh:path` step such as `rdf:type?o.?s?p?o.FILTER(true)#` is one IRI, not extra patterns, and a `urn:prop:a` step in a complex path is now `<urn:prop:a>` instead of a parse error. The path parser keeps `<urn:…>` as an `{id}` step. Paths are also checked when they load (`normalizePropertyPath`, `fromWire`, `ShapeCatalog.from`, `registerRuntimeShape`): a step that is neither a prefixed-name token nor an absolute IRI throws the new `InvalidPropertyPathError`. `collectPathUris` now returns the full IRI of a registered prefixed-name step, so its PREFIX is declared.
  
  Behaviour changes:
  
  - A string step whose prefix is not registered is written as `<prefix:local>` rather than `prefix:local`, and warns once per prefix (except bare-IRI schemes such as `urn:` and `mailto:`). Import the ontology that registers the prefix before querying.
  - A shape whose stored path has a refused step fails to load: `ShapeCatalog.from` throws for the whole catalog. Write such a step as `{id}` (a hierarchical IRI with `?`, `*`, `+`, `(` or `!` in it is refused as a bare string).

### Patch Changes

- [#398](https://github.com/linked-fw/core/pull/398) [`8170773`](https://github.com/linked-fw/core/commit/8170773f1bc9a4bed0b5409fa4321db3458c0990) Thanks [@flyon](https://github.com/flyon)! - `loadStores` rethrows a store constructor's error as `loadStores: alias "<alias>" (<store>): <message>`, with the original error as `cause`.

## 2.42.1

### Patch Changes

- [#395](https://github.com/linked-fw/core/pull/395) [`f2a7e26`](https://github.com/linked-fw/core/commit/f2a7e261f4f4ada1cfc3ea8be06e5711a8e79a1e) Thanks [@flyon](https://github.com/flyon)! - README: new "Using ontology terms" section (under Shapes). Import a vocabulary module as a
  namespace (`import * as schema from '@_linked/schema/ontologies/schema'`), prefer its accessors
  over `{id}`, and use `{id}` only for a namespace without a module. No code changed.

## 2.42.0

### Minor Changes

- [#393](https://github.com/linked-fw/core/pull/393) [`c143ad6`](https://github.com/linked-fw/core/commit/c143ad60e3ad6f2e66535caf1dfdc2054c2f94c8) Thanks [@flyon](https://github.com/flyon)! - The graph targets (`ontologyGraph`, `shapeGraph`) are one global setting of the process, set by the host, instead of a store setting. New `setGraphTargets({ontologyGraph?, shapeGraph?})` and `getGraphTargets()` (root export and `@_linked/core/utils/graphTargets`); with nothing set both are `'package'`. Each call is checked and replaces both settings. `syncOntologies`, `syncShapeGraphs`, the `graphs.allOntologies` / `graphs.allShapes` expansion, the probe and the other-mode warnings read it. The state lives on `globalThis` (`sharedState('@_linked/core', 'graphTargets')`), so every copy of core sees one setting. `@_linked/server` sets it from `LINKED_ONTOLOGY_GRAPH` / `LINKED_SHAPE_GRAPH`; a frontend sets nothing.
  
  **Breaking** (the per-store paths are removed):
  
  - `SparqlOptions.ontologyGraph` and `SparqlOptions.shapeGraph`;
  - `SparqlDataset.setGraphTargets()` and `SparqlDataset.graphTargets()`;
  - `IDataset.setGraphTargets?()` and `IDataset.graphTargets?()`;
  - `graphTargetsOf(ds)` (use `getGraphTargets()`);
  - `loadStores`' second argument (`LoadStoresOptions`, `{graphTargets}`) and its handling of `config.ontologyGraph` / `config.shapeGraph` (a config is passed to the store verbatim).
  
  Every copy of core in a process must be at this version or later (an older copy's stores read targets of their own). `loadStores` warns about an entry whose config still sets `ontologyGraph` / `shapeGraph`. A host that set targets on a store calls `setGraphTargets` once at boot, before it loads its stores and runs the syncs.

## 2.41.0

### Minor Changes

- [#390](https://github.com/linked-fw/core/pull/390) [`deb31f5`](https://github.com/linked-fw/core/commit/deb31f5d8817fe177451a870e43e3111349daa82) Thanks [@flyon](https://github.com/flyon)! - Configurable graph targets for the ontology and shape syncs. A store takes two settings, `ontologyGraph` and `shapeGraph` (`SparqlOptions`, `store.setGraphTargets()`, or a datasets config entry's `config` read by `loadStores`), each `'package'` (the default, unchanged), `'default'`, or an absolute graph IRI. A host fills unset ones from `LINKED_ONTOLOGY_GRAPH` / `LINKED_SHAPE_GRAPH` (`graphTargetOptionsFromEnv(env)`, `loadStores(config, {graphTargets})`); core never reads `process.env` for them. An invalid value fails when the store is built, naming the setting.
  
  - **A shared graph IRI:** one `OntologyGraph` (feeding the hierarchy) or `ShapesGraph` holds every package's data, rebuilt whole in one update when any package changes. Its record lists `packageHashes` (new field, `core:packageHash`) and `sources` (`{package}/{file}`).
  - **`'default'`:** the whole ontology in the default graph. When the combined hash changes, one update deletes every package-owned term (subjects in a registered package's ontology namespace and subjects of a package's current Turtle, with their outgoing triples and the blank nodes under them) and inserts every package's data. Subjects outside that set are never touched. Shapes use the default-graph `syncShapes`. New optional `IDataset.replaceDefaultGraphTerms` (implemented by `SparqlDataset`) and `probeDefaultGraphInference`, which tests the default graph in that mode.
  - **Readers follow the mode:** `graphs.allOntologies` / `graphs.allShapes` read the package graphs, the shared graph or the default graph.
  - **No copies:** a sync that finds another mode's data logs one warning and leaves it. Switching modes means clearing first (README, "Ontology and shape graphs").
  - `syncShapes` rewrites a shape keeping the links other nodes hold to it (`core:isExtending`, `sh:node`); before, the rewrite deleted them.
  - Sync results gain `target` (the mode written) and `fallback` (a store without graph queries took the default-graph sync instead).
  - The `OntologyGraph` and `ShapesGraph` shapes gain `packageHashes`, so core's `shapes.ttl` and its shape graph change once.

## 2.40.1

### Patch Changes

- [#388](https://github.com/linked-fw/core/pull/388) [`bcde3c6`](https://github.com/linked-fw/core/commit/bcde3c61c3615fe9088c48b2d8dfe99bcc32f312) Thanks [@flyon](https://github.com/flyon)! - The ontology sync probes the store only before it writes its first package graph, so a sync with nothing to write sends no request beyond its reads (an unforked branch stays unforked). No probe answer keeps a copy of the class hierarchy in the default graph any more: on every store with graph queries the sync writes package graphs only and removes what an earlier sync kept in the default graph. A store that infers only from the default graph, or not at all, gets one warning that class-scoped reads miss subclass instances. Such a store (for example `ghcr.io/linked-fw/fuseki:6.2.0-1`, which infers only from the default graph) loses the default-graph hierarchy it inferred from, so superclass reads stop returning subclass instances there: move it to a store that infers from the registered graphs (`ghcr.io/linked-fw/fuseki:6.2.0-2`).

## 2.40.0

### Minor Changes

- [#386](https://github.com/linked-fw/core/pull/386) [`44ca0c4`](https://github.com/linked-fw/core/commit/44ca0c42f0c3fc86270e8b044b387b4f79633afa) Thanks [@flyon](https://github.com/flyon)! - Routed writes are correct when shapes live in different graphs. Apps without graph routes compile byte-identical SPARQL; the changes below apply only under routing.
  
  - **A delete by id removes incoming links in every graph that may hold one.** `Person.delete({id})` with persons in a people graph and articles in an articles graph now also removes the article's `author` link. The graphs are the read sets of every shape that declares a property whose value shape is the deleted shape, a super-shape (the base `Shape` included) or a sub-shape of it, plus the subject's own graph set. The update gets a `GRAPH ?g_in { ?s ?p2 <id> }` template and a `VALUES ?g_in { … }` branch in its WHERE. A delete that keeps incoming links, and the bulk deletes (which never remove incoming links), are unchanged.
  - **Where clauses and computed fields read a linked node in its own graphs.** `Article.update(…).where((a) => a.author.name.equals('x'))`, `Article.deleteWhere(…)` with the same filter (`EXISTS` patterns included), and computed updates such as `p.bestFriend.name.ucase()` read the linked node in its value shape's read set. That read is a `GRAPH <g>`, or a `VALUES ?g { … }` with `GRAPH ?g`, block nested in the mutation's own graph. The templates stay in the subject's graph. A node reached through `contains`, and a link that stays inside the subject's one graph, compile as before. An inverse path (`^<author>`) into another graph is read the stored way round (`?article <author> ?person`) in the linked node's graph. Any other complex path (a sequence, an alternative, a repetition) into a node in another graph is refused with `GraphQueryError('unsupported-query-kind')`. It is still one update per mutation.
  - **An update-where that links an existing node into a `contains` property is checked against the owners' graph.** When the shape's read set is one graph (or `.into()` names one), a node that lives in another graph is refused, as for a change by id. When the read set holds several graphs, the update-where is refused with `GraphQueryError('unsupported-query-kind')` before anything is sent. Name the graph with `.into()`, or link per owner with `.for(id)`.
  - **A routed store needs `SparqlOptions.mapGraphName`** for a delete by id whose links may be held in the default graph as well as named graphs. That is the case under any routes, because core's own shapes link to the base `Shape`. A store without it gets `GraphQueryError('unsupported-query-kind')`. Routed reads that mix the default graph with named graphs already need it, and `@_linked/fuseki`'s `FusekiStore` sets it.
  - **`MutationEffects.graph`** is unknown for a routed delete by id whose links may be held in another graph than the subject's, so the live queries reading those links are re-run.

## 2.39.4

### Patch Changes

- [#384](https://github.com/linked-fw/core/pull/384) [`3dbef28`](https://github.com/linked-fw/core/commit/3dbef2807f0030014867eee551019d69fb61705d) Thanks [@flyon](https://github.com/flyon)! - Fixes from the named-graphs review.
  
  - The ontology sync probes the store once per dataset before it moves the class hierarchy out of
    the default graph: a probe `subClassOf` in a temporary registered graph and a typed instance in
    a second graph, read back through the normal query path. The ontology data always goes into
    package graphs; the default-graph hierarchy is removed only when the store infers from the
    registered graphs. Otherwise it stays, and the sync warns once. Stale probes are swept. A package
    graph create that another process won is replaced instead of failing the sync.
    `probeHierarchyInference` and `resetHierarchyInference` are in `@_linked/core/ontology/hierarchyProbe`.
    The README's "Store requirements" now says what core needs from a store.
  - Graph queries carry their conditions inside the update. Of two concurrent `graph_create`s exactly
    one writes and the other gets `graph-exists`. A replace or patch that races a drop writes nothing
    instead of leaving a half record. A `graph_create` of a graph that holds triples without a record
    is refused (`graph-exists`) instead of replacing them.
  - A record-only graph update (`OntologyGraph.update(g).set({…})`) reports `changed: true`.
  - The graph registry cache lives on `globalThis`, so every copy of core in a process shares it.
  - `fromJSON`, `DeleteBuilder.fromJSON` and `lowerMutationJSON` take `{refuseKeepIncoming: true}`
    so a receiver can refuse `keepIncoming` from callers it does not trust.
  - An `'own'` graph route of a package slugged `import` is allowed. Only a graph named exactly like
    an imported graph is refused.
  - Live queries fold a local change with one remote echo only. A `feed` and an `app` change, or a
    second remote change with the same effects, each refetch.

## 2.39.3

### Patch Changes

- [#381](https://github.com/linked-fw/core/pull/381) [`cc75774`](https://github.com/linked-fw/core/commit/cc75774b63b7626c63e791ca1c2214c071c823cd) Thanks [@flyon](https://github.com/flyon)! - A nested create without `__id` now returns the id it was written under. `Shape.create({…, author: {name: 'Ann'}})` used to return `author: {id: ''}`; the store now mints the nested ids before it compiles the write, so the result (of `create`, `update` and `upsert`) carries the same IRI the node was stored under, and a `select().for({id})` finds it. A nested value written as a blank node (a blank-capable `sh:nodeKind`) still has no id. The minting step is exported as `mintNestedIds(ir, options)` from `@_linked/core/sparql` for stores that compile mutation IR themselves.
  
  Under graph routing, a nested create two or more levels deep whose innermost node belongs in the mutation's own graph, the default graph or a named one (an article in the default graph, its author routed to another graph, her photo back in the default graph) no longer fails with `Invalid IRI for SPARQL output: null`: that node is written into the mutation's graph, in create, update, upsert and update-where.

## 2.39.2

### Patch Changes

- [#379](https://github.com/linked-fw/core/pull/379) [`9a1e874`](https://github.com/linked-fw/core/commit/9a1e874dbc48d9263b43e30dce0bdc6391b0a3e2) Thanks [@flyon](https://github.com/flyon)! - Shape-graph cleanup works over remote datasets: keep-incoming deletes are now carried in DSL-JSON

## 2.39.1

### Patch Changes

- [#377](https://github.com/linked-fw/core/pull/377) [`4999d98`](https://github.com/linked-fw/core/commit/4999d985a04a4b23973b27b6732635fa4b4e9ce3) Thanks [@flyon](https://github.com/flyon)! - Ships `lib/esm/data/shapes.ttl` (core's own shapes) in the package.

## 2.39.0

### Minor Changes

- [#374](https://github.com/linked-fw/core/pull/374) [`c706cc1`](https://github.com/linked-fw/core/commit/c706cc16c27fb395a886f8c5dfe97f5211dd7d8f) Thanks [@flyon](https://github.com/flyon)! - Graph routes state intent, and graph routing lives only in code.
  
  - `setDatasetForShapes(store, shapes, {graph: 'own'})` puts each shape in its own graph, `{DATA_ROOT}/graph/{package slug}/{shape name}` (the package the shape was registered by, slugged as package IRIs are; the shape IRI's last segment, case kept). `{graph: dataGraph('slug')}` routes to `{DATA_ROOT}/graph/{slug}`. An absolute graph IRI stays accepted. `setShapeGraphs` takes the same forms.
  - `DATA_ROOT` is the store's: the new optional `IDataset.dataRoot()` (`SparqlDataset.dataRoot()` returns `SparqlOptions.dataRoot`, the root it mints ids under), else the process's `DATA_ROOT`. It is joined whenever the routing is read; a route that needs a root the store lacks is refused then. `getShapeGraphs` returns the resolved IRIs.
  - `dataGraph`, `OWN_GRAPH` and the types `GraphRoute`, `DataGraphRoute` are exported from `@_linked/core/ontologies/graphs` and the index, next to `graphs`; `dataRootOf(dataset)` from `@_linked/core/utils/graphRouting` and the index.
  
  **Breaking changes**
  
  - The datasets config's per-alias `graphs` key is removed (it was never released): `parseDatasetsConfig` no longer checks it, `DatasetEntry.graphs` is gone, and `loadStores` routes nothing from it and warns. Route shapes in code instead.
  - A route string that is not `'own'` or an absolute graph IRI is refused with the new message (`'own', dataGraph('slug') or an absolute graph IRI`).

- [#374](https://github.com/linked-fw/core/pull/374) [`2c894e3`](https://github.com/linked-fw/core/commit/2c894e31ff290e50eda6f772de42b6225aa0da34) Thanks [@flyon](https://github.com/flyon)! - Graph routing: storage rules pick the named graph of a shape, per dataset.
  
  - `LinkedStorage.setDatasetForShapes(dataset, [shapes], {graph})` pins shapes to a dataset and routes their instances to a graph there (the variadic form stays). `setShapeGraphs`, `getShapeGraphs`, `unsetShapeGraph` and `graphRoutingFor` are exported for composite datasets.
  - A shape's graph is its own route, else its nearest routed super-shape's, else the default graph; its read set adds its sub-shapes' graphs and the read sets of the shapes that own it (`contains`).
  - Routed reads: each subject group reads its shape's set (`GRAPH <g>`, `FROM NAMED` with `GRAPH ?g`, `VALUES ?g` for a narrower type-checked subject); a set holding the default graph is read without `FROM NAMED`, through `VALUES` with the store's name for it. Without routes every query compiles exactly as before.
  - `.from()` with `graphs.default` among other graphs now reads (through `VALUES`) on a store that maps the default graph.
  - Routed writes: a create writes the shape's graph (`INSERT DATA { GRAPH <g> … }`); an update, upsert or delete writes the graph the subject lives in (`WITH <g>`, or, when the shape's read set holds several graphs, `GRAPH ?g` found in the same update over `VALUES` of the read set; an upsert of a subject found nowhere creates it in the shape's graph). Owned nodes live in the owner's graph; the owned-link check refuses a node that lives in another graph. `.into(graph)` on create, update and delete builders, checked against the routing (`GraphQueryError('graph-not-routed')`) and never carried in DSL-JSON.
  - `SparqlOptions.namedGraphUriParameter`: the `FROM NAMED` set goes to the transport (`SparqlDataset.executeSparqlSelectWithNamedGraphs`, which refuses by default).
  - A nested node a create, update or upsert does not own (not `contains`) is written into its own shape's routed graph, in the same update (one `GRAPH` block per graph); the link to it stays in its holder's graph, and owned nodes stay with their owner.
  - A shape's read set also covers the owners of its sub-shapes (a photo shape reads the graph of an album that owns panorama covers).
  - A route to a graph the store manages itself is refused with `GraphQueryError('graph-name-read-only')`, naming the shape and the graph: a portable name, the registry, a package ontology or shape graph (`…/pkg/{slug}/graph/…`), the app's `{DATA_ROOT}/graph/shapes` (`dataGraph('shapes')`) and `{DATA_ROOT}/graph/import/…`.
  - Live queries: `QueryDependencies.graphs` and `MutationEffects.graph`; the matcher skips a template that does not read the written graph. A change and its remote echo fold when their graphs agree or one has none (`effectsHash` leaves the graph out; `graphsFold` compares it).
  
  **Breaking changes**
  
  - Under routing, reads and writes of routed shapes (and of shapes whose sub-shapes or owners are routed) leave the default graph: data written before a route was added stays where it was and is no longer read for that shape.
  - `GraphQueryErrorCode` gains `graph-not-routed`: an exhaustive `switch` or `Record<GraphQueryErrorCode, …>` over the codes needs the new case (the published `@_linked/server`'s `queryPlane.ts` has one; its next core bump adds it).
  - Mutation IR kinds gain an optional `graph` (and `writeGraphs` on changes to existing subjects); `SparqlDeleteInsertPlan` gains `graphIn`; a store that builds its own SPARQL from the IR must honour it (or refuse a mutation that has one).
  - Under routing, an update of a subject found in no graph of its shape's read set writes nothing (an upsert creates it).
  - `.from([graphs.default, …])` is no longer refused on a store with `mapGraphName`; it reads the default graph with the others.
  - `toJSON()` of a create, update or delete builder with `.into()` throws instead of dropping the graph (a client that sent it to a remote dataset was written into the routed graph without knowing).
  - The mutation plans gain `SparqlInsertDataPlan.elsewhere` and `SparqlDeleteInsertPlan.insertElsewhere` (the blocks of nested nodes in other graphs), and `IRDeleteMutation` an internal `keepIncoming`; a store that builds its own SPARQL from the plans or the IR must honour them.
  - `ownedLinkTypesQuery(ids)` no longer takes a graph (it is the check without routing).

- [#374](https://github.com/linked-fw/core/pull/374) [`200037d`](https://github.com/linked-fw/core/commit/200037d9017b04221f28bf101e7b93a35be16d4a) Thanks [@flyon](https://github.com/flyon)! - Shape graphs: each package's shapes in its own named graph, written from a deterministic `shapes.ttl`.
  
  - `@_linked/core/shapes/shapesToTurtle`: `shapesToTurtle(shapes, {prefixes})` writes shapes as deterministic Turtle (fixed prefix block, subjects sorted, `a` first, predicates sorted, one statement per line; blank nodes only for complex `sh:path` values, inline under their one IRI subject). `packageShapes(pkg)` and `packageShapesTurtle(pkg)` give a package's registered shapes and their `shapes.ttl` (what `linked build` writes to `lib/esm/data/shapes.ttl`); `singleOwnerShapesTurtle(shapes)` gives the generated single-owner shapes for an app's own shape graph.
  - `@_linked/core/shapes/syncShapeGraphs`: `syncShapeGraphs(ds, {force, packages, turtleFor, appShapes, orphanScope})` replaces a package's graph `{package IRI}/graph/shapes` (a `ShapesGraph` record) whole when its hash (`linked-shape-graph/1`) differs, writes the app's generated shapes to the app's graph, removes once the shapes an earlier sync wrote into the default graph (each shape's own description: its triples, the blank nodes under them and its owned subtree; the links other default-graph shapes hold to it, such as `core:isExtending` and `sh:node`, stay), and falls back to `syncShapes` on a store without graph queries.
  - `NamedGraph.patchContent`: a delete body may hold blank nodes; each blank-node structure is deleted as a pattern through the IRI subject it hangs off (the shape's concise bounded description).
  
  **Breaking changes**
  
  - Shapes are stored as declared: `syncShapes`/`syncShape` (and the shape graphs) write a shape's own property shapes plus `core:isExtending`, no longer copies of the inherited ones. A reader of stored shapes that relied on the copies must follow `core:isExtending`. `SHAPE_HASH_VERSION` is 3, so the next default-graph sync rewrites every stored shape once.
  - `sh:and` and `sh:xone` lists are written with IRI cells (`{shape IRI}/and/0`, …) instead of blank cells.
  - The property readers (`getPropertyShapes(shape, true)`, `getPropertyShape`) end the inheritance chain of a shape known only as data at the root `Shape`: such a shape now lists the root's `label` and `type`, which it previously had only through the stored copies.
  - A `graph_patch` whose delete body holds blank nodes is no longer refused: a store that implements `graphQuery` itself must delete each blank-node structure through its IRI subject, or refuse it.

## 2.38.1

### Patch Changes

- [#372](https://github.com/linked-fw/core/pull/372) [`b550dd8`](https://github.com/linked-fw/core/commit/b550dd82de7b444458c82bf6bf39f271cbb95423) Thanks [@flyon](https://github.com/flyon)! - `registerInstalledOntologies` no longer loads a second copy of a package under `linked start`. It
  used to import each package's built `lib/esm/ontologies/*.register.js` by file path: Node's copy
  next to the one Vite's SSR runner bundles (the cli's dual-copy guard reported "TWO COPIES"), or
  the built `lib` next to the `src` a workspace package resolves to (core warned that 2 copies of the
  shape registry had loaded). When the host loader that `loadStores` also reads is set
  (`Symbol.for('@_linked/core:importModule')`, set by `linked start`), each register module of a
  package that the app resolves to that directory is now imported through it by specifier
  (`<name>/ontologies/<prefix>.register`), so it is the same module the app's own imports get. Such
  a package registers this way also when it was never built. Without the host loader (a built app,
  the cli's build check) nothing changes.

## 2.38.0

### Minor Changes

- [#370](https://github.com/linked-fw/core/pull/370) [`4232366`](https://github.com/linked-fw/core/commit/42323665e7ad48c18dd12383108c848cf24ce5c0) Thanks [@flyon](https://github.com/flyon)! - Named graphs: whole-graph operations with automatic records in a graph registry.
  
  - `IDataset.graphQuery(query)` runs `graph_create`, `graph_replace`, `graph_patch` and `graph_drop`; `SparqlDataset` implements it as one SPARQL update per query (body and registry record in one transaction).
  - `NamedGraph`, `OntologyGraph`, `ShapesGraph` and `DraftGraph` (`@_linked/core/shapes/NamedGraph`, built-in shapes): `OntologyGraph.create({id, package, version}).withContent(c)`, `NamedGraph.replaceContent(iri, c)`, `NamedGraph.patchContent(iri, {insert, delete})`, `OntologyGraph.update(iri).set({...})` (optionally `.replaceContent(c)` / `.patchContent(p)`), `OntologyGraph.delete(iri)`, `OntologyGraph.iriFor(pkg)`; `select()` reads the registry. Server-only.
  - Portable graph names in `@_linked/core/ontologies/graphs`: `graphs.default`, `graphs.union`, `graphs.allOntologies`, `graphs.allShapes`, `graphs.registry`; writes to them are refused.
  - `SparqlDataset` refuses store-reserved graph names through the protected `isReservedGraphName(iri)` (default: `urn:x-arq:`).
  - Typed refusals: `GraphQueryError` with `code` `unsupported-query-kind`, `graph-not-registered`, `graph-name-read-only`, `graph-exists` (`isGraphQueryError`); `parseGraphQuery` checks a graph query that arrived as JSON.
  - Terms: `core:OntologyGraph`, `core:ShapesGraph`, `core:DraftGraph`, `core:contentHash`, `core:feedsHierarchy`, `core:package`, `core:version`; `sd:NamedGraph`, `sd:name` (`@_linked/core/ontologies/sd`).
  - `deleteInsertPlanToSparql` honours `plan.graph` (emits `WITH <g>`).
  
  **Breaking changes**
  
  - `IDataset.graphQuery` is required. A dataset without graph support implements it by throwing `unsupportedGraphQuery(query)`. Core's callers treat a dataset without the method as `unsupported-query-kind` at runtime, so an older dataset class keeps working until it is updated.
  - `IDataset.updateQuery`, `createQuery` and `deleteQuery` are required (a read-only dataset implements them by throwing).
  - `IDataset.askQuery` is optional: an ask on a dataset without it is answered with a select `LIMIT 1` (a shapeless ask is refused there).
  - `QueryDispatch` gains an optional `graphQuery`, and `QueryDispatchEvent` a kind `'graph'` (an exhaustive switch over event kinds no longer type-checks).
  - Core's built-in shapes gain `NamedGraph`, `OntologyGraph`, `ShapesGraph` and `DraftGraph` (shape sync writes them like the other built-ins).

- [#370](https://github.com/linked-fw/core/pull/370) [`e1a9364`](https://github.com/linked-fw/core/commit/e1a9364ea4bb994b1baca62bbadcf82be08040c0) Thanks [@flyon](https://github.com/flyon)! - The ontology sync writes each package's whole ontology data into its own named graph.
  
  - `syncOntologies(ds?, {force, packages, orphanScope})` (same signature and result) creates or replaces `{package IRI}/graph/ontology` per package in one graph query, recorded in the graph registry as an `OntologyGraph` (`package`, `sources`) that feeds the store's class hierarchy. The body is sent as N-Triples (one blank-node prefix per file).
  - Skipped by a content hash per package: `ontologyGraphHash(texts)`, SHA-256 of `linked-ontology-sync/2\n` + the package's raw data file texts, recorded as the graph's `core:contentHash`. Every dataset rewrites its graphs once on the first boot with this version.
  - After a package's graph is written, the hierarchy the earlier sync kept for it in the default graph (the lines its `OntologySync` node lists, except those another node lists) is removed, then the node. Hand-written default-graph axioms stay.
  - `orphanScope: 'all'` drops the ontology graphs of packages no longer registered.
  - A store without graph queries (`unsupported-query-kind`, or a dataset without `graphQuery`) keeps the earlier default-graph sync; `OntologySync`, `ontologySyncHash`, `ontologyTriplesText`, `ontologySyncNodeIri` and `toNTriplesLine` stay for it, deprecated.
  - `nTriplesFromTurtle(texts, sources?)` in `@_linked/core/ontology/hierarchy`.
  
  **Breaking changes**
  
  - The sync requires `ghcr.io/linked-fw/fuseki:6.2.0-2` or a store that builds its class hierarchy from the graph registry. On `6.2.0-1` the hierarchy is read from the default graph only, which this sync empties of package hierarchies: inference loses every synced class. Move every store to `6.2.0-2` before an app runs this core.
  - Ontology data (labels, comments, the hierarchy) moves out of the default graph into package graphs: a reader that queried it in the default graph finds nothing there; read the package graphs (`graphs.allOntologies`) instead.

- [#370](https://github.com/linked-fw/core/pull/370) [`abf272c`](https://github.com/linked-fw/core/commit/abf272c8bc263ae040d716e2122966271c39a4a8) Thanks [@flyon](https://github.com/flyon)! - Reads from named graphs.
  
  - `.from(graph | graph[])` on select, count and ask builders (`.count()` and `.exists()` keep it), carried as `graphs` in DSL-JSON and in the IR. Portable names are expanded by the store: `graphs.allOntologies` / `graphs.allShapes` to the graphs the registry lists of that kind, `graphs.default` alone to the default graph, `graphs.union` alone through `SparqlOptions.mapGraphName`.
  - `SparqlDataset` compiles one graph as `GRAPH <iri> { … }` and several as `FROM NAMED` with one `GRAPH ?g` block per subject; a set that expands to no graph answers `[]`, `0` or `false` without a request.
  - `SparqlOptions.isolateLinkedTypeChecks` (store-level): a linked subject's inferred type check goes in a second `GRAPH ?g` block (same rows; faster on Jena). No query the DSL builds today has such a check.
  - `SparqlOptions.mapGraphName(iri)`: a store's name for `graphs.default` / `graphs.union`.
  - A per-process, per-dataset cache of the graph registry: updated by the store's own graph queries, dropped by `invalidateGraphRegistry(dataset?)` (on `SparqlDataset` and as a package export), re-read after 30 seconds (`GRAPH_REGISTRY_MAX_AGE_MS`). `SparqlDataset` subclasses key it with the protected `graphRegistryKey()`.
  - `SparqlGraph` takes a graph variable (`{type: 'graph', variable, inner}`); `SparqlSelectPlan` and `SparqlAskPlan` gain `dataset: {fromNamed}`.
  - `NamedGraph.select()` reads `graphs.registry` through the same path.
  
  **Breaking changes**
  
  - `SparqlGraph` is a union of `{iri}` and `{variable}`: code that reads `node.iri` of a graph node must handle the variable form.
  - `graphs.default` or `graphs.union` together with other graphs in `.from()` is refused (`unsupported-query-kind`).

## 2.37.2

### Patch Changes

- [#367](https://github.com/linked-fw/core/pull/367) [`04b9532`](https://github.com/linked-fw/core/commit/04b953216dfb92812c55479c1f2758a2400b187a) Thanks [@flyon](https://github.com/flyon)! - Ship the ontology data files `core.ttl` and `npm.ttl`, which 2.37.0 and 2.37.1 left out.

## 2.37.1

### Patch Changes

- [#365](https://github.com/linked-fw/core/pull/365) [`121b2f9`](https://github.com/linked-fw/core/commit/121b2f9e33026107520eef9f915ad141e91fe580) Thanks [@flyon](https://github.com/flyon)! - Restore `autoLoadOntologyData` as a deprecated no-op so servers built against earlier core versions keep loading.

## 2.37.0

### Minor Changes

- [#363](https://github.com/linked-fw/core/pull/363) [`96eb886`](https://github.com/linked-fw/core/commit/96eb8864198fa0c5b2c47ee3d601f9b25f7491da) Thanks [@flyon](https://github.com/flyon)! - Ontology data as Turtle, ontology sync, the shape check, tighten-only overrides, SHACL metamodel
  terms.
  
  Breaking changes:
  
  - Ontology data is Turtle only. A package's `loadData()` returns `string[]` (the Turtle text of
    each data file); JSON(-LD) ontology data is no longer loaded: it is skipped with one warning.
  - `autoLoadOntologyData` is removed. Nothing loads ontology data at registration; the ontology
    sync writes the hierarchy into the store.
  - `PropertyShapeData.group` is a `NodeReferenceValue` (`sh:group` is an IRI to a
    `PropertyGroup`), no longer a literal.
  - Core's built-in shapes are now eight (`OntologySync` and `PropertyGroup` join them); code that
    counts or lists them sees two more.
  
  Added:
  
  - `@_linked/core/ontology/loadOntologyFiles`: a package's `loadData` reads its Turtle data
    (`src/data/<name>.ttl`) relative to the ontology module. `linkedOntology` records every
    ontology in a registry (`getRegisteredOntologies()`); `loadData` is optional.
  - `@_linked/core/ontology/hierarchy`: `hierarchyFromTurtle`, `subClassClosure`,
    `definedTermsFromTurtle` (server only, `n3` loaded on demand).
  - `@_linked/core/ontology/syncOntologies`: writes each package's `rdfs:subClassOf` triples into a
    dataset, skipped by a content hash stored on a built-in `OntologySync` node per package.
    `force` re-inserts every listed triple, repairing a dataset that lost them.
  - `@_linked/core/shapes/checkShapeHierarchy`: shape `extends` against the class hierarchy,
    borrowed target classes, mirror packages (`linkedPackage(name, {mirrors})`) and overrides that
    widen the inherited class. `@linkedShape({sharedTargetClass: true})` exempts a shape that shares
    its class on purpose (`PathList`).
  - Tighten-only: an override inherits the datatype, class, value shape and `contains` it does not
    restate, so its generated SHACL gains them. A decorated override that widens what it inherits
    throws at registration (the cases are listed with the store requirement); shapes known only as
    data warn for every case.
  - The SHACL metamodel gains `sh:name`, `sh:targetSubjectsOf`, `sh:deactivated`, `sh:message`,
    `sh:severity`, `sh:and`/`sh:xone`/`sh:not` (node shapes), `sh:flags`, `sh:languageIn`,
    `sh:uniqueLang`, `sh:qualifiedMinCount` and nested `sh:property` (property shapes), and the
    built-in `PropertyGroup`.

- [#363](https://github.com/linked-fw/core/pull/363) [`def5cd9`](https://github.com/linked-fw/core/commit/def5cd98b5b7441e121cfd1f8863161f7d5b4de5) Thanks [@flyon](https://github.com/flyon)! - The class hierarchy in memory, `validateByClass`, and multiple inheritance in the shape check.
  
  No breaking changes.
  
  - `@_linked/core/ontology/classHierarchy` (browser-safe): `superClassesOf(iri)` and
    `subClassesOf(iri)`, reflexive and transitive, over the shape tree's edges (a shape targeting C
    that extends one targeting D gives `C ⊑ D`) plus the ontology triples set with
    `setOntologyHierarchy(triples)`.
  - `@_linked/core/ontology/hierarchy`: `loadOntologyHierarchy()` parses every registered package's
    ontology data and sets it. `syncOntologies` sets it from its own parse; `checkShapeHierarchy()`
    without a `hierarchy` loads it.
  - `validateByClass(data, {types?, mode?, maxDepth?})`: validates a node against every registered
    shape that targets one of its types or a superclass of one, the in-process counterpart of SHACL
    class targeting. No known type, or no shape, validates nothing and says so (`sh:Info`).
  - The shape check's `subclass-without-extends`: when a shape already extends an in-scope shape of
    a superclass, a superclass shape off that extends chain (multiple inheritance) is a warning, not
    an error.

- [#363](https://github.com/linked-fw/core/pull/363) [`114c938`](https://github.com/linked-fw/core/commit/114c938cf9dd06fd9ee72bc401519aff74229e16) Thanks [@flyon](https://github.com/flyon)! - Core requires a store with RDFS class inference and the ontology hierarchy synced
  (`syncOntologies`; with Fuseki, the inferring image `ghcr.io/linked-fw/fuseki`).
  
  Breaking changes:
  
  - The store requirement: class-scoped reads and bulk mutations, the owned-link check, the owned
    walk and the single-owner constraint rely on the store inferring `rdf:type` through
    `rdfs:subClassOf`. On a store without inference, subclass instances are no longer found
    through their superclass, and a link to one is refused.
  - Tighten-only overrides throw (see "New errors" below), and a `label` accessor on any predicate
    other than `rdfs:label` throws at load.
  - `SHAPE_HASH_VERSION` 2: the next shape sync rewrites every stored shape once.
  - xsd `Bytes` is removed (not an XSD term).
  
  Changes:
  
  - The owned-link check accepts the value shape's `targetClass` and the property's `sh:class`; a
    subclass instance passes through its inferred type (registered sub-shapes are no longer listed).
  - The generated single-owner constraint names one `sh:class` (the declaring class) instead of an
    `sh:or` of every registered sub-shape's class. `SHAPE_HASH_VERSION` 2: the next shape sync
    rewrites every stored shape once.
  - Owned-walk cycle hops are typed `?n a <C>`. A sub-shape's guarded edge is not followed when a
    shape on a subclass of its class (from the in-memory hierarchy) holds the predicate as a plain
    property; an edge already followed under a more general guard is not repeated.
  - Bulk mutations are documented as polymorphic, like select and count.
  - New errors (tighten-only): a decorated override that changes its `datatype`, names a value
    `shape` that is not the inherited one or a sub-shape of it, declares `contains: false` over an
    owning property, or changes its path, and a new label redeclaring an inherited path, now throw
    at registration. The shape check's `override-not-tightened` (a class that is not
    the inherited class or a subclass of it) is an error for a decorated shape; data-only shapes
    stay warnings. Every shape inherits the base `Shape`'s `label` (`rdfs:label`), so a `label`
    accessor on any other predicate is a changed path and now throws at load: use `rdfs:label`, or
    name the accessor differently.
  - A refused override found while another shape registers (its value shape, named by
    `[package, name]`) no longer leaves that shape half-registered: every pending callback runs and
    the first error is thrown at the end.
  - `NodeShape` and `PropertyShape` carry typed accessors for every metamodel property
    (`sh:name`, `sh:targetSubjectsOf`, `sh:deactivated`, `sh:message`, `sh:severity`, …), so a
    select over them type-checks.

- [#363](https://github.com/linked-fw/core/pull/363) [`d0624fc`](https://github.com/linked-fw/core/commit/d0624fcdc90a6df1e3b02ddbd69e906810a9ca5b) Thanks [@flyon](https://github.com/flyon)! - `@_linked/core/ontology/registerInstalled` (server only): `registerInstalledOntologies(packageDirs)`
  imports `<dir>/lib/esm/ontologies/*.register.js` of each package directory and returns the names
  of the packages it registered, so an app that deep-imports a package's shape files still syncs and
  checks that package's ontology data. A directory without register modules is skipped silently; a
  register module that throws is warned about and its package left out.
  
  No breaking changes.

- [#363](https://github.com/linked-fw/core/pull/363) [`fc93c9f`](https://github.com/linked-fw/core/commit/fc93c9f5d7fce75b2d3867070f7830b3d392fec3) Thanks [@flyon](https://github.com/flyon)! - Lists can page by subject. `.orderBy((p) => p)` (already emitted as `ORDER BY ?subject`) now
  survives the DSL-JSON wire: the subject sorts as the empty path `{"": "ASC"}`, which `fromJSON`
  used to reject. A node in a query gains `str()` (SPARQL `STR`), so a page continues after the last
  IRI it returned: `.where((p) => p.str().gt(lastId)).orderBy((p) => p).limit(n)`. `str` joins the
  reserved query names (a property labelled `str` is warned about at registration).
  
  Breaking change: a property labelled `str` is no longer reachable through the query builder
  (`str` answers the DSL method); rename its accessor.

- [#363](https://github.com/linked-fw/core/pull/363) [`4730d09`](https://github.com/linked-fw/core/commit/4730d090bcfd9b79984d7186d5a793d2b8edff4d) Thanks [@flyon](https://github.com/flyon)! - `registerInstalledOntologies(packageDirs, options?)` takes `options.importModule`: a package
  directory without built register modules (`lib/esm/ontologies/*.register.js`) but with
  `src/ontologies/*.register.ts` (a workspace package in dev) registers through it, e.g. Vite's
  `ssrLoadModule`. Without the option such a directory is skipped, as before.
  
  No breaking changes.

- [#363](https://github.com/linked-fw/core/pull/363) [`45f7b56`](https://github.com/linked-fw/core/commit/45f7b56304259862c1b9efc2c81da05de782aa46) Thanks [@flyon](https://github.com/flyon)! - Ontology data: labels, descriptions and types for every term.
  
  - Core registers its own vocabulary (`core:`, `https://linked.cm/ont/core/`) and `npm:`
    (`http://purl.org/on/npm/`) with `linkedOntology`, from `ontologies/linked-core.register` and
    `ontologies/npm.register`, which core's index imports. Each module exports `dataFiles` and
    `loadData`.
  - `src/data/core.ttl` (20 terms) and `src/data/npm.ttl` (2 terms), copied into `lib/esm/data/`:
    the ontology node (`dcterms:title`, `dcterms:description`, `owl:versionInfo`) and every term
    typed (`owl:Class`, `owl:ObjectProperty` or `owl:DatatypeProperty`) with an English label and
    comment, in the deterministic Turtle form. The ontology sync now records `@_linked/core`.

## 2.36.4

### Patch Changes

- [#360](https://github.com/linked-fw/core/pull/360) [`ceefb2d`](https://github.com/linked-fw/core/commit/ceefb2de265036ff555aa7b07b950d40bfbf8b0a) Thanks [@flyon](https://github.com/flyon)! - Query building is back to 2.36.1 speed. A failed `isLinkedInstance` check no longer reads `Object.getPrototypeOf` and `Object.prototype` by their global names on every call, returns at once for plain objects, arrays and functions, and memoises per class; `FieldSet` checks query proxies before the `FieldSet` and `ExpressionNode` class checks. Values from another copy of core are still recognised everywhere they were.

## 2.36.3

### Patch Changes

- [#357](https://github.com/linked-fw/core/pull/357) [`5985c51`](https://github.com/linked-fw/core/commit/5985c51ded778653187f5934c3b1c9fec169f10b) Thanks [@flyon](https://github.com/flyon)! - `isLinkedInstance` memoises its prototype-chain lookup per prototype, so a repeated failed check is
  one WeakMap and one Map lookup instead of a walk. This recovers most of the query-building time
  2.36.2 added: select +50% → +17%, create +30% → +20% against 2.36.1 (medians). The rest is tracked
  in backlog 058.

## 2.36.2

### Patch Changes

- [#355](https://github.com/linked-fw/core/pull/355) [`9b811aa`](https://github.com/linked-fw/core/commit/9b811aa2d4ec0a8ab9d5ecc259ab58bb5014ff74) Thanks [@flyon](https://github.com/flyon)! - A second copy of core in one runtime now sees the same module state and accepts the other copy's
  values. The query-context map and its listeners, `LinkedFileStorage`'s stores, `LinkedErrorLogging`'s
  logger, `Prefix`'s maps, ontology registrations and `autoLoadOntologyData`, the default page limit
  (`DEFAULT_LIMIT` follows `setDefaultPageLimit` from any copy; new `getDefaultPageLimit()`), package
  publish roots, node-shape callbacks, catalog adapters and `Shape.typesToShapes` are kept with
  `sharedState`. New `brandLinkedClass(Cls, pkg, name)` and `isLinkedInstance(value, Cls)` extend the
  error brands to any class: core brands `Shape`, `ShapeSet`, `CoreSet`, the six query builders,
  `PendingQueryContext`, `FieldSet`, `PropertyPath`, `ExpressionNode`, `ExistsCondition` and the five
  query-proxy classes, and its own class checks use `isLinkedInstance`. `UnresolvedShapeError` is now
  branded, so `isLinkedError(err, UnresolvedShapeError)` matches one thrown by another copy.

## 2.36.1

### Patch Changes

- [#353](https://github.com/linked-fw/core/pull/353) [`20a88f7`](https://github.com/linked-fw/core/commit/20a88f789a1f11054dca6907ba9e1d09cb0165b9) Thanks [@flyon](https://github.com/flyon)! - Errors for a shape that does not resolve name the scope only while a scoped `ShapeCatalog` is active (`withShapeCatalog`), as `Shape class not found for <Place> (property 'home' of '<Person>' points at it; not among the shapes in scope 'p1#main')`. Against the global registry the message ends after "points at it" (`… (property 'home' of '<Person>' points at it)`), and an error for a query's own shape is just its opening sentence. The opening of each message and the `shapeIri`, `property`, `propertyIri`, `ownerShapeIri` and `catalog` fields are unchanged.

## 2.36.0

### Minor Changes

- [#349](https://github.com/linked-fw/core/pull/349) [`c68a46a`](https://github.com/linked-fw/core/commit/c68a46acab79aa36ba0d5282f01af535ac5253b6) Thanks [@flyon](https://github.com/flyon)! - Add `sharedState(pkg, name, init)`, which keeps module state on `globalThis` under `Symbol.for('<pkg>:<name>')` so two copies of a module share it, and `brandLinkedError(Cls, pkg, name)` with `isLinkedError(err, Cls)`, which recognises an error thrown by another copy of its defining module, where `instanceof` does not.

## 2.35.1

### Patch Changes

- [#350](https://github.com/linked-fw/core/pull/350) [`77a7b77`](https://github.com/linked-fw/core/commit/77a7b778fba33e91413e6037221b8db65544c405) Thanks [@flyon](https://github.com/flyon)! - Errors for a shape that does not resolve name the property that points at it, the shape that declares that property, and the active catalog: `Shape class not found for <Place> (property 'home' of '<Person>' points at it; catalog 'p1#main' does not hold it)`. The errors stay plain `Error`s (and `ShapeValidationError` for `validate`), now thrown as `UnresolvedShapeError` with `shapeIri`, `property`, `propertyIri`, `ownerShapeIri` and `catalog` fields. `fromJSON` no longer reads a relation's sub-fields against the parent shape when the relation's value shape does not resolve; it throws the same error.

## 2.35.0

### Minor Changes

- [#343](https://github.com/linked-fw/core/pull/343) [`84ddff8`](https://github.com/linked-fw/core/commit/84ddff8fc91a773296461da6983237ba1a1f8c31) Thanks [@flyon](https://github.com/flyon)! - ShapeCatalog and withShapeCatalog: build and run queries against a catalog without registering it.
  
  `ShapeCatalog.from(shapes, {name})` builds an immutable set of shapes (core's six built-ins always included from core's code); `withShapeCatalog(catalog, fn)` makes it the shapes every registry accessor reads while `fn` runs. Builders, field sets and IRs capture the catalog and re-enter it when they are lowered, compiled or live-tracked later, so one shape IRI can mean different shapes in different catalogs at once. `fromJSON(json, {catalog})` decodes against a catalog; the wire format is unchanged. Registry caches are kept per catalog, and an app that never uses a catalog runs as before.
  
  `syncShapes` now also writes core's six built-in shapes (`Shape`, `NodeShape`, `PropertyShape`, `List`, `PathNode`, `PathList`) into the dataset, with the same hash skip as every other shape. The first sync after upgrading writes them once; after that a sync rewrites one only when its hash changes, which happens when processes on different core versions sync the same dataset (each rewrites the built-ins its version describes differently). Under `orphanScope: 'ownedNamespaces'` core's namespace is never pruned. A `ShapeCatalog` ignores built-in rows in its data and resolves the six from code.

## 2.34.0

### Minor Changes

- [#344](https://github.com/linked-fw/core/pull/344) [`705b1fa`](https://github.com/linked-fw/core/commit/705b1fa1d82a8933ee8b4a9d4791b8eb7764874b) Thanks [@flyon](https://github.com/flyon)! - `loadStores` imports stores through a host-supplied loader when one is set. A host that runs the app through another module loader puts a function `(specifier: string) => Promise<unknown>` on `globalThis[Symbol.for('@_linked/core:importModule')]`; `loadStores` calls it with each entry's `store` specifier unchanged and builds the store from the namespace it resolves to. Without it, `loadStores` uses the native `import()` as before. `linked start` (dev) sets it so a store named in a datasets file comes from the same copy of its package as the app's own import of it.

## 2.33.0

### Minor Changes

- [#340](https://github.com/linked-fw/core/pull/340) [`666e74c`](https://github.com/linked-fw/core/commit/666e74c8fc0b92d76c1cbcd4941738cd0c82ab5c) Thanks [@flyon](https://github.com/flyon)! - Shape sync skips unchanged shapes. Each synced NodeShape now stores `core:shapeHash`, a SHA-256 of the canonical data the sync writes for it (property shapes, `sh:in` lists, paths and generated single-owner shapes included). `syncShapes()` reads the stored hashes of all code shapes in one select and returns a delete→create thunk only for shapes whose hash is missing or differs, so syncing an unchanged app writes nothing and the plan length is the number of shapes actually written (plus pruned orphans). `syncShape()` does the same check inside its thunk. Shapes stored by earlier versions have no hash and are rewritten once. New option `force: true` (on `syncShapes` options and as a third `syncShape` argument) rewrites regardless — use it to repair a shape whose stored subtree was changed outside shape sync, which the hash does not detect.

## 2.32.0

### Minor Changes

- [#338](https://github.com/linked-fw/core/pull/338) [`83e9a51`](https://github.com/linked-fw/core/commit/83e9a519593c92448bb1492af92a3701d46d9750) Thanks [@flyon](https://github.com/flyon)! - Ownership of `contains` values is now decided **per property**, everywhere. Until now a property owned its values when *any* registered shape declared its predicate `contains`, so a plain property on such a predicate (say a user shape's `schema:image`, which `@_linked/schema` declares `contains` on `Thing.image`) deleted its old value on replace and class-checked links.
  
  **A plain property on a predicate another shape declares `contains` no longer deletes or class-checks.** Replacing, unsetting or set-removing its value only changes the edge; deleting its subject leaves the value in place; linking any `{id}` through it is allowed. To keep the old behaviour for such a property, declare `contains: true` (with a `shape`) on it.
  
  **Deleting an owner deletes everything it owns.** The cleanup walks shapes, not predicates: from the owner's shape it follows that shape's `contains` properties to their value shapes, then their `contains` properties, and so on. Deeper owned values now go with their owner even when their shape is not `dependent` (before, only `dependent`-typed descendants were deleted below the first level). When a value is typed with a registered sub-shape of the declared value shape, the `contains` properties that sub-shape adds are followed too, from nodes of that class only. Such a property is not followed through the parent (warned once with the cause) when the sub-shape has no `targetClass`, shares it with a super-shape, or shares it with another shape that holds the same predicate as a plain property through a simple path. A copy of a sub-shape that adds nothing (same class, or no `targetClass`) is skipped silently.
  
  Recursion: a shape owning its own kind (list cells, replies) is followed to any depth; any other cycle is followed hop by hop, each hop checked against the declaring class, for at most `MAX_OWNED_RECURSION` (4) re-entries per path — deeper values are left in place. `rdf:nil` is never deleted. A delete whose owned walk exceeds `OWNED_BRANCH_WARNING` (64) branches logs a warning. Both constants are exported from `@_linked/core/sparql/irToAlgebra`.
  
  **`contains` without a `shape` now throws** when the class is decorated: the walk needs a value shape to follow. Add the value's `shape`, or drop `contains` — a blank value is deleted through a blank-capable `nodeKind` without it. Core's own `PropertyShape.path` and the shape-less `PathNode` slots no longer declare `contains`.
  
  **`dependent` is deprecated** and has no effect. It is still accepted, and shape sync still persists it as `core:dependent`. Core's own shapes no longer declare it.
  
  **The generated single-owner constraint counts only owners of the declaring class.** `sh:maxCount 1` (every subject counted) becomes a qualified count over the declaring `targetClass` and every registered sub-shape's class, so a plain reference from another class conforms:
  
  ```turtle
  <…/Thing/image.singleOwner/owners> sh:path [ sh:inversePath schema:image ] ;
      sh:qualifiedValueShape [ sh:or ( [ sh:class schema:Thing ] [ sh:class ex:Project ] ) ] ;
      sh:qualifiedMaxCount 1 .
  ```
  
  With one class the qualified shape is `[ sh:class C ]`. A declaring shape without `targetClass` gets no constraint (sync warns once). Re-sync to rewrite stored constraints. New metamodel accessors: `PropertyShape.qualifiedValueShape`, `PropertyShape.qualifiedMaxCount`, `NodeShape.class`, `NodeShape.orShapes` (`sh:or`), and the `shacl.qualifiedValueShape` / `qualifiedMaxCount` / `or` terms.
  
  **Removed:** `collectContainment` and `buildOwnedCascade` (exported from `@_linked/core/sparql/irToAlgebra`), which implemented the predicate rule, and the `sharedPredicate` field of `OwnedLink`. Nothing replaces them; to ask whether a property owns its value, read its own `contains`.
  
  **No longer done:** the next sync no longer deletes the IRI-named path nodes versions before 2.30 wrote; it leaves them unreferenced.
  
  See README "Owned properties" and `docs/architecture/owned-values.md`.

## 2.31.0

### Minor Changes

- [#336](https://github.com/linked-fw/core/pull/336) [`742d0a2`](https://github.com/linked-fw/core/commit/742d0a24496a84cdb6c14cb8eb6b9e705998df33) Thanks [@flyon](https://github.com/flyon)! - A nested create is now written as a blank node when the **property** that holds it allows blank nodes through its `nodeKind`. This replaces the `__blank: true` node-data key added in 2.30.0, which is removed.
  
  **Minting follows the property's `nodeKind`:**
  
  | `nodeKind` | nested value without an id | with an id |
  |---|---|---|
  | unset, `shacl.IRI` (the `objectProperty` default), `shacl.IRIOrLiteral` | IRI (as before) | IRI |
  | `shacl.BlankNodeOrIRI` | blank node | IRI |
  | `shacl.BlankNode`, `shacl.BlankNodeOrLiteral` | blank node | error |
  | `shacl.Literal` | error | error |
  
  ```ts
  @objectProperty({path: ex.geo, shape: GeoPoint, maxCount: 1, nodeKind: shacl.BlankNodeOrIRI})
  declare geo: GeoPoint;
  
  // <place1> ex:geo _:b0 . _:b0 ex:lat "52.1" .
  await Place.create({geo: {lat: '52.1'}}).withId(place1);
  ```
  
  A blank node is written with its field triples only, without `rdf:type`. Nothing about it is sent in DSL-JSON: the side that runs the mutation decides from its own shapes. **Upgrade the side that lowers mutations (the server) first:** a 2.30.x server lowering DSL-JSON from this version writes complex `sh:path` values as IRI nodes again, since the `__blank` key it read is no longer sent.
  
  **Blank values are deleted with what holds them.** Deleting the subject (by id, `.all()`, `.where()`), replacing or unsetting the property, deleting or replacing an owned (`contains`) child, and the containment cascade delete the blank value and the blank nodes below it, following only blank-capable properties. Only blank nodes are deleted, never an IRI the structure refers to, and `contains` is no longer needed for it. This replaces the `contains`-based blank-node cleanup of 2.30.0 and the bulk deletes' blank-node cleanup.
  
  **Refused with an error** (not supported yet): an `update` / `upsert` / `updateWhere` whose new value would be a blank node, and an id of the form `_:…` used to link, `update().for()` or delete by id.
  
  **Shape sync is unchanged.** `PropertyShape.path` and the path operator slots are declared `shacl.BlankNodeOrIRI`, and path lists use a new `PathList` shape (`@_linked/core/shapes/PathList`), so sync writes the same blank `sh:path` structure as 2.30.0, byte for byte (pinned by a test against the 2.30.0 output). `PathNode.alternativePath` now declares `PathList` as its value shape; `List`, `rdfList()` and `sh:in` lists are unchanged.
  
  **Removed:** `__blank` on `NodeDescriptionValue`, `IRNodeData.blank`, and the `__blank` DSL-JSON key. Only shape sync used it. A `__blank` key in mutation data is now rejected as an undeclared property.
  
  See README "Blank-node values (`nodeKind`)" and `docs/architecture/owned-values.md`.

## 2.30.1

### Patch Changes

- [#334](https://github.com/linked-fw/core/pull/334) [`d3e5d5f`](https://github.com/linked-fw/core/commit/d3e5d5f485aa6d7048d0ffdb28639e802719908d) Thanks [@flyon](https://github.com/flyon)! - A mutation sent as DSL-JSON now keeps the concrete shape of its nested values, so it validates and writes the same as when it runs in-process.
  
  **What was wrong.** A nested value whose shape differs from the property's declared value shape is sent with `__shape`. `fromJSON()` and `lowerMutationJSON()` read that shape to decode the value's fields, then dropped it, and the mutation was checked against the declared shape instead:
  
  - a subclass value under a base-typed property was rejected because of its subclass-only fields (`Invalid property key: department. The shape Person does not have …`);
  - any nested value under a property that declares no value shape, such as `PropertyShape.path`, was rejected with `the property declares no shape for its values`. A shape sync that reaches its dataset over the mutation wire could not write an inverse, alternative or `*`/`+`/`?` path.
  
  **What works now.** The decoded value carries its shape as the reserved `shape` key, and both decode paths validate and lower it against that shape:
  
  ```ts
  Person.create({friends: [{shape: Employee, name: 'Eve', department: 'Research'}]});
  ```
  
  That form now also works in-process: the `shape` key of a nested value may name a subclass of the property's declared shape, where before it had to be the declared shape itself. A `shape` that is not the declared shape or a subclass of it is still rejected. A `__shape` naming a shape the receiver has not registered now fails in `fromJSON()` too, as it already did in `lowerMutationJSON()`, instead of quietly validating against the declared shape.

## 2.30.0

### Minor Changes

- [#332](https://github.com/linked-fw/core/pull/332) [`9b76457`](https://github.com/linked-fw/core/commit/9b764574df910900d4242b59e0007758f9f5dfd6) Thanks [@flyon](https://github.com/flyon)! - Shape sync now writes complex SHACL property paths as blank nodes, so SHACL validators read them correctly.
  
  **What was wrong.** `syncShapes()` / `syncShape()` stored every inverse, alternative, sequence and `*`/`+`/`?` path as IRI-named nodes (`sh:path <…/owners/inv>`). An IRI in `sh:path` is a predicate path (SHACL §2.3.1), so validators such as Jena read those paths as predicates that match nothing. Constraints on complex paths never reported a violation. That includes the generated `…singleOwner` constraints.
  
  **What is stored now.** Paths are written in plain SHACL syntax. Operator nodes and list cells are untyped blank nodes:
  
  ```turtle
  <…/Thing/image.singleOwner/owners> sh:path [ sh:inversePath schema:image ] .
  <…/Person/region> sh:path ( ex:worksAt ex:locatedIn ) .
  ```
  
  The next sync of a shape removes the IRI path nodes earlier versions wrote. One exception: an operator node that sat inside a sequence (`<…/seq/0/inv>`) is left behind unreferenced. Nothing points at it, and the README has a query to remove it.
  
  **If you read stored shapes.** A path node is now a blank node, and its label is valid only inside the result set it came from. Read a path's structure in the same query that finds it (`?ps sh:path ?p . ?p sh:inversePath ?x`), keyed by the property shape's IRI. Joining on a path node's id across two queries no longer works. Nothing reads the old `rdf:type core:PathNode` / `rdf:List` triples on path nodes; they are gone.
  
  **New: `__blank` in nested create data.** Nested node data in a `create` may carry `__blank: true`. The node is then written as a fresh blank node holding only its field triples, with no `rdf:type`. The delete cascade removes such nodes when they are owned through a `contains` property. It is meant for RDF syntax such as SHACL paths. It throws if:
  
  - it is combined with `__id` or `id`;
  - it is on the created root;
  - it is used in `update` or `upsert`;
  - it is the value of a property that is not `contains`.
  
  `serializePathToNodeData(path)` now produces this form. Its second argument is ignored and kept only for compatibility.

## 2.29.0

### Minor Changes

- [#328](https://github.com/linked-fw/core/pull/328) [`c6fa4ef`](https://github.com/linked-fw/core/commit/c6fa4efbe105cb4af276c6d81fbb923e337ff182) Thanks [@flyon](https://github.com/flyon)! - Owned (`contains`) values:
  - re-sending the current `{id}` is now a no-op, where before it deleted that node's own triples;
  - an array overwrite keeps the ids it sends again and deletes only the ones left out; a set
    modification that removes and re-adds the same id leaves that node alone;
  - deleting a subject, by id or in bulk (`.all()`, `.where(...)`), now deletes its immediately-owned
    children (every `contains` property that declares a `shape`), as documented. The `dependent`
    cascade below them now only visits the dependent shapes the deleted shape can reach through its
    owned properties, so a shape that owns only non-dependent values pays no cascade cost;
  - a `contains` property without a value shape only deletes `dependent`-typed values;
  - linking a node of the wrong class into an owned property that declares a shape is refused before
    anything is written (one `SELECT` per mutation that links owned ids, none otherwise).
  
  Shape sync now also writes one generated SHACL NodeShape per `contains` property with a value
  shape, at `<property shape IRI>.singleOwner`, written only by the class that declares the property.
  It limits each value of that predicate to one owner (`sh:targetObjectsOf <p>` plus an
  `sh:inversePath <p>` property with `sh:maxCount 1`) and is marked `core:generated true`, with no
  `sh:targetClass`, so catalog readers can skip it. The declaring shape owns these through a new
  `core:generatedShape` edge, so sync still sends two requests per shape: the delete removes them and
  the create writes them nested. A removed or renamed accessor's constraint goes with the next sync.
  Core does not enforce the constraint on write; run a SHACL validator against the persisted shapes.
  
  New exports and meta-model terms:
  - `singleOwnerShapeIri(propertyShapeIri)`, `singleOwnerProperties(nodeShape)` and
    `buildSingleOwnerConstraints(nodeShape, shapeIri)` from `@_linked/core`, to recompute the
    generated shapes' IRIs and data;
  - `NodeShape.targetObjectsOf` (`sh:targetObjectsOf`), `NodeShape.generated` (`core:generated`) and
    `NodeShape.generatedShapes` (`core:generatedShape`, `contains`);
  - `shacl.targetObjectsOf` (`@_linked/core/ontologies/shacl`), `coreOntology.generated` and
    `coreOntology.generatedShape` (`@_linked/core/ontologies/linked-core`).
  
  See the README section "Owned properties (`contains` / `dependent`)".
  
  **Behaviour changes.** Check these before upgrading:
  - **Deletes now delete owned children.** `@_linked/schema` declares `Thing.image` as `contains`,
    so deleting any schema-derived entity (by id or in bulk) now deletes its linked `ImageObject`s,
    including ones linked by `{id}`. If your data shares one image between several entities through
    `image`, deleting one of them deletes the shared image. Link shared images through a property
    that does not own them.
  - **Linked `{id}`s are class-checked.** Linking an existing node by `{id}` into an owned property
    (any property on a `contains` predicate that declares a shape) is refused when the node is typed
    and none of its types is the shape's class, a registered sub-shape's class, or `sh:class`. A node
    typed only with a subclass that has no registered shape is refused. To accept it, register a shape
    for that subclass (extending the value shape), or declare `sh:class`. Untyped or not-yet-existing
    ids are allowed.
  - **Plain properties on a `contains` predicate are checked too.** Ownership is decided per
    predicate across the registry, so a property *without* `contains` whose predicate another shape
    declares `contains` is class-checked as well (and a replace through it deletes the old value).
    Example: an application shape that declares `schema:image` without `contains`, while
    `@_linked/schema` declares `Thing.image` as `contains`. To resolve a refusal, link a node of the
    value shape's class (or a registered sub-shape's class), register a shape for the node's
    subclass, declare `sh:class` on the property, or use a predicate that no shape owns.
  - **Shape-less `contains` properties keep non-dependent old values.** A `contains` property without
    a value shape (a polymorphic slot such as `sh:path`) no longer deletes the old value's own triples
    on replace or remove. A non-dependent old value is now left in place and may orphan.

## 2.28.4

### Patch Changes

- [#326](https://github.com/linked-fw/core/pull/326) [`4596a60`](https://github.com/linked-fw/core/commit/4596a6020e3caab7f4cad0b88ae9098ea3b1dce2) Thanks [@flyon](https://github.com/flyon)! - Lowering a create or update no longer deletes the `shape` key from the caller's nested values.
  `LiveQueryStore` lowers an executed mutation a second time to derive its effects, and a nested value
  of a property that declares no shape (a property shape's `sh:path` when it is not a plain IRI) could
  then no longer be validated: it logged `could not derive the effects of a mutation; live queries were
  not refetched ShapeValidationError: Cannot validate the value of 'path'` and skipped the live-query
  refetch. `syncShape` / `syncShapes` hit this for every shape with an inverse, sequence or alternative path.

## 2.28.3

### Patch Changes

- [#322](https://github.com/linked-fw/core/pull/322) [`720e284`](https://github.com/linked-fw/core/commit/720e28438842cc8aa617a818c086b6279e87ade0) Thanks [@flyon](https://github.com/flyon)! - An update's WHERE, and a bulk delete's, no longer multiply their parts — the same fix [#318](https://github.com/linked-fw/core/issues/318) made for a delete by id. `update`, `upsert` and `updateWhere` chained the old value of every property and every owned-cleanup block as OPTIONALs, so the solutions were the product of all of them: updating two multi-valued properties gave one solution per pair of old values, and replacing a `contains` property gave the old node's own triples times every triple of its owned subtree. They are now one OPTIONAL over a UNION of those blocks, which deletes and inserts the same triples. Old values a computed field's BIND reads stay joined to it, as before. `deleteAll` and `deleteWhere` likewise join the root's triples and each blank-node subtree with a UNION instead of nested OPTIONALs.
  
  Also fixes a data-loss bug: replacing a `contains` property that had no old value deleted the owned subtree of every other node in the graph, because the cascade block's `?old` variable was left unbound. Each cascade block now binds it through the owning edge.

## 2.28.2

### Patch Changes

- [#318](https://github.com/linked-fw/core/pull/318) [`2308490`](https://github.com/linked-fw/core/commit/2308490cdc6cc3c8d5a73e21d8ca763e0cbf5bab) Thanks [@flyon](https://github.com/flyon)! - A delete's WHERE no longer multiplies its parts. It chained the incoming references and every cascade block as OPTIONALs, so the solutions were the product of all of them; deleting one shape description during the shape sync gave ~27,000 solutions for ~130 triples and took over 30 seconds on Fuseki, which made an app's second boot (`syncShapesOnBoot`) take minutes. The WHERE is now the type guards joined with one UNION of the blocks, which deletes the same triples. A UNION chain is also serialized flat (`{a} UNION {b} UNION {c}`).

## 2.28.1

### Patch Changes

- [#315](https://github.com/linked-fw/core/pull/315) [`cbd3045`](https://github.com/linked-fw/core/commit/cbd3045d0d0ce9c80368e20e7c423d1f2d24b506) Thanks [@flyon](https://github.com/flyon)! - The `build` script is now `linked build`, the same build CI and the release workflow already run, so a local build produces the published `lib/`. `@_linked/cli` is added as a dev dependency to provide it, and the `rimraf` dev dependency is removed.

## 2.28.0

### Minor Changes

- [#257](https://github.com/linked-fw/core/pull/257) [`0995b96`](https://github.com/linked-fw/core/commit/0995b961ee52d9432ab6f378f14d11963d398fff) Thanks [@abdipramana](https://github.com/abdipramana)! - Add `SaveFileOptions.preservePath` for generated release artifacts whose object keys must remain identical to their manifest paths. File-store implementations should store safe keys verbatim and reject absolute or traversal paths instead of silently sanitising them.

## 2.27.1

### Patch Changes

- [#298](https://github.com/linked-fw/core/pull/298) [`a379b4c`](https://github.com/linked-fw/core/commit/a379b4ca5d1c9e3aeacb089b300986428673aeb5) Thanks [@flyon](https://github.com/flyon)! - The published `.d.ts` now type-checks in a `strict` consumer. `SelectQuery.d.ts` passed `null` as a type argument to parameters constrained to `string | number | symbol`, `Shape` and `QueryPrimitive`, which is only legal without `strictNullChecks`. TypeScript 6+ makes `strict` the default, so every consumer without `skipLibCheck` failed with eight TS2344 errors inside core. The `null` sentinels in key positions are now `never` (identical in non-strict mode: a mapped type over either is `{}`), `QueryResponseToResultType`'s unused shape parameter defaults to `Shape`, and `QueryPrimitiveSet` admits `null` in its constraint. Adds `npm run check:dts`, which checks the built declarations under `strict` with `skipLibCheck: false`.

## 2.27.0

### Minor Changes

- [#311](https://github.com/linked-fw/core/pull/311) [`f397a2e`](https://github.com/linked-fw/core/commit/f397a2e2dfa915b1fd1a0188323e0575941e61b9) Thanks [@flyon](https://github.com/flyon)! - Live queries: `query.live()` on select, count and ask builders returns a handle that keeps its result current — subscribe, await the first result, refresh, patch, close — backed by a framework-free `LiveQueryStore` in core (`@_linked/core/live`, registered automatically by the package root).
  
  - Automatic refetching: every local mutation (including `exec(target)`) is observed through the new `subscribeQueryDispatch(listener)`; a dataset may report changes made elsewhere through the optional `IDataset.subscribeChanges(listener)` (and `authoritativeChanges` to defer refetches to its own confirmation); application code can `publishChange(event)`; `invalidate(Shape | iri | {id} | query)` is the manual lever. `LinkedStorage.onRoutingChanged(listener)` lets the store pick up feeds of datasets registered later.
  - Two helpers describe what queries read and mutations write in predicate IRIs: `queryDependencies(query)` (`narrow`, `filter`, `hidden`, `shapes`, `unbound`) and `mutationEffects(mutation, result?)` (`op`, `shape`, `props`, `ids?`, `membership`). The matcher uses them to refetch by node id where it can, template-wide where it must, scoped by shape.
  - `LinkedStorage.setDefaultDataset` / `setDatasetForShapes` / `unsetDatasetForShape` now notify `onRoutingChanged` listeners; the live store uses this to reset its cache on a storage change. `QueryDispatchEvent` carries the explicit `target` of an `exec(target)` call. Errors thrown by query-context listeners are now isolated (logged, not propagated).
  - `findPropertyShapeById` is now exported from `shapes/nodeShapeData` (moved from the SPARQL layer; behaviour unchanged).
  
  All additions are backwards compatible; `await query` and the mutation API are unchanged.

## 2.26.0

### Minor Changes

- [#308](https://github.com/linked-fw/core/pull/308) [`5f27582`](https://github.com/linked-fw/core/commit/5f27582cb3f341927a70a3c06279764f35cf4e4c) Thanks [@flyon](https://github.com/flyon)! - Add helpers for relation properties declared with `sh:class` alone, so callers can find the shape a relation's values go through.
  
  New in `@_linked/core/utils/ShapeClass`:
  
  - `getTargetClassId(shape, shapes?)`: the class a shape's instances are typed with. It returns the shape's own `targetClass`, or else the first one it finds through `extends`, or `undefined`. It accepts a shape IRI, a `{id}`, shape data or wire metadata, or a shape class, and it never throws.
  - `getShapesForTargetClass(classIri, shapes?)`: the least specific shapes whose own or inherited `targetClass` is exactly `classIri`, sorted by id. A shape that extends another match is left out. If an `extends` cycle would leave out every match, all matches are kept.
  
  New module `@_linked/core/shapes/relationShape`:
  
  - `isRelation(property)`: true when the property has `sh:node`, has `sh:class`, or has an IRI or blank-node `sh:nodeKind`.
  - `rangeClassOf(property, shapes?)`: the declared `sh:class`, or else the `targetClass` of the property's `sh:node` shape.
  - `resolveRelationShape(property, shapes?)`: returns `{shapeId?, candidates, source: 'node' | 'class' | 'none'}`. A declared `sh:node` always wins. Otherwise the shapes from `getShapesForTargetClass` are the candidates, and the first one is used. If more than one unrelated root qualifies, it logs one warning per class and candidate set.
  
  Pass `shapes` (for example, an app's own shape catalog) to resolve among that set. Without it, lookups use the shape registry.
  
  ```ts
  import {getTargetClassId, getShapesForTargetClass} from '@_linked/core/utils/ShapeClass';
  import {isRelation, resolveRelationShape} from '@_linked/core/shapes/relationShape';
  
  getTargetClassId('https://example.org/shapes/Employee'); // inherited through extends
  getShapesForTargetClass('https://schema.org/Person', catalog); // the root shapes only
  
  if (isRelation(property)) {
    const {shapeId, source} = resolveRelationShape(property, catalog);
    // shapeId is undefined when no shape targets the class
  }
  ```
  
  A relation never upgrades itself to a sub-shape. Suppose `Person` and `Employee extends Person` both target `schema:Person`. A `sh:class schema:Person` relation then resolves to `Person`, with no warning. To use `Employee`, declare `sh:node`.
  
  **Behaviour change:** validation now treats a property with `sh:class` as node-valued, the same way it treats one with `sh:node`. Creates and updates are validated, so a write that passes a bare literal (such as a string) for a `sh:class` property is now rejected. Pass a reference (`{id}`) instead.

## 2.25.0

### Minor Changes

- [#299](https://github.com/linked-fw/core/pull/299) [`d51089a`](https://github.com/linked-fw/core/commit/d51089a532fbc458b2df51d362c460e4a3700203) Thanks [@flyon](https://github.com/flyon)! - The framework vocabulary now lives at `https://linked.cm/ont/core/` with the prefix `core`
  (previously `https://linked.cm/ont/linked-core/`, prefix `linked_core`).
  
  This follows the public ontology namespace rule, `https://linked.cm/ont/{ontologySlug}/{localName}`,
  where the ontology slug defaults to the package's public slug (`@_linked/core` -> `core`) and the
  prefix label equals that slug. The old `linked-core` segment was a leftover of a slug derivation
  that has since been reverted. Every term moves: `core:displayRank`, `core:displayHidden`,
  `core:contains`, `core:dependent`, `core:PathNode`, `core:Package` and the rest.
  
  The `linked_core` prefix is deprecated but still registered as an alias, so prefixed names such as
  `linked_core:displayRank` keep resolving — to the new IRIs. Compaction always emits `core:`. The
  alias does not make the old full IRIs match.
  
  Stored data under the old IRIs is not migrated. Triples such as
  `https://linked.cm/ont/linked-core/displayRank` on synced shapes stay as they are; clear dev
  datasets and resync shapes from code.
  
  Released as a minor rather than a major: the previous move of this vocabulary (from
  `purl.org/on/lincd` to `linked.cm`, [#91](https://github.com/Semantu/linked/issues/91)) shipped as a minor in 2.8.0; these terms appear only in
  code-derived shape and package metadata that shape sync rewrites from code; there is no real data
  using them; and a core major would force every `@_linked` package to move its peer range.

## 2.24.1

### Patch Changes

- [#292](https://github.com/linked-fw/core/pull/292) [`74b6b75`](https://github.com/linked-fw/core/commit/74b6b755f30f8055e15c90997a3c999d98711578) Thanks [@flyon](https://github.com/flyon)! - Subpath imports written with a `.js` extension (`@_linked/core/<path>.js`) now resolve. The exports map had no `./*.js` entry, so `./*` turned them into `<path>.js.js` and Node, Vite and TypeScript (node16/bundler) all failed to find them. This matches the exports map of the other Linked packages.

## 2.24.0

### Minor Changes

- [#285](https://github.com/linked-fw/core/pull/285) [`1ed3af6`](https://github.com/linked-fw/core/commit/1ed3af6e396929845092128702d03e31fa7fef50) Thanks [@flyon](https://github.com/flyon)! - `syncShapes()` no longer deletes store shapes it did not register, unless asked to.
  
  The default `orphanScope` is now `'none'`: a sync delete→recreates the shapes registered in the
  current process and leaves every other NodeShape in the dataset alone. Previously it defaulted to
  `'all'` and treated every store shape not registered in the process as an orphan to cascade-delete.
  
  That made partial loading destructive. Shapes are deep-importable one file at a time, and an
  app-data dataset also holds shapes other writers put there, so "not registered here" does not mean
  "removed from code". Measured on a dataset holding the 36 `@_linked/schema` shapes: a process that
  imported only `@_linked/schema/shapes/Thing` (11 registered) deleted the other 25, under both
  `'all'` and `'ownedNamespaces'`; a process that imported no shapes deleted all 36.
  
  **Migrating:** a caller that relies on the sync removing shapes deleted from code must now pass
  `{orphanScope: 'all'}` (sole writer, every shape loaded) or `{orphanScope: 'ownedNamespaces'}`
  explicitly: `await syncShapes(ds, {orphanScope: 'all'})`.

## 2.23.0

### Minor Changes

- [#282](https://github.com/linked-fw/core/pull/282) [`32834ea`](https://github.com/linked-fw/core/commit/32834ea450a2bd7ae98e77758ccbca322d94a4d3) Thanks [@flyon](https://github.com/flyon)! - Every core shape is now registered by whatever loads it, including under a bundler.

  - `PropertyShape.in` (sh:in) refers to `List` by value instead of by name, and `List` is
    registered from `utils/Package.ts` next to `NodeShape` and `PropertyShape`. Loading the SHACL
    metamodel (`package.js` + `shapes/SHACL.js`) is now enough to query or create `in`; before,
    that threw `Shape class not found for https://linked.cm/shape/core/List` unless something
    else had loaded `shapes/List`.
  - New `@_linked/core/shapes/index`: a side-effect-only module that loads every shape core
    defines. The package entry imports it.
  - `sideEffects` now includes `shapes/*` and the package entry. Before, a bundler dropped a bare
    `import '@_linked/core/shapes/List'`, and `import {validate} from '@_linked/core'` registered
    no core shape at all. A consumer of the entry now bundles the SHACL metamodel with it
    (measured: +40 kB unminified in a Vite build that imports only `validate`).
  - `PathNode`, `NodeShape` and `PropertyShape` have explicit shape names. Bundled, `PathNode`
    collided with the ontology term `coreOntology.PathNode` and was renamed `PathNode2`, which
    registered it under the wrong IRI. Their IRIs are unchanged.

## 2.22.9

### Patch Changes

- [#273](https://github.com/linked-fw/core/pull/273) [`5c42945`](https://github.com/linked-fw/core/commit/5c4294500c2271dfdb26e8f73f480da68b777aad) Thanks [@flyon](https://github.com/flyon)! - Sourcemaps now embed their TypeScript source, so consumers no longer see 'points to missing source files' warnings.

## 2.22.8

### Patch Changes

- [#270](https://github.com/linked-fw/core/pull/270) [`90ac746`](https://github.com/linked-fw/core/commit/90ac7463740ad6e18b3aacf9dcf65443be295f11) Thanks [@flyon](https://github.com/flyon)! - A `Date` in a query filter is emitted as a TYPED SPARQL literal.

  `.equals(new Date(…))` on a date property used to render a plain
  `"2020-01-01T00:00:00.000Z"`, while `create`/`update` write
  `"2020-01-01T00:00:00.000Z"^^xsd:dateTime`. In SPARQL those are not equal — the
  comparison is a type error and the row is dropped — so every date filter silently
  matched nothing against data the same library had written. Measured against Fuseki:
  zero rows for a triple that was present.

  `toIRExpression` now carries the `Date` through instead of flattening it to its ISO
  string, and the SPARQL layer types it from the compared property's declared
  `sh:datatype`, the same rule the mutation side already applied: an `xsd:date`
  property compares against `"2020-01-01"^^xsd:date`, not against a full timestamp
  that could never equal it. Applies to `=`/`!=`/range comparisons and to
  `oneOf`/`notOneOf`.

## 2.22.7

### Patch Changes

- [#268](https://github.com/linked-fw/core/pull/268) [`5fe12fd`](https://github.com/linked-fw/core/commit/5fe12fd2636c51a560986591c6379e006301c3a9) Thanks [@flyon](https://github.com/flyon)! - `.equals({id})` on an object property declared as a string now type-checks

  `@objectProperty({path: …}) get project(): string` is an accepted idiom — the accessor returns the
  referenced node's IRI, so the natural declared type is `string`. `ToQueryBuilderObject` can only see
  that declared type, so the property projects to a `QueryPrimitive<string>` rather than a
  `QueryShape`. That projection is correct. What was wrong is that `QueryPrimitive.equals` accepted
  only `JSPrimitive | QueryBuilderObject`, while the documented way to match an object property is by
  node reference — `docs/backlog/014-prefixed-uris-in-json.md` lists `.where(…).equals(val)` as taking
  `JSNonNullPrimitive | NodeReferenceValue`.

  So the documented call was a type error at every call site. The host app had 24 of them:

  ```
  LinkedDocumentRepository.ts(268,100): error TS2353: Object literal may only specify known
  properties, and 'id' does not exist in type 'Date | QueryBuilderObject<any, any, any>'.
  ```

  (`Date` is in that message because the compiler lists only the object-typed members of
  `JSPrimitive | QueryBuilderObject` when rejecting an object literal.)

  This is a typing fix only — the lowering always handled the reference form. `toIRExpression` turns
  `{id}` into a `reference_expr`, so the comparison renders as `FILTER(?x = <iri>)`, never a string
  literal. The 24 call sites were compiling under `as any` casts or failing a typecheck gate; none of
  them were producing wrong SPARQL.

  `equals`, `oneOf` and `notOneOf` on `QueryPrimitive` now take a named `ComparisonValue =
JSPrimitive | QueryBuilderObject | NodeReferenceValue`. Nothing is widened to `any`:
  `.equals({name: x})` and `.equals({id: 42})` are still rejected, asserted by `@ts-expect-error` in
  `src/tests/object-property-reference.test.ts`.

## 2.22.6

### Patch Changes

- [#266](https://github.com/linked-fw/core/pull/266) [`1beb542`](https://github.com/linked-fw/core/commit/1beb5423bdbb23ff77c0394d5e9941c597290119) Thanks [@flyon](https://github.com/flyon)! - A failed query now carries the error it wrapped as `cause`

  `QueryBuilder._run` wraps a dataset's error in a new `Error` that names the query — useful for a
  human reading a log, and unchanged. But it discarded the original, so everything that error knew (a
  store's HTTP status, its endpoint, its own class) survived only as text inside a message string.

  That made ordinary states indistinguishable from real faults. "This dataset does not exist" — a
  404/405 on the endpoint itself, which is what you get when a name is derived from an id that has no
  data yet — reads exactly like "this query is wrong", and the only way left to tell them apart was to
  pattern-match the message. A host app hit this in `getShapeCatalog`, where an unknown project id
  produced a 500 where an empty catalog belonged.

  The wrapper now sets `cause` to the original error, so callers can branch on structure:

  ```ts
  for (let e: any = err; e; e = e.cause) {
    if (e.status === 404 || e.status === 405) return EMPTY;
  }
  throw err;
  ```

  Message and stack are unchanged, so nothing that reads the text is affected. Written with
  `Object.defineProperty` rather than `new Error(msg, {cause})` because this package targets es6,
  where that overload is not in the typings; the resulting property (own, non-enumerable) is identical
  to the native one.

## 2.22.5

### Patch Changes

- [#263](https://github.com/linked-fw/core/pull/263) [`f2754e6`](https://github.com/linked-fw/core/commit/f2754e62613b419480a777a9d8935597f021fca7) Thanks [@flyon](https://github.com/flyon)! - The shape registry reports when more than one copy of it is loaded.

  A duplicated framework module never announces itself. Its symptoms accuse correct
  application code — `Invalid property key: projectSlug. The shape Project does not have
a registered property with this name`, for a property declared correctly two files away,
  or a pinned shape resolving to the default dataset. Finding the real cause took a day.

  Loading a second copy now logs once, naming what is actually wrong: that the app is
  reaching this package by two paths, one resolving to its source and one to its build
  output. It reports rather than throws — a throw at import time breaks tooling that
  legitimately loads a module twice, and the shared registry makes a second copy
  survivable.

  `getShapeRegistryInstanceCount()` now counts **distinct copies** rather than
  evaluations. The previous count was incremented by Vite's HMR on every hot
  re-evaluation in the same process, so it would have reported phantom duplicates after a
  few edits.

## 2.22.4

### Patch Changes

- [#261](https://github.com/linked-fw/core/pull/261) [`24634c3`](https://github.com/linked-fw/core/commit/24634c3b65a19c08e94f0bdce8cee221473458ae) Thanks [@flyon](https://github.com/flyon)! - Dataset routing state is shared, and pins are keyed on shape identity.

  **`LinkedStorage.shapeToDataset` and `defaultDataset` now live on the shared global**,
  beside the shape registries. They were the one part of the routing model still held per
  module copy, which left the package in a worse state than either extreme: a second copy
  reported a fully populated shape registry while answering `isInitialised()` with `false`
  and resolving every shape to the default dataset.

  This also covers the previous release, which moved the shape registries to the shared
  global and shipped without a changeset.

  **New: `LinkedStorage.unsetDatasetForShape(classOrIri)`.** Removing a pin by deleting
  from `getShapeToDatasetMap()` removes one class object, but resolution falls back to
  matching on shape IRI — so another class claiming the same shape silently resurrects the
  pin. The new method removes every entry for that identity:

  ```ts
  LinkedStorage.unsetDatasetForShape(Project); // by class
  LinkedStorage.unsetDatasetForShape("https://…/shape/x/Project"); // or by IRI
  ```

  Pinning two different classes to one IRI with different datasets now **warns**, instead
  of resolving by `Map` insertion order.

  **New: `resolveShapeConstructor(iri)`**, the one way to get a constructor for a shape
  IRI whether or not it has an authored class. Five call sites in the query layer spelled
  this out by hand in four different ways.

  `selectAll()` on an unregistered IRI now throws naming the shape, rather than failing
  later with `Cannot read properties of undefined (reading 'shape')`.

## 2.22.3

### Patch Changes

- [#258](https://github.com/linked-fw/core/pull/258) [`a7dddb2`](https://github.com/linked-fw/core/commit/a7dddb28929dd982017a107753583adfaea0bf14) Thanks [@flyon](https://github.com/flyon)! - `fromWire` no longer discards an already-compiled `sh:pattern`.

  `propertyFromWire` destructured `pattern` out and restored it only when it was a
  source string. Handed a shape that was already in metamodel form, it therefore
  **dropped every RegExp pattern** — and a shape whose pattern constraint has
  silently vanished validates values it should reject.

  That mattered because nothing guarantees which form a shape is in.
  `isNodeShapeWire` is a structural guess: the two types differ only by
  `parentNodeShape` and by `pattern` being a RegExp rather than a string, so a
  shape carrying neither satisfies both. A shape with no property shapes always
  reads as wire, because `[].every()` is vacuously true.

  The conversions are now idempotent in both directions — `fromWire(fromWire(x))`
  equals `fromWire(x)`, and `toWire` already tolerated a pattern that was already a
  string. Misclassifying a shape now costs nothing, which is what makes the guess
  safe to keep.

## 2.22.2

### Patch Changes

- [#254](https://github.com/linked-fw/core/pull/254) [`b813432`](https://github.com/linked-fw/core/commit/b813432c181a522c1b5d5afdb65bb9d9322b490e) Thanks [@flyon](https://github.com/flyon)! - A shape authored in a project now resolves in queries, as documented.

  `registerRuntimeShape` deliberately synthesizes no class — consumers needing a
  constructor are meant to get one from `getOrCreateShapeAdapter`. The query
  layer never adopted that: five call sites resolved shapes with `getShapeClass`
  alone, which answers `undefined` for every data-only shape.

  The failures landed well away from the lookup:

  ```
  Error: Shape class not found for https://linked.cm/shape/my-project/Author
  TypeError: Cannot read properties of undefined (reading 'shape')
  ```

  The second came from a sub-select, where the undefined class was handed to
  `FieldSet.forSubSelect` and only failed when it read `.shape` off it.

  `MutationQuery` (update callbacks, nested value shapes) and `SelectQuery`
  (value-shape resolution, `select()` and `selectAll()` sub-selects) now fall
  back to the adapter. `getShapeClass` is unchanged and still reports only
  shapes with a real authored class.

## 2.22.1

### Patch Changes

- [#252](https://github.com/linked-fw/core/pull/252) [`95b169e`](https://github.com/linked-fw/core/commit/95b169ee1221bc4b511d6693ff744076b8cf03cc) Thanks [@flyon](https://github.com/flyon)! - Dataset pins survive duplicate copies of a shape class.

  `LinkedStorage.setDatasetForShapes()` keyed its pins on the class object, which
  is only a usable key while exactly one copy of the declaring module has
  evaluated. In a built app there is not: the backend runs from `lib/`, while
  `linked.backend.storage` is loaded from the app root and imports the app's
  shapes from `src/`. The pin landed on one copy and the query resolved the
  other, so a shape that _was_ pinned fell through to the default dataset.

  For an app whose default is a router, the symptom is remote from the cause:

  ```
  [AppDataRouter] query reached the app-data router with NO active project.
  App-internal shapes must be pinned to app-main/app-ai ...
  ```

  — reporting a missing pin for a shape that is pinned two files away. Dev loads
  both halves from `src`, so this only ever appeared in production.

  `getDatasetForShapeClass()` now falls back to matching on the shape's IRI when
  the class-identity lookup misses. No API change, and unpinning through
  `getShapeToDatasetMap()` keeps working, because the IRI match scans that same
  map rather than a parallel index.

## 2.22.0

### Minor Changes

- [#249](https://github.com/linked-fw/core/pull/249) [`30c4080`](https://github.com/linked-fw/core/commit/30c40800252ca7676d03e4144d1c448282fa2d2c) Thanks [@flyon](https://github.com/flyon)! - A shape can name itself, and a renamed one says so.

  A shape's IRI is `<baseUri>shape/<package>/<name>` and `Server.call` routes on
  it, so the name is persisted data rather than a label. Taking it from
  `constructor.name` couples that data to how the code was compiled — a minifier
  renames the class, and so does an ordinary name collision, because a shape and
  the ontology term it targets deliberately share a name.

  `@linkedShape` now accepts an optional `name`:

  ```ts
  @linkedShape({ name: "BackendAPIStore" })
  export class BackendAPIStore extends Shape {}
  ```

  Optional, defaulting to `constructor.name`, so no existing shape changes.

  Two warnings now fire where the cost is cheap — at registration, rather than as
  a `No provider for …` several layers later:

  - a class name ending in a digit with no explicit name given, which is almost
    always a bundler disambiguating a collision;
  - the existing shape-identity duplication guardrail, which **now also runs in
    production**. It was dev-only on the reasoning that production is minified and
    would false-fire; it does not — full minification produces `za`, which the
    check ignores. What it does catch is `BackendAPIStore2`, which only happens in
    a production build. The warning was suppressed in the one place the bug occurs.

## 2.21.2

### Patch Changes

- [#247](https://github.com/linked-fw/core/pull/247) [`2f9577c`](https://github.com/linked-fw/core/commit/2f9577c57294457668004a3662bccf717102837d) Thanks [@flyon](https://github.com/flyon)! - Compile the whole `src` folder, and let a bare import resolve under Node10.

  The build only emitted what an entry transitively reached, so any module
  nothing imported was never built — and never type-checked, so it rotted
  quietly. `include` now covers `src/**/*` with tests excluded explicitly.

  `typesVersions` maps every specifier through `lib/esm/*`, so a `types` value
  that already carried that prefix had it applied twice and no consumer on
  classic Node10 resolution could `import` the package by its bare name.

## 2.21.1

### Patch Changes

- [#245](https://github.com/linked-fw/core/pull/245) [`aa68aab`](https://github.com/linked-fw/core/commit/aa68aabdd2981eb4f83171bf77c03253b93732b5) Thanks [@flyon](https://github.com/flyon)! - `syncShapes` now writes each property shape's label as `rdfs:label`.

  `buildPropertyShapeData` used `ps.label` only to mint the property-shape IRI and
  never serialized it, so on read-back a label had to be re-derived from the path's
  local part. That is correct only while the two coincide. When they differ —
  `@_linked/org` declares the label `memberships` on the path `org:hasMembership` —
  the catalog reports `hasMembership`, `InstanceProvider` builds its columns from
  those store labels and indexes the query proxy with them, and the proxy resolves
  labels against the _class_, which only knows `memberships`. The guard in
  `SelectQuery` then throws `Person.hasMembership is accessed in a query, but it
does not have a @linkedProperty decorator`.

  Additive and backward compatible. `rdfs:label` is already a framework property
  shape on `Shape`, and both catalog readers already prefer a stored label and fall
  back to the path — so catalogs written before this change keep working, and
  catalogs written after simply stop needing the fallback. No type change:
  `label` is already required on `PropertyShapeData`, and `PropertyShapeWire` is
  defined by subtraction from it.

  Existing stores pick this up on the next sync, since `buildSyncThunk`
  deletes and recreates each shape.

## 2.21.0

### Minor Changes

- [#242](https://github.com/linked-fw/core/pull/242) [`6a57d08`](https://github.com/linked-fw/core/commit/6a57d08659dfb0a37af77ff8024d3c7a9bb23497) Thanks [@flyon](https://github.com/flyon)! - Carry a root `COUNT` over the `selectQuery` channel, and remove `IDataset.countQuery`.

  A count was modelled on an ask and given a method of its own. That was wrong, and it
  made the feature unusable outside a store held directly. An ask really is a distinct
  SPARQL query form (`ASK WHERE { … }`) and earns its own method; a count is
  `SELECT (COUNT(DISTINCT ?s) AS ?count) WHERE { … }` — a select with an aggregate
  projection, lowered by `countToAlgebra` calling `selectToAlgebra` and swapping the
  projection, sent over the same transport, answered with the same result-set response.

  Because it had its own method, every router had to grow an arm for it — and
  `LinkedStorage` never did: `setDefaultDataset` registered select/ask/create/update/
  delete, so `.count()` rejected with "does not implement `IDataset.countQuery`" on every
  path that went through the router, which is every path in an application.
  `@_linked/server`'s backend API store could not implement the handler either, having
  no `LinkedStorage.countQuery` to call. Only the tests that held a `SparqlDataset`
  directly passed.

  - `SparqlDataset.selectQuery` now branches on the lowered IR (`kind === 'count'`,
    as `updateQuery` and `deleteQuery` already branch on theirs) and emits the aggregate.
    It is overloaded: a `SelectQuery` answers `SelectResult`, a `CountQuery` answers
    `number`. The select path is untouched, and `countToAlgebra` and the lowering are
    unchanged.
  - `IDataset.selectQuery` and `QueryDispatch.selectQuery` accept
    `SelectQuery | CountQuery` and may answer `SelectResult | number`. Existing
    implementations stay valid with no edit (a narrower parameter and a narrower return
    type both remain assignable), and every router that already forwards a select now
    forwards a count for free — `LinkedStorage` needed no new method at all.
  - **`IDataset.countQuery` and `SparqlDataset.countQuery` are removed.** A caller who
    held a SPARQL store and called `store.countQuery(query)` calls
    `store.selectQuery(query)` with the same query instead. The optional interface
    member could not be usefully implemented by anyone: a store that implemented it was
    never reached, because no router forwarded to it.
  - The count contract is unchanged and still enforced in one place, now at the select
    dispatch in `resolveCount`: the answer must be a finite, non-negative integer, never
    coerced, and a failure always rejects. A store that ignores the count and answers
    with rows is refused by that same check rather than having its array measured — `0`
    is a plausible count, and one that came from a broken query renders an empty table
    indistinguishable from real data.

  Minor rather than major: the only removed surface that ever worked is
  `SparqlDataset.countQuery`, reachable only by a caller holding a SPARQL store
  directly, released one version ago, and replaced by a call with the same argument.
  Nothing that went through `LinkedStorage` can break, because nothing there worked.

## 2.20.2

### Patch Changes

- [#240](https://github.com/linked-fw/core/pull/240) [`7088b4f`](https://github.com/linked-fw/core/commit/7088b4fd0e43bb9a7fd725eee50546355ab3e9b2) Thanks [@flyon](https://github.com/flyon)! - Fix `askToAlgebra` silently dropping a `HAVING`. An `ASK` whose where clause contained an aggregate — `.where(p => p.friends.size().gt(2)).exists()` — lowered to `GROUP BY` + `HAVING`, of which only the pattern was carried over, so the query answered the _unfiltered_ question and returned `true` for any store holding one instance of the shape. It now throws, exactly as `countToAlgebra` already did for the same lowering: answering it needs a nested sub-SELECT carrying `GROUP BY`/`HAVING`, which the algebra cannot express yet (see `docs/backlog/042`).

- [#240](https://github.com/linked-fw/core/pull/240) [`9d2ee33`](https://github.com/linked-fw/core/commit/9d2ee33d451f6d9b99bad0ad8c3114c50f5fa096) Thanks [@flyon](https://github.com/flyon)! - Emit SPARQL aggregate function names in uppercase (`COUNT(DISTINCT ?a0)` instead of `count(DISTINCT ?a0)`), matching every other keyword the emitter produces. The upper-casing happens in `algebraToString`, so it covers `SUM`/`AVG`/`MIN`/`MAX` and any future aggregate, while the IR keeps carrying the plain lowercase name. SPARQL is case-insensitive for function names so query behaviour is unchanged, but the emitted query **text** changes — anything asserting on the exact string of a generated aggregate query needs updating.

## 2.20.1

### Patch Changes

- [#235](https://github.com/linked-fw/core/pull/235) [`19624f7`](https://github.com/linked-fw/core/commit/19624f7bb7b1d83bd99d9797a7da41fe7e09432b) Thanks [@flyon](https://github.com/flyon)! - Point `repository.url` at the linked-fw organisation, so npm provenance verification matches the repository that builds the package.

## 2.20.0

### Minor Changes

- [#230](https://github.com/linked-fw/core/pull/230) [`bf8df0c`](https://github.com/linked-fw/core/commit/bf8df0c043cdb588e4b9f8baf97f87b340f0078b) Thanks [@flyon](https://github.com/flyon)! - Purpose-named file stores, save options and `statFile`.

  - `LinkedFileStorage` gains a purpose registry: `registerPurpose`, `setStore`,
    `getStore`, `hasStore`, `listPurposes` and `accessURLFor`. `getStore(purpose)`
    returns the store configured for that purpose; a purpose that is registered
    but not configured falls back to the default store (noted once with
    `console.debug`); an unregistered
    purpose throws, listing the known purposes, so a typo cannot silently write to
    the wrong store. The well-known purposes `uploads` and `appAssets` are exported
    as `FileStorePurposes` and registered at module load. `uploads` is an ordinary
    purpose: `setDefaultStore` configures no purpose of its own, so `uploads`
    resolves to the default store as a fallback, `hasStore('uploads')` is true only
    after an explicit `setStore('uploads', store)`, and that call has the same
    effect whether it runs before or after `setDefaultStore`.
  - `getDefaultDataset`/`setDefaultDataset` are renamed to
    `getDefaultStore`/`setDefaultStore`. The old names remain as `@deprecated`
    aliases that forward, so no caller has to change; they will be dropped in the
    next major.
  - `IFileStore.saveFile` now takes `SaveFileOptions` (`mimeType`, `cacheControl`,
    `metadata`, `preventDuplicates`) as its third argument, still accepting a
    `string` there as the old positional `mimeType`. `normalizeSaveFileOptions` is
    exported for implementations; it reports `preventDuplicates` as `undefined`
    when the caller did not specify one — there is no core-wide default, so each
    store keeps applying its own (`S3FileStore` overwrites, `LocalFileStore` adds a
    random suffix). `options.preventDuplicates` wins over the positional argument.
    `LinkedFileStorage.saveFile` likewise forwards an unspecified
    `preventDuplicates` as `undefined` rather than `false`, so a
    `saveFile(path, bytes)` call keeps behaving exactly as before.
  - `IFileStore` gains an optional `statFile(filePath): Promise<FileStat | null>`
    for verify-after-upload. Existing implementations stay valid.

## 2.19.1

### Patch Changes

- [#231](https://github.com/linked-fw/core/pull/231) [`58a5b7a`](https://github.com/linked-fw/core/commit/58a5b7af7332584e9f40c16d17e303f18d86962a) Thanks [@flyon](https://github.com/flyon)! - Declare npm as the package manager for this repo and mark `package-lock.json` as a generated file.

## 2.19.0

### Minor Changes

- [#224](https://github.com/linked-cm/core/pull/224) [`ea9971c`](https://github.com/linked-cm/core/commit/ea9971c6201f610102ad7674868602e1aaeb4e1f) Thanks [@flyon](https://github.com/flyon)! - Adds a root-level count to the query DSL: `SelectBuilder.from(shape).where(…).count()` and
  `Shape.count()` resolve to a real `number`, lowering to `SELECT (COUNT(DISTINCT ?s) AS ?count)
WHERE { … }`. Like an ask, a count is its own builder and IR kind, so `limit`/`offset` are dropped at
  the boundary and unrepresentable thereafter — the count of a window is the count of the whole match
  set. `.toCount()` is public so a router can forward the `{op: 'count'}` envelope instead of executing
  it.

  `IDataset.countQuery` is **optional**, so nothing breaks: every store extending `SparqlDataset` gets
  it with no edit. A store or router that does not extend `SparqlDataset` — including any
  `setQueryDispatch({…})` object literal in a consuming package — needs a `countQuery` arm added by
  hand before `.count()` works against it; until then it fails loudly, naming the method.

## 2.18.1

### Patch Changes

- [#220](https://github.com/linked-cm/core/pull/220) [`dc1bdbb`](https://github.com/linked-cm/core/commit/dc1bdbb8e966b57f7b2add7050244a0ae0811fef) Thanks [@flyon](https://github.com/flyon)! - Fix `Class extends value undefined` when registering a runtime shape — `getOrCreateShapeAdapter`
  captured `Shape` at module-evaluation time, which could be before `Shape.js` had finished.

## 2.18.0

### Minor Changes

- [#208](https://github.com/linked-cm/core/pull/208) [`085cfad`](https://github.com/linked-cm/core/commit/085cfadd4ebf0e584da9476a234b6ec47b261b5f) Thanks [@flyon](https://github.com/flyon)! - Ask queries — a first-class query kind whose answer is a boolean — plus two `rdf:type` / `sh:path`
  resolution fixes it surfaced.

  ## Ask queries

  `.exists()` is a shortcut for an ask, not a special case of select. An ask carries a **pattern and
  nothing else** — no projection, sorting or pagination — at every layer: `AskBuilder`, `IRAskQuery`,
  an `op: 'ask'` wire envelope, and `ASK WHERE { … }` in SPARQL.

  ```ts
  await Person.exists({ id }); // ASK { ?a0 a <PersonClass> . FILTER(?a0 = <id>) }
  await Person.select()
    .where((p) => p.name.equals("Semmy"))
    .exists(); // ASK with the filter
  await Shape.exists(uri); // ASK { <uri> ?p ?o }
  ```

  **`Shape.exists(uri)` on the base class asks whether a node exists at all** — no `rdf:type`
  constraint, under any shape or none. (`Shape` is free to mean "anything": the shapes themselves are
  described by `NodeShape` and `PropertyShape`.) A shapeless ask has no shape to route on, so
  `LinkedStorage` asks **every** dataset it knows and ORs the answers, short-circuiting on the first
  `true` — cheap precisely because the answers are booleans. Any router implementing `IDataset`
  inherits that obligation: a shapeless ask means "anywhere I can reach", not "in my default store".

  ### Breaking: `IDataset.askQuery(query: AskQuery): Promise<boolean>` is required

  Every store must implement it; `query.shape` is optional. **No code path in this package rewrites an
  ask as a select** — a store with no boolean primitive decides for itself how to answer, and
  defaulting that here would hide the choice. `askQuery` must resolve to a real boolean (a non-boolean
  is rejected, not coerced, since a truthy value would read as "exists") and must reject on failure.

  ### Wire format `1.1`

  An ask travels as its own envelope, discriminated by `op: 'ask'`:

  ```json
  {"v": "1.1", "op": "ask", "shape": "…/Person", "subject": "…/p1"}
  {"v": "1.1", "op": "ask", "subject": "https://example.org/thing"}
  ```

  Omitting `shape` **is** the shapeless form. There is no `fields`, `limit`, `offset`, `sortBy` or
  `one`, so a receiver has nothing to validate or ignore. `fromJSON` routes `op: 'ask'` to an
  `AskBuilder` and still throws `Unknown query op` on anything unrecognised, so an older peer fails
  loud rather than reinterpreting the envelope as a select. Deploy receivers first.

  New exports: `AskBuilder`, `isAskQuery`, and the `AskQuery` / `AskQueryJSON` / `RawAskInput` /
  `AskSpec` types. `lower()` gains an ask overload returning `IRAskQuery`; `askToAlgebra` /
  `askToSparql` / `askPlanToSparql` / `SparqlAskPlan` / `mapSparqlAskResult` are the SPARQL arm.

  ## Breaking: a shape must declare a `targetClass`

  A query or mutation on a shape with none — on it or on any shape it extends — now throws instead of
  silently typing instances with the shape's own IRI.

  ```ts
  @linkedShape
  class Person extends Shape {
    static targetClass = { id: "https://example.org/Person" }; // required
  }
  ```

  `rdf:type` names the class a node **is**; the shape IRI identifies the SHACL description _of_ that
  class — a different node. Substituting one for the other conflated them, and did so invisibly: read
  and write used the same substitution, so data round-tripped and nothing surfaced the mistake.
  `targetClass` is read off the shape class, so JavaScript static inheritance already walks the
  superclass chain.

  ## A declared `sh:path` is always the predicate

  The resolver skipped any shape or property IRI beginning `linked://tmp/`, substituting the property
  shape's own "shadow" IRI. That skip existed only so this repo's fixtures could assert shape-derived
  predicates; it is gone, along with the `linked://tmp/` special case. Two mutation paths that built
  traversal predicates by hand — bypassing the resolver — now go through it, fixing an expression
  update (`p.bestFriend.name`) that emitted the shadow IRI as a predicate and therefore matched
  nothing.

  ## Migration

  - Declare a `targetClass` on any shape lacking one. Data written under the old behaviour is typed
    with the shape IRI: either set that IRI as the `targetClass`, or retype the nodes.
  - Implement `askQuery` on any `IDataset`.
  - A shape declaring a `linked://tmp/` path gets its declared path as the predicate instead of the
    shadow IRI. No released code minted such IRIs, so this is expected to affect nobody.

- [#214](https://github.com/linked-cm/core/pull/214) [`67e015b`](https://github.com/linked-cm/core/commit/67e015bf7f32dd9cda2a1ad9f5589ead0b8408d3) Thanks [@flyon](https://github.com/flyon)! - One shape metamodel, and inheritance that works for shapes known only as data.

  `NodeShapeData` gains a JSON-safe transport form (`toWire` / `fromWire` in
  `shapes/nodeShapeWire.ts`). It is defined by subtraction from the metamodel — drop the
  circular `parentNodeShape` back-reference, carry `pattern` as its source string and flags
  — so new metamodel fields are carried automatically instead of a hand-maintained subset
  falling behind. `PathExpr` is already a plain discriminated union, so complex SHACL paths
  (sequence, alternative, inverse, the cardinality operators, negated property sets) survive
  a round trip intact rather than collapsing to a single IRI.

  Display vocabulary: `linked_core:displayRank` (a single linear importance rank, lower =
  more important) and `linked_core:displayHidden`, accepted by the property decorators,
  carried on `PropertyShapeData`, registered as meta-shape properties and serialized by
  `syncShapes`. They materialize onto the pure `sh:NodeShape`, so they travel with an
  ejected app.

  Fixes `order` and `group`, which were declared on `PropertyShapeConfig` but never copied
  onto the property shape — a declared `sh:order` was silently dropped and renderers fell
  back to array position.

  `getSuperShapes` is now the single canonical inheritance walk, and `getPropertyShapes`,
  `getPropertyShape` and the class-returning helpers all delegate to it: the prototype chain
  for a class-backed shape (which includes the framework `Shape` root, whose `label` and
  `type` really are inherited), `extends` through the shape registry for a shape with no
  compiled class. Previously the latter case returned only own properties, so a
  project-authored shape silently lost everything it inherited (backlog 040). Since
  `getPropertyShapeByLabel` delegates to `getPropertyShape`, the query proxies are fixed
  too.

  Adds a primary IRI to `NodeShapeData` registry alongside the class registry, so query
  lowering and predicate resolution work for both kinds of shape;
  `registerNodeShape` / `getNodeShape` / `getAllNodeShapes` and the data-based
  `getSuperShapes` / `getSubShapes` / `isSubShapeOf` are exported.
  `SelectBuilder.from(iri)` now resolves a shape that exists only as data.

  Cache invalidation moves from a `setTimeout` plus registry-size comparison to a monotonic
  version counter — the old scheme silently reused a stale cache when a registration and a
  removal coincided, or when a shape was re-registered in place.

  Adds `registerRuntimeShape` / `registerRuntimeShapes`: register a shape that exists only
  as data, taking metadata (`NodeShapeData` or its wire form) rather than a bespoke DTO.
  `registerRuntimeShapes` orders a batch parents-first, because inheritance resolves
  `extends` through the registry and a child registered ahead of its parent would resolve an
  empty chain. Neither shadows a compiled class.

  Query lowering, containment resolution, blank-node deletion and mutation lowering all read
  the shape registry rather than the class registry, so a shape that exists only as data
  lowers to the same SPARQL a compiled one does — with its declared `targetClass` (walking
  `extends` where it is inherited) and its declared `sh:path` as the predicate. `validate()`
  accepts such a shape as registered. The three lowering caches key on the registration
  version instead of the class registry's size, which did not change when a shape was
  re-registered in place.

  The SHACL meta-model's `sh:equals` accessor is relabelled `equalsConstraint`, matching the
  `PropertyShapeData` field (the predicate is unchanged). `equals` is a query-builder method,
  and the query proxy answers a key from its own surface before it looks for a property with
  that label — so a property labelled `equals` returned the DSL method and the field tracer
  failed on a native function. The meta-shape could not read its own constraint. Anything
  looking a constraint up in `getPropertyShapeTerms()` by the label `equals` must now ask for
  `equalsConstraint`.

  Registration now reports the general case: `registerPropertyShape` and
  `registerRuntimeShape` check each label against the query DSL surface
  (`RESERVED_QUERY_DSL_NAMES`) and warn once per shape+label, naming the shape, the property
  and why selecting it will fail. It warns rather than throws — `size`, `id` and `some` are
  legitimate domain property names, such a property still round-trips and is still reachable
  by path through DSL-JSON, and throwing would break existing apps on upgrade.

  The reserved-name warning distinguishes the two proxy surfaces. A name on `QueryShape` is
  always shadowed; a name only on `QueryShapeSet` — `size`, `some`, `every`, `where`, `add`,
  `concat`, `none` — is fine to read directly and only shadowed when the shape is reached
  through a multi-valued property. Both messages now name the existing escape hatch,
  `select(['size'])`, which takes the label as a string and never touches the proxy.

- [#205](https://github.com/linked-cm/core/pull/205) [`48ecb4d`](https://github.com/linked-cm/core/commit/48ecb4dbdc20471bf19a4c4cc9d58ef90f5cd1b1) Thanks [@flyon](https://github.com/flyon)! - Expose the meta-model's SHACL constraint table via `getPropertyShapeTerms()` /
  `getPropertyShapeTerm(label)`, so an alternative serializer can look up each constraint's
  predicate, datatype and node kind rather than hard-coding its own copy.

  Purely additive — `buildPropertyShapeData` is unchanged. A host app's code→RDF shape sync uses
  this to emit the full SHACL constraint set (pattern, `sh:in`, ranges, lengths, class) instead of
  the five it previously enumerated by hand.

- [#206](https://github.com/linked-cm/core/pull/206) [`a4989a8`](https://github.com/linked-cm/core/commit/a4989a80e3619500238f6c1a8f60cc482458b99a) Thanks [@flyon](https://github.com/flyon)! - Add a boolean existence check to the query API: `Shape.exists(id)` and a terminal
  `.exists()` on the select builder.

  ```ts
  if (await SourceDocument.exists({ id })) {
    await SourceDocument.update(values).for({ id });
  } else {
    await SourceDocument.create({ id, ...values });
  }

  // or, for "does anything match?"
  await Person.select()
    .where((p) => p.name.equals("Semmy"))
    .exists();
  ```

  Until now "does this node exist?" had no direct expression. The natural workaround —
  `select().where(…).one()` — resolves to a row or `null`, so callers wrap it in a
  `.catch(() => null)` and convert; that swallow makes an unreachable store
  indistinguishable from a missing node, silently turning every
  `exists ? update : create` into an unconditional `create`.

  `.exists()` returns a real `Promise<boolean>` and never catches: a store, transport or
  lowering failure rejects, including an unresolved query-context reference in a where
  clause (which `exec()` still reports as `null`, unchanged).

  It also normalises the query to its cheapest correct form first. Dropped: the projection,
  preloads, sorting and pagination — none of them can change whether a _match_ exists, and
  honouring `offset` while dropping the projection could actively flip the answer, since
  `OFFSET` skips rows of a solution sequence whose cardinality depends on the projection.
  Kept: filters, `minus` entries and the subject. So
  `Person.select(p => p.name).orderBy(…).offset(10).exists()` costs and answers exactly the same
  as a bare `Person.exists({id})`.

  See the ask-query entry in this release for what that normalised query becomes on the wire and in
  SPARQL: `.exists()` is a shortcut for an ask query, which is its own query kind with its own
  `IDataset.askQuery` method.

- [#212](https://github.com/linked-cm/core/pull/212) [`44936de`](https://github.com/linked-cm/core/commit/44936ded51a0f84a9d9369c452b407c7f2ae2bb5) Thanks [@flyon](https://github.com/flyon)! - `Shape.upsert()` — create-or-replace against a known id, in one request.

  ```ts
  await SourceDocument.upsert({ filename, checksum }).for({ id });
  ```

  It replaces the branch callers otherwise hand-roll:

  ```ts
  if (await S.exists({ id })) await S.update(values).for({ id });
  else await S.create({ id, ...values });
  ```

  which costs two round-trips, races between them, and — if the existence check is wrong in the
  `false` direction — silently takes `create`, where `INSERT DATA` duplicates single-valued
  properties instead of erroring.

  **Semantics**

  - Replaces **only the properties named**; others on an existing node are untouched. It is not a
    whole-node replace.
  - Always asserts the node's type. `update().for({id})` does not — an update against an absent id
    writes its properties onto an untyped node that shape-scoped selects cannot find. That single
    triple is the entire difference between the two: `update`'s `WHERE` is a bare `OPTIONAL`, so it
    already matches when the node is missing.
  - Returns what `update` returns. It deliberately does not report whether it created or replaced —
    knowing that needs the extra read the single round-trip exists to avoid.
  - `.where()` and `.forAll()` throw: an upsert targets one known id.
  - Expression-valued fields throw. An expression reads the node's current value, which does not
    exist when upsert creates it, and SPARQL would silently drop the triple.

  **Wire format** — a new `op: "upsert"` envelope (`mode` is always `"for"`), documented in
  `documentation/dsl-json.md`. It is a distinct `op` rather than a new `mode` on `update` so that a
  consumer which does not understand it fails loudly instead of falling through to an
  update-every-instance.

  **IR** — a new `IRUpsertMutation` kind, with `upsertToAlgebra` / `upsertToSparql` alongside the
  update equivalents.

### Patch Changes

- [#207](https://github.com/linked-cm/core/pull/207) [`02a32e2`](https://github.com/linked-cm/core/commit/02a32e2bd3483e601b1761ea950e3771ff1c419b) Thanks [@flyon](https://github.com/flyon)! - Never emit a prefixed name whose local part is not a legal SPARQL `PN_LOCAL`.

  `Prefix.toPrefixed()` guarded only against `/`, so when a registered namespace was a proper
  string prefix of an IRI's own namespace the compaction produced names like
  `my-app:access#PolicyRegistry`. `#` is not in `PN_LOCAL`: the tokenizer ends the name at
  `my-app:access` and reads the rest of the line as a **comment**, eating the triple
  terminator and yielding a query the store rejects — with a parse error pointing at the
  _following_ line, which is why this was hard to attribute.

  The local part is now validated against a conservative `PN_LOCAL` allowlist and falls back to
  `<full-iri>` when it does not fit. `collectPrefixes` asks `toPrefixed` rather than
  re-implementing the rule, so the `PREFIX` block and the terms can never disagree.

- [#213](https://github.com/linked-cm/core/pull/213) [`46bc8de`](https://github.com/linked-cm/core/commit/46bc8def877ea741c62baa0e39bf49cec5855176) Thanks [@flyon](https://github.com/flyon)! - Read result bindings under the same sanitized variable name they were written with.

  `algebraToString` sanitizes a projection into a legal SPARQL variable — only letters, digits
  and underscore survive — while `resultMapping` derived the name it reads back without doing
  the same. A property named by a person ("Volume share", "Avg. basket") was therefore emitted
  as `?a0_Volume_share` and looked up as `a0_Volume share`, matching no binding: the value came
  back `null` with no error, for every multi-word property, on every query. Single-word names
  were unaffected, which made it look like missing data rather than a naming mismatch.

- [#189](https://github.com/linked-cm/core/pull/189) [`70a6d33`](https://github.com/linked-cm/core/commit/70a6d33e01f7eaab0e01cc7b59b2bc4c54118655) Thanks [@carlenmy](https://github.com/carlenmy)! - Register `PropertyShape.defaultValue` as a queryable property.

  `sh:defaultValue` was read from config and emitted by `PropertyShape.getResult()`,
  and the published `ShapeDetails` type declares it — but the property was never
  registered in the meta-model, so any query referencing `defaultValue` threw
  before executing. Adds the missing `sh:defaultValue` ontology term and its
  `createPropertyShape` registration, mirroring the existing generic `hasValue`
  registration (literal or IRI, `maxCount: 1`).

- [#209](https://github.com/linked-cm/core/pull/209) [`0eb6b3c`](https://github.com/linked-cm/core/commit/0eb6b3ce841d895734f2c94602f25d412b9fef25) Thanks [@flyon](https://github.com/flyon)! - Fix `update(expr).where(…)` writing one value per node in the store when the expression traverses a
  relation.

  ```ts
  Person.update((p) => ({ hobby: p.bestFriend.name.ucase() })).where((p) =>
    p.name.equals("Moa")
  );
  ```

  The traversal's leaf property was emitted as an `OPTIONAL` _beside_ the traversal edge rather than
  inside it, and before it:

  ```sparql
  OPTIONAL { ?__trav_0__ <…/name> ?__trav_0___name . }   # subject var not yet bound
  OPTIONAL { ?a0 <…/bestFriend> ?__trav_0__ . }
  ```

  The first `OPTIONAL` introduces `?__trav_0__` and so shares no variable with anything to its left —
  a left join with no join condition, i.e. a cartesian product over every node in the store carrying
  that predicate. The second cannot repair it: the variable is already bound, and `OPTIONAL` never
  removes rows. Every resulting row then reached the `INSERT`, so a single-valued property was written
  once per named node, with values taken from unrelated nodes.

  The leaf is now nested inside the edge's `OPTIONAL`, which is what `.for(id)` already emitted for the
  identical expression — the two mutation paths disagreed.

  Only `update()` with a **computed expression that traverses a relation** _and_ a `.where()` clause is
  affected. Plain `update().where()`, and any `update().for(id)`, were already correct.

## 2.17.0

### Minor Changes

- [#198](https://github.com/linked-cm/core/pull/198) [`4a3f607`](https://github.com/linked-cm/core/commit/4a3f6070089396cc596a01703dcfc8939fcb69f0) Thanks [@flyon](https://github.com/flyon)! - Add `canonicalPathKey(expr)` — a stable, prefix-independent identity for a property path.

  A `PathExpr` needs a scalar form whenever it is used as an identity: keying a map of properties, comparing two paths, or naming a property across a process boundary. `pathExprToSparql` cannot serve that purpose — it renders for humans and for queries, shortening IRIs via `formatUri`, so the same path serialises differently depending on which prefixes happen to be registered in the current process.

  ```ts
  import { canonicalPathKey } from "@_linked/core/paths/pathExprToSparql";

  canonicalPathKey("https://schema.org/name"); // 'https://schema.org/name'
  canonicalPathKey({ id: "https://schema.org/name" }); // 'https://schema.org/name' — same key
  canonicalPathKey({ seq: [a, b] }); // '<a>/<b>'
  canonicalPathKey({ inv: a }); // '^<a>'
  ```

  Absolute IRIs, always, never prefixed, so a catalog written in one process matches the same catalog read in another. A **simple** path returns the bare predicate IRI, so single-predicate property identities are unchanged and only complex paths gain a new spelling. Note it is an _identity_, not a round-trippable path: a bare IRI is not valid property-path syntax, so a simple key cannot be fed back to `parsePropertyPath` (complex keys can).

  **Fixes:** `normalizePropertyPath` threw on any bare absolute IRI. `'https://schema.org/name'` contains `/`, so it matched the path-operator test and was handed to the path parser, which then failed on the `//` in the scheme. This was invisible for as long as paths arrived as `NamedNode`s or prefixed names from decorators, and appears the moment a plain IRI string is used — which is every simple property in a shape catalog. A hierarchical IRI is now distinguished from a prefixed-name sequence, so `'ex:a/ex:b'` still parses as a sequence and `'<a>/<b>'` still parses as an expression.

  `PropertyShapeConfig.path` now documents all four accepted forms, including that an ontology term is passed **directly** (`documents.confidence`) and never via `.id` — which would unwrap it back to the bare string.

- [#199](https://github.com/linked-cm/core/pull/199) [`ec22ee1`](https://github.com/linked-cm/core/commit/ec22ee170eed4c9dfb2366b6fcd73d800ec16525) Thanks [@flyon](https://github.com/flyon)! - `syncShapes` can scope its orphan sweep to the namespaces it owns.

  The sweep previously pruned every store-only shape it found. In a **multi-writer** dataset — an app-data store written by more than one package — that means one writer's sync deletes shapes another writer legitimately owns.

  ```ts
  await syncShapes(shapes, { orphanScope: "ownedNamespaces" });
  ```

  - `'all'` _(default, unchanged)_ — prune every store-only shape. Correct when the sync is the sole writer.
  - `'ownedNamespaces'` — only prune shapes in namespaces this sync owns.
  - `'none'` — never prune.

  Additive: omit the option and behaviour is exactly as before.

- [#201](https://github.com/linked-cm/core/pull/201) [`fe7ed7d`](https://github.com/linked-cm/core/commit/fe7ed7de71c0fc95727c5f8e7bcdce97dc19bdf3) Thanks [@flyon](https://github.com/flyon)! - `xsd:time` properties take a pattern-checked **string**, written as a typed literal.

  **Breaking for `xsd:time` only:** a `Date` on an `xsd:time` property is now rejected. `xsd:date` and `xsd:dateTime` are unchanged and still take a `Date` and only a `Date`.

  A time of day is not an instant. Using `Date` for one means inventing a date to carry it: the date half is meaningless, is discarded during serialisation anyway, and makes two identical clock times recorded on different days compare unequal. JavaScript has no time-only type — `Temporal.PlainTime` is the right answer and is not yet available — so the lexical form is the honest representation.

  ```ts
  @literalProperty({path: schedule.startsAt, datatype: xsd.time, maxCount: 1})
  get startsAt(): string { return ''; }

  Appointment.create({startsAt: '14:30:00'});
  // <…> <…#startsAt> "14:30:00"^^xsd:time .
  ```

  Accepted: `HH:MM:SS`, optional milliseconds, optional `Z` or `±HH:MM` offset — `'14:30:00'`, `'14:30:00.250'`, `'14:30:00Z'`, `'14:30:00.250+02:00'`. Ranges are enforced _by the pattern_ (hours `00-23`, minutes and seconds `00-59`), so `'25:00:00'` is rejected rather than written as a malformed literal that no engine will match — a failure that otherwise surfaces as "the data is simply missing". The optional timezone is accepted because it is valid `xsd:time`; rejecting `'14:30:00Z'` would make the check stricter than the datatype it validates.

  **The serialisation half matters as much as the validation.** Mutation literals are typed from the _JavaScript_ type when they reach SPARQL, so a plain string would be written as a plain literal and silently stop matching the property it was meant to fill. A string on an `xsd:time` property is now typed from the **declared** datatype instead.

  That behaviour is driven by an explicit allow-list rather than "type every string from whatever is declared". A string reaching a numeric or boolean property is a mistake `assertValid` rejects; typing it from the declaration would instead write a plausible-looking `"abc"^^xsd:integer` and hide the error in the data. Only datatypes for which a string is a valid lexical form belong in the list.

### Patch Changes

- [#200](https://github.com/linked-cm/core/pull/200) [`0fc0fcf`](https://github.com/linked-cm/core/commit/0fc0fcf988e07624ae13acc4540c63975ed89a5a) Thanks [@flyon](https://github.com/flyon)! - Temporarily relax the `new Shape()` constructor guard.

  The guard added in the shape-instantiation work rejects `new SomeShape()` outright, on the principle that shapes are metadata rather than data. That principle stands — but several framework classes legitimately `extends Shape` and are constructed as runtime service objects (`LinkedServer`, `BackendAPIStore`, `LocalFileStore`, `LincdAPI`, `LincdWebApp`), and the guard crashes a consuming backend at boot.

  The constructor returns to its pre-guard behaviour: it accepts an optional node reference and sets `id`, mirroring `createShapeTarget`. `validate()` / `assertValid()` from the same release are **untouched** — only the constructor throw is deferred.

  This is a deliberate, temporary relaxation, kept as one revertible commit. Re-enable the guard once those classes move to composition or a non-`Shape` base.

## 2.16.1

### Patch Changes

- [#194](https://github.com/linked-cm/core/pull/194) [`2cef8f7`](https://github.com/linked-cm/core/commit/2cef8f79d8bf63680951892132fe753092241323) Thanks [@flyon](https://github.com/flyon)! - `validate()` no longer passes silently when it cannot resolve a shape.

  Neither inheritance nor nesting is carried inside a `NodeShapeData`: a subclass's `propertyShapes` holds only its own, and a property's `valueShape` is a bare `{id}`. The validator resolves both through the shape registry by id — so a caller holding only decorator-generated shape objects can validate with those alone, and `validate(Slide, data)` and `validate(Slide.shape, data)` return the same report. Passing a shape class remains supported; it was never required.

  When such a lookup fails — a shape object whose id was never registered, e.g. one deserialized in a process where the shape definitions were never loaded — the result used to be a false clean bill of health. A shape whose id was unregistered lost its inherited property shapes, so required inherited properties went unchecked _and_ any that were supplied were reported as undeclared keys; an unresolvable nested value was skipped entirely, letting a node report `conforms: true` on the strength of a branch that was never looked at.

  Both now produce an `sh:NodeConstraintComponent` violation naming the shape that could not be resolved:

  ```
  Cannot validate the value of 'author': its shape '…/Author' is not registered.
  Cannot validate the value of 'anything': the property declares no shape for its values.
  Add a 'shape' to its @objectProperty decorator, or give the value a 'shape' key.
  ```

  The second case also catches something that previously passed validation and then threw during normalization: a plain object supplied to a property that declares no shape for its values.

## 2.16.0

### Minor Changes

- [#188](https://github.com/linked-cm/core/pull/188) [`a05a59b`](https://github.com/linked-cm/core/commit/a05a59b78d95e857079aba9c1b43e2be2d8043b1) Thanks [@flyon](https://github.com/flyon)! - **New: `validate(shape, data)`** — SHACL-aligned validation of a plain object against a shape, returning every violation at once instead of throwing on the first.

  New root exports: `validate`, `assertValid`, `ShapeValidationError`, and the types `ValidationReport`, `ValidationResult`, `ValidationMode`, `ValidateOptions`, `ValidatableShape`.

  ```ts
  import { validate } from "@_linked/core";

  const report = validate(Slide, extractedFromDocument);
  report.conforms; // false
  report.results[0];
  // {
  //   sourceConstraintComponent: {id: 'http://www.w3.org/ns/shacl#MinCountConstraintComponent'},
  //   resultSeverity: {id: 'http://www.w3.org/ns/shacl#Violation'},
  //   resultMessage: "Property 'title' requires at least 1 value(s), but none were provided.",
  //   resultPath: {id: '…/props/title'},
  //   propertyPath: 'title',
  // }
  ```

  No builder, no store round-trip. Pass `{mode: 'partial'}` to check only the values provided (an update) rather than the whole node (a create), and `{maxDepth}` to bound descent into nested creates. `assertValid()` is the throwing form; `ShapeValidationError.report` carries the same report.

  Each result is one `sh:ValidationResult` under SHACL's own property names, with IRI-valued fields as `{id}` node references — so a report can be persisted by an ordinary create query against shape classes for `sh:ValidationReport` / `sh:ValidationResult`, with no transform step.

  **Constraints now enforced on writes** that were previously parsed and serialized but never checked: `sh:datatype`, `sh:minInclusive` / `sh:maxInclusive` / `sh:minExclusive` / `sh:maxExclusive`, `sh:minLength` / `sh:maxLength`, `sh:pattern`, and `sh:in`. These check the value in hand, so they apply to creates, updates, and the values inside a `{add: […]}` set modification.

  **Mutations arriving as DSL-JSON are validated too.** `lowerMutationJSON` previously checked only that each property existed on the shape, so an inbound mutation was held to a weaker standard than a locally-built one. It now runs the same validator, `complete` for creates and `partial` for updates.

  **Behavioural changes to review before upgrading:**

  - `Shape.create(data).toJSON()` now throws when a required (`minCount >= 1`) property is missing. Previously only `lower()` and `exec()` did — `toJSON()`, `lower()` and `exec()` now reject identical input.
  - Required properties of _nested_ creates are now checked; previously unchecked at any level.
  - A failing mutation reports every violation rather than the first. Individual messages are unchanged; the aggregated `Missing required fields for 'X': a, b` message is replaced by one result per property.
  - A mistyped literal is now rejected: `{age: '42'}` on an `xsd:integer` property throws. This is a correctness fix — mutation literals are typed from the JavaScript value when they reach SPARQL, so that string was being written as an untyped literal.
  - Properties declared `xsd:date`, `xsd:dateTime` or `xsd:time` accept a JavaScript `Date` and nothing else; a lexical string is now a violation.
  - The serializer honours the declared `sh:datatype` for temporal and numeric literals. One `Date` becomes `"2020-06-15"^^xsd:date` on an `xsd:date` property and a full timestamp on an `xsd:dateTime` one; a property declared `xsd:long` or `xsd:decimal` now emits that datatype instead of the `xsd:integer` / `xsd:double` inferred from the value. Neither the IR nor the wire format changed.

  See `docs/reports/027-shape-validation-report.md` for the full mapping tables, design decisions, and known limitations.

## 2.15.1

### Patch Changes

- [#182](https://github.com/linked-cm/core/pull/182) [`f3f2c4a`](https://github.com/linked-cm/core/commit/f3f2c4adccad155ebd0736ec9f3f09341cf226c2) Thanks [@abdipramana](https://github.com/abdipramana)! - Preserve child property keys when lowering nested array selections. Queries such as `Action.select(action => ({image: action.image.select(image => [image.contentUrl])}))` now map the nested value to `image.contentUrl` instead of incorrectly returning it as `image.image`.

- [#183](https://github.com/linked-cm/core/pull/183) [`81c7b56`](https://github.com/linked-cm/core/commit/81c7b56d0e2ac4678eda33883c82d7ef5b2d47ee) Thanks [@abdipramana](https://github.com/abdipramana)! - Preserve concrete nested shapes when serializing polymorphic `preloadFor()` queries. A preload such as `person.pets.as(Dog).preloadFor(DogCard)` now records the `Dog` shape IRI on the wire, allowing fields defined only on `Dog` to resolve correctly after client-server deserialization.

## 2.15.0

### Minor Changes

- [#177](https://github.com/linked-cm/core/pull/177) [`e5373fd`](https://github.com/linked-cm/core/commit/e5373fdae5824eea9750d11fc16ae4ff2d537c55) Thanks [@flyon](https://github.com/flyon)! - Shapes are now metadata-only: `Shape` subclasses can no longer be instantiated, and SHACL metadata is exposed as plain objects.

  **Behavioral change — `new SomeShape()` throws.** Constructing any `Shape` subclass now throws a clear error steering you to the DSL (`Shape.select(...)`, `.create(...)`, `.update(...)`, `.delete(...)`). Shapes never carried live data — their decorated getters only returned typing stubs — so this turns a silent footgun into a loud error. All querying and mutation continues to go through the DSL exactly as before.

  **Metadata is plain objects.** `SomeShape.shape` and each property shape are now plain `NodeShapeData` / `PropertyShapeData` objects (importable as types from `@_linked/core`), not class instances. The former `NodeShape` / `PropertyShape` instance methods are now free functions, exported from the package:

  ```ts
  import {
    getPropertyShapes, // (nodeShape, includeSuperClasses?) => PropertyShapeData[]
    getUniquePropertyShapes, // (nodeShape) => PropertyShapeData[]
    getPropertyShape, // (nodeShape, label, checkSubShapes?) => PropertyShapeData | undefined
    addPropertyShape, // (nodeShape, propertyShape) => void
    nodeShapeEquals, // (a, b) => boolean
  } from "@_linked/core";

  // before: Person.shape.getUniquePropertyShapes()
  // now:    getUniquePropertyShapes(Person.shape)
  ```

  If you read shape metadata via the old instance methods, switch to these free functions; if you only use the query DSL, no change is needed.

  **Deprecations (scheduled for removal):** `Shape.getSetOf`, `Shape.mapPropertyShapes`, `propertyShapeToResult`, and the `PropertyShapeResult` type. Read the plain `PropertyShapeData` fields directly instead of the result projection.

  **`SparqlDataset` no longer extends `Shape`.** A SPARQL-backed dataset is a live store, not a metadata shape; it never used any `Shape` member. This has no effect on constructing or using datasets/stores.

## 2.14.4

### Patch Changes

- [#174](https://github.com/linked-cm/core/pull/174) [`55fcf97`](https://github.com/linked-cm/core/commit/55fcf97ec97ff03fce08a9ae0ff0d62bb896c5a2) Thanks [@flyon](https://github.com/flyon)! - Dev-only warning when a shape registers under a numerically-suffixed URI (e.g. `.../Person2`) with the same `targetClass` as its base — the signature of a bundler emitting more than one copy of a framework package, which silently breaks cross-runtime shape lookup. Surfaces a build-config regression loudly instead of a no-op at query-forward time.

## 2.14.3

### Patch Changes

- [#169](https://github.com/linked-cm/core/pull/169) [`806dbec`](https://github.com/linked-cm/core/commit/806dbec8aab355a636dc41dc91fa7ef8b703c5bc) Thanks [@flyon](https://github.com/flyon)! - docs: surface the owned-properties cleanup in the README overview — the "Full CRUD Operations" feature bullet now notes automatic cleanup of owned (`contains`) values on replace/remove/delete and links to the "Owned properties (`contains` / `dependent`)" section.

## 2.14.2

### Patch Changes

- [#164](https://github.com/linked-cm/core/pull/164) [`17bfb35`](https://github.com/linked-cm/core/commit/17bfb35049aff5e3482ea54cbcc074639476adbe) Thanks [@flyon](https://github.com/flyon)! - docs: document **owned properties** in the README — a new "Owned properties (`contains` / `dependent`)" section under Shapes explaining exclusive-ownership object properties (`contains: true`) and the automatic cascade cleanup on update-replace, set-remove, and parent-delete, and how the property-level `contains` flag differs from the shape-level `dependent` flag. No code change.

## 2.14.1

### Patch Changes

- [#158](https://github.com/linked-cm/core/pull/158) [`eec6f34`](https://github.com/linked-cm/core/commit/eec6f34f8b73b2740efa8f61dce110bd5ea4ff04) Thanks [@flyon](https://github.com/flyon)! - Fix: a DSL `update()` that replaces, unsets, or set-removes a `contains` (owned) object property now deletes the previously-owned node's own triples instead of leaving it as an orphan in the graph. Previously only the one-hop edge was unlinked (and dependent-typed _descendants_ cascaded), so e.g. replacing a `contains`-owned `ImageObject` via `Workspace.update({image: {contentUrl}})` accumulated stale `ImageObject` nodes.

  The cleanup is driven by the property's `contains` flag (exclusive ownership) and does **not** require the owned child shape to be marked `dependent`. It is safe when there is no prior value (the owning edge is bound in-query, so a missing old value is a no-op).

  New internal export `buildOwnedSelfDelete` in `src/sparql/irToAlgebra.ts` (mirrors `buildOwnedCascade`) for lowering/testing.

## 2.14.0

### Minor Changes

- [#155](https://github.com/linked-cm/core/pull/155) [`c6978a0`](https://github.com/linked-cm/core/commit/c6978a0b88037cf9e3446c91d551b6aa8a6d87b6) Thanks [@flyon](https://github.com/flyon)! - DSL: a shapeless IRI-valued object property (an `@objectProperty` / SHACL property with no value shape and a non-Literal node kind, e.g. `sh:path`) now projects the value's node reference `{id}` in a `.select()` instead of throwing "No shape set for objectProperty". Mirrors how a `shape: Shape` object property (e.g. `sh:targetClass`) already resolves — lets the DSL read raw IRI predicates back out of a store (e.g. reading a SHACL shape catalog). Polymorphic values (rdf:List / PathNode) resolve to their node ref; full structural projection is the `byShape` follow-up (backlog 031).

## 2.13.1

### Patch Changes

- [#152](https://github.com/linked-cm/core/pull/152) [`213467d`](https://github.com/linked-cm/core/commit/213467d07c3e586f0d48336065318a71a9402e73) Thanks [@flyon](https://github.com/flyon)! - Remove the `development` export condition (pointed at `src`, which isn't shipped to npm). Monorepo dev resolves workspace source via the cli Vite plugin; standalone resolves `import → lib`. No consumer-visible change.

## 2.13.0

### Minor Changes

- [#149](https://github.com/linked-cm/core/pull/149) [`a875dc5`](https://github.com/linked-cm/core/commit/a875dc536bc0100063a865c31f8a9e3d87a38aa4) Thanks [@flyon](https://github.com/flyon)! - ESM-only — drops the CommonJS build (`type: module`, no `require` export condition, no `lib/cjs`); global-backed query dispatch shared across duplicate module copies; ESM-safe dir resolution; root `types` field fix.

## 2.12.0

### Minor Changes

- [#144](https://github.com/linked-cm/core/pull/144) [`6dafbc7`](https://github.com/linked-cm/core/commit/6dafbc7c801c3b89bc35a8b3a4922693f28aab51) Thanks [@flyon](https://github.com/flyon)! - Repo-wide analysis follow-through (reports 021–024): leanness, security hardening, and functional-gap fixes. Highlights users should know about:

  **New query capabilities**

  - Membership: `.oneOf([...])` / `.notOneOf([...])` on any query property → SPARQL `IN` / `NOT IN` (empty list constant-folds to match-nothing / match-everything). Works in `.where()` and inside `.some()`/`.every()`.
  - Set size comparisons: `.size().gt(n)` (and `gte`/`lt`/`lte`/`neq`) → `HAVING(count(…) <op> n)`, not just `.equals()`.
  - Multi-key sort now honors a per-path direction: `sortBy: [{name:'ASC'}, {age:'DESC'}]` no longer collapses to the first direction.

  **New exports**

  - `Shape` and `LinkedStorage` are now exported from the package root; the SPARQL layer is reachable at `@_linked/core/sparql`.

  **SHACL**

  - `minInclusive`/`maxInclusive`/`minExclusive`/`maxExclusive`/`minLength`/`maxLength`/`pattern` on a property now serialize into the synced shape (previously declared but silently dropped).

  **Correctness fixes (previously silent-wrong or crashing)**

  - SPARQL operator precedence: nested arithmetic like `a.plus(b).times(c)` now parenthesizes correctly (was emitted as `?a + ?b * ?c`).
  - Mutation input: a computed value in `create` now throws a clear error instead of silently dropping the field; a `null` mutation value no longer crashes; `{add:[…], name:'x'}` no longer silently discards `name`.
  - Nested-select pagination (`.friends.select(...).limit(5)`) now survives DSL-JSON round-trips instead of returning the unbounded set.

  **DSL-JSON wire format** (canonical/interop format — see `documentation/dsl-json.md`)

  - Reconciled with its spec and made more LLM-authorable: relation-keyed projection is the single canonical form; word-operator aliases (`equals`/`gt`/…) are accepted alongside symbols; the seven system value-tags are now `@`-sigiled (`@id`, `@ctx`, `@date`, `@list`, `@add`/`@remove`, `@unset`, `@path`) so a property may be named `date`/`id`/`path`/… without collision. No released consumer persists the old format.

  **Action needed / behavior changes**

  - **`Expr` module trimmed** — the property-first delegators (`Expr.plus`, `Expr.eq`, `Expr.regex`, `Expr.bound`, `Expr.ucase`, …) were removed. Use the fluent form instead: `p.age.plus(1)`, `p.name.matches(/^A/)`, `p.name.isDefined()`, `p.hobby.oneOf([…])`. `Expr` keeps only the non-property-first ops: `now`, `ifThen`, `firstDefined`, `concat`, `not`.
  - **Louder errors** — accessing an undecorated property inside a query callback now throws (it previously warned and returned a garbage constant); `setQueryContext` with an unmaterializable value throws instead of silently no-op'ing; `create`/`update` now reject cardinality (`minCount`/`maxCount`) and literal-vs-relation kind violations at build time.

  **Security** — closed both critical SPARQL-injection vectors (unvalidated IRIs in `formatUri`, unescaped function/aggregate names), plus variable sanitization, a decode recursion-depth cap (DoS), and prototype hygiene on inbound JSON.

  **Leanness** — removed ~1000 lines of dead code, dropped an unused runtime dependency, stopped publishing test-helpers in the package artifact, and fixed a `NodeShape.type` predicate that was clobbered to `sh:description`.

## 2.11.1

### Patch Changes

- [#140](https://github.com/linked-cm/core/pull/140) [`3aeaa0a`](https://github.com/linked-cm/core/commit/3aeaa0a6e86a3012fb33dfa6f29397b5bd312c5d) Thanks [@flyon](https://github.com/flyon)! - Fix the package root `types` field, which pointed to a nonexistent `./index.d.ts`. It now points to `./lib/esm/index.d.ts` (the real declarations, matching the `exports` map). Consumers using the legacy `moduleResolution: "node"` (which reads the root `types` fallback rather than the `exports` map) can now resolve `@_linked/core`'s types for the root import; subpath imports already resolved via `typesVersions`.

## 2.11.0

### Minor Changes

- [#134](https://github.com/linked-cm/core/pull/134) [`e2de396`](https://github.com/linked-cm/core/commit/e2de3963f126afd24d41424abf02ecf03e127233) Thanks [@flyon](https://github.com/flyon)! - Add `exec(target?: IDataset)` to the four query builders (`SelectBuilder`, `CreateBuilder`, `UpdateBuilder`, `DeleteBuilder`) for targeted query execution against an explicit dataset.

  ```ts
  // Run against one specific store/router instead of the global default; the global router is untouched.
  await Person.select((p) => p.name).exec(someStore);
  await NodeShape.create(data).withId(iri).exec(branchStore);
  ```

  - Passing a `target` (a store, or a router — a router _is_ an `IDataset`) runs the query on that dataset only. Omitting it is unchanged (global dispatch), and `await`ing a builder (the PromiseLike path) always stays global — only an explicit `.exec(target)` overrides.
  - `selectQuery` is required on `IDataset`; the mutation methods are optional, so a mutation `exec(target)` **rejects** with a clear message if the target can't perform the op. All `exec` methods are now `async`, so failures (unsupported target, missing global dispatch) surface as rejected promises rather than synchronous throws.

  `syncShape(target, ds?)` and `syncShapes(ds?)` now accept an optional dataset that threads through to every `.exec(ds)`. For `syncShapes`, `ds` is a plan-time parameter feeding both the orphan-detection read and the delete/create thunks, so orphans are computed against the same store they're pruned from; the returned thunks stay nullary.

  ```ts
  const { store } = await getBranchMetadataStore(projectId, branch);
  await syncShape(Person, store)(); // materialize Person's sh:NodeShape into a per-branch store
  ```

  No routing/config/`LinkedStorage` changes — purely an execution-target override on the builder. See `docs/reports/021-targeted-query-execution.md`.

## 2.10.2

### Patch Changes

- [#130](https://github.com/linked-cm/core/pull/130) [`d1d435f`](https://github.com/linked-cm/core/commit/d1d435f85e93091ee795c363465c95b9760615ac) Thanks [@flyon](https://github.com/flyon)! - Fixed 9 correctness bugs in query lowering and result mapping (nested sub-select filters, `.one()` truncation, `isNotDefined`/`defaultTo`/`Expr.ifThen` in `.where()`, nested aggregates, expression-over-traversal projections and updates). Most previously returned silently wrong results rather than errors. No public API changes — see `docs/reports/020-linked-query-test-coverage.md` for details.

## 2.10.1

### Patch Changes

- [#122](https://github.com/linked-cm/core/pull/122) [`9fa981e`](https://github.com/linked-cm/core/commit/9fa981e508950c6d470c78a9ee3a938cd776e3c5) Thanks [@flyon](https://github.com/flyon)! - DSL-JSON is now a compact, **IR-free wire grammar**. `query.toJSON()` no longer embeds
  `IRExpression` in where-clauses or `{kind:…}` value tags in mutations — the wire reads like the DSL,
  and `fromJSON()` rehydrates it losslessly (`lower(fromJSON(query.toJSON())) ≡ lower(query)`).

  (Pre-adoption, so this ships as a patch despite the wire-shape change — there are no published
  consumers of the old format to protect.)

  **Where-clauses** are path-keyed conditions with an S-expr fallback:

  ```jsonc
  { "where": { "name": "Alice", "age": { ">": 18 } } }        // implicit equals + implicit AND
  { "where": { "friends.some": { "name": "Moa" } } }          // quantifiers: some / every / none
  { "where": ["<", ["+", ["STRLEN", {"path":"name"}], 10], 100] }  // computed → S-expr array
  ```

  Values follow one grammar: a bare scalar is a literal; `{id}` a node ref; `{$ctx}` / `{$ctx,path}` a
  query-context reference; `{date}`, `{list}`, `{unset}`, `{add,remove}` the tagged kinds; a computed
  value is an S-expr.

  **Projections** use bare dotted-string leaves (`"name"`, `"friends.friends.name"`), `{as, value}` for
  computed fields, scoped relation filters, and inline `as(<ShapeLabel>)` casts.

  **Mutations** carry path-keyed node data:

  ```jsonc
  {
    "op": "create",
    "shape": "…/Person",
    "data": {
      "name": "Alice",
      "bestFriend": { "name": "Bestie" },
      "friends": { "list": [{ "id": "…" }] }
    }
  }
  ```

  with reserved `__id` (a fixed/predefined id) and `__shape` (the concrete shape, emitted only for a
  subclass instance under a superclass-typed relation).

  **Envelope:** `sortBy` is now an ordered array of `{path: direction}` (element order = precedence);
  `.one()` serializes as `one` (was `singleResult`); the deprecated `orderDirection` is gone.

  **Breaking / behavioral notes**

  - The wire shape of `query.toJSON()` changed across the board; anything that read the old
    IR-embedding / `{shape,fields}` / `{kind:…}` forms must move to the new grammar.
  - The exported types `MutationValueJSON` and `MutationNodeDataJSON` changed shape accordingly.
  - `and`, `or`, and `not` are now **reserved property labels** (they are boolean combinators in a
    where-clause and have no key-position escape) — declaring a property with one of those names throws
    at shape registration.

  See the full [DSL-JSON specification](./documentation/dsl-json.md). Deferred edge items are tracked
  in `docs/backlog/002-dsl-json-open-items.md`.

## 2.10.0

### Minor Changes

- [#114](https://github.com/linked-cm/core/pull/114) [`30dd8d4`](https://github.com/linked-cm/core/commit/30dd8d47a990836dce2c078d07e50258b7a1c659) Thanks [@flyon](https://github.com/flyon)! - Flip the query contract: datasets receive the live query, DSL-JSON is the wire format, and the IR becomes an opt-in store detail behind a free `lower()`.

  **Breaking changes** (the package is pre-adoption, so this ships as a minor rather than a major — there are no published consumers to protect yet)

  - **`build()` is removed** from all builders. Use the free `lower(query)` function to produce IR:
    ```ts
    import { lower } from "@_linked/core";
    const ir = lower(query); // select or any mutation
    ```
  - **`IDataset` methods now receive the live (closed) query object, not IR.** A dataset opts into the IR by calling `lower(query)`, or forwards the query as DSL-JSON via `query.toJSON()`:
    ```ts
    class MyStore implements IDataset {
      async selectQuery(query: SelectQuery) {
        return run(lower(query));
      }
    }
    ```
  - **`SelectQuery`/`CreateQuery`/`UpdateQuery`/`DeleteQuery` are now closed read-only interfaces** (the live query), not aliases of the IR. The IR types are `IRSelectQuery` / `IRCreateMutation` / `IRUpdateMutation` / `IRDeleteMutation`.
  - **`QueryBuilder` is renamed to `SelectBuilder`** (a deprecated `QueryBuilder` alias is still exported).

  **New: DSL-JSON, the standardized wire format**

  Every query — select and every mutation — serializes losslessly to a compact, versioned JSON structure and rehydrates anywhere:

  ```ts
  import { fromJSON } from "@_linked/core";
  const json = query.toJSON(); // builder → DSL-JSON (carries a wire version `v` and the shape)
  await fromJSON(json).exec(); // DSL-JSON → live query → run (kind-detected by `op`)
  ```

  See the new [DSL-JSON specification](./documentation/dsl-json.md) for the envelope shapes, value encodings, and versioning.

  **New: `{$ctx}` query-context references**

  A query can reference the current context (e.g. the signed-in user) without resolving it yet — it travels on the wire as `{$ctx: "user"}` and is resolved at lowering time, whether the context is set or unset when the query is built. Works for the select subject, update target, mutation field values, delete ids, and where-clause args:

  ```ts
  Person.select((p) => p.name).for(getQueryContext("user")); // subject: {$ctx:"user"}
  Person.delete(getQueryContext("user")); // delete-by-context (no .for() needed)
  Person.update({ hobby: "x" }).for(getQueryContext("user"));
  ```

  Mutations throw `UnresolvedContextError` if the context isn't set at lowering; selects resolve to `null`. `subscribeQueryContext(fn)` is exported as the reactivity primitive for re-running queries when a context lands.

  **New / changed exports**

  `lower`, `fromJSON`, `lowerMutationJSON`, `encodeNodeData`, `decodeNodeData`, `subscribeQueryContext`, `UnresolvedContextError`, `encodeContextRef`, `isContextRefJSON`, `resolveContextId`, `CONTEXT_REF_KEY`, and the types `ContextRefJSON` / `DeleteId` / `IRSelectQuery` / `IR*Mutation`.

  **Tree-shaking**

  The IR pipeline (and the SPARQL layer) is reachable only through `lower()`. A client that builds, serializes, and forwards queries but never lowers them tree-shakes the entire IR + SPARQL pipeline out of its bundle. `package.json` now declares `sideEffects` accordingly.

## 2.9.0

### Minor Changes

- [#109](https://github.com/linked-cm/core/pull/109) [`1ed833d`](https://github.com/linked-cm/core/commit/1ed833d4a655e2202fbe2087456f6a95012c0152) Thanks [@flyon](https://github.com/flyon)! - Add `syncShape(target)` — a scoped, single-shape counterpart to `syncShapes()`.

  Materializes **one** code-registered NodeShape into the store (delete → recreate, so the delete
  cascade-cleans the old property-shape / list / path subtrees and the create rebuilds them) and does
  **not** run the store-wide orphan sweep, so other shapes in the store are untouched. Useful when an
  app/package wants to bind a single reused shape into a dataset without reconciling (or pruning) the
  whole shape set.

  ```ts
  import { syncShape } from "@_linked/core";

  await syncShape(Person)(); // by shape class
  await syncShape(Person.shape.id)(); // or by NodeShape IRI
  // composes with itself / syncShapes (each returns one unexecuted thunk):
  await Promise.all(
    [syncShape(Person), syncShape(Address)].map((run) => run())
  );
  ```

  Accepts a shape class or its NodeShape IRI string; throws for framework/meta shapes and
  unregistered IRIs. The per-shape sync thunk is now rebuilt fresh on each invocation, so a thunk
  can be safely re-run (idempotent). See `docs/reports/016-shacl-rdf-serialization.md`.

## 2.8.0

### Minor Changes

- [#91](https://github.com/linked-cm/core/pull/91) [`46b519e`](https://github.com/linked-cm/core/commit/46b519eae3abf9a243f2f04acb04e338635b2e6a) Thanks [@flyon](https://github.com/flyon)! - Development-mode source resolution and an instance-count diagnostic.

  - **Conditional `development` exports.** `package.json` now declares a `development` export condition resolving to `./src/*.ts` (and `./src/index.ts` for the root). Vite's browser-side resolver picks the TypeScript source in dev mode, enabling HMR-on-source for `@_linked/core` from a consuming app. Production resolution (`import` → `lib/esm`, `require` → `lib/cjs`, `types`) is unchanged.
  - **`LinkedStorage.getLoadedInstanceCount(): number`** — new public static method reporting how many `@_linked/core` instances are registered on the global tree (a diagnostic for the Vite-SSR-vs-Node-resolver dual-load split).

- [#91](https://github.com/linked-cm/core/pull/91) [`46b519e`](https://github.com/linked-cm/core/commit/46b519eae3abf9a243f2f04acb04e338635b2e6a) Thanks [@flyon](https://github.com/flyon)! - Shape, package, and framework-vocabulary IRIs now use the canonical `linked.cm` namespace, with a configurable per-package publish root.

  **New scheme (arch-aligned):**

  - Shape IRIs: `https://linked.cm/shape/{packageSlug}/{ShapeName}` (PascalCase shape name; previously `https://data.lincd.org/module/{sanitized}/shape/{lowercased}`).
  - Package IRIs: `https://linked.cm/pkg/{packageSlug}` (previously `…/module/{name}`).
  - Framework vocabulary: `https://linked.cm/ont/linked-core/` (prefix `linked_core`; previously `https://purl.org/on/lincd/`, prefix `lincd`). The `Module` term is renamed to `Package`.

  **New / changed public API:**

  - `linkedPackage(name, { baseUri? })` — packages declare where they publish. `baseUri` defaults to `https://linked.cm/` (first-party); a host app can inject a workspace-scoped root (`{workspaceSlug}.example.org`) for private packages. The IRI slug is the package **basename** with the npm scope dropped (`@_linked/core` → `core`, `@linked.cm/blog` → `blog`); there is no separate slug param. Slugs must be globally unique within the publish root — the registry enforces this and reserves the first-party (`@_linked`) names.
  - New exports `LINKED_DATA_ROOT`, `getPackageUri()`, `setPackagePublishConfig()`, `packageNameToSlug()` (replaces the removed `LINCD_DATA_ROOT`).
  - The framework ontology export is now `coreOntology` (was `lincd`).

  **Breaking:** generated shape/package/term IRIs change. Consumers that hardcoded `data.lincd.org` IRIs, imported `LINCD_DATA_ROOT`, or used the `lincd` ontology export must update. Stored data keyed on the old IRIs needs migration.

- [#97](https://github.com/linked-cm/core/pull/97) [`7c2fea9`](https://github.com/linked-cm/core/commit/7c2fea984e53115b7a85dbe4ced2ca18a2b94f4f) Thanks [@flyon](https://github.com/flyon)! - Serialize code-defined SHACL shapes into the store and keep them in sync.

  **New exports**

  - `syncShapes(): Promise<Array<() => Promise<void>>>` — materializes every code-registered
    (non-framework) `NodeShape` into the store as SHACL data. Returns built-but-unexecuted thunks so the
    caller controls execution/batching; each thunk runs `delete → recreate` for one shape (cascade-cleaning
    its old property shapes / list / path subtrees), plus orphan-delete thunks for shapes removed from code.
    ```ts
    import { syncShapes } from "@_linked/core";
    await Promise.all((await syncShapes()).map((run) => run()));
    ```
  - `rdfList(items, {base?})` — builds an ordered `rdf:List` (nested `List` node-data) for use in any
    create/update, so ordered collections (and `sh:in`) round-trip instead of becoming unordered sets:
    ```ts
    Playlist.create({ tracks: rdfList([t1, t2, t3]) });
    ```
  - `serializePathToNodeData(pathExpr, baseIri)` — translates a `PathExpr` to `sh:path` node-data
    (predicate IRI / `rdf:List` sequence / `PathNode` for inverse·alternative·cardinality).
  - `PathNode` shape (`linked:PathNode`) — operator node for complex property paths.

  **New composition flags (delete/update cascade)**

  - `@objectProperty({ …, contains: true })` marks a property as owning its value(s); `@linkedShape({
dependent: true })` marks a shape whose instances may be cascade-deleted when reached through a
    `contains` edge. Deleting or replacing a `contains` property now removes the whole owned subtree
    (e.g. an `rdf:List` spine or a `sh:path` operator tree), while shared predicate/value IRIs and
    `rdf:nil` are preserved.
  - `@linkedShape({ closed: true, ignoredProperties: [...] })` now persist as `sh:closed` /
    `sh:ignoredProperties`.

  **New SHACL/ontology terms:** `sh:equals`, `sh:disjoint`, `sh:hasValue`, `sh:order`, `sh:group`,
  `sh:closed`, `sh:ignoredProperties`; `linked_core:contains`, `linked_core:dependent`, `linked_core:PathNode`.

  **Potentially breaking:** the `List` shape was rewritten to a pure `rdf:List` cell shape — its former
  in-memory helpers (`fromItems`, `getContents`, `addItem(s)`, `isEmpty`, `items`) were removed. Use
  `rdfList()` to build lists. `List` had no RDF-backed consumers, so most users are unaffected.

  See `docs/reports/016-shacl-rdf-serialization.md` for the full design, cascade mechanics, and test coverage.

- [#91](https://github.com/linked-cm/core/pull/91) [`46b519e`](https://github.com/linked-cm/core/commit/46b519eae3abf9a243f2f04acb04e338635b2e6a) Thanks [@flyon](https://github.com/flyon)! - SPARQL generation: structured property paths on named properties, and inner pagination for nested selects.

  **Structured `sh:path` on named properties now resolve correctly.** A query that references a named property whose SHACL `sh:path` is structured (a sequence `[a, b]`, an inverse `^p`, or an alternative `a|b`) previously collapsed to a shadow IRI and matched nothing. It now emits the correct SPARQL property-path predicate. Simple single-predicate properties are unaffected (output unchanged).

  **Nested selects can now bound a related collection with `.limit()` / `.offset()` / `.orderBy()`** — when the outer query targets a single subject:

  ```ts
  // Up to 2 friends, ordered, for one person
  Person.select((p) =>
    p.friends
      .select((f) => f.name)
      .orderBy((f) => f.name)
      .limit(2)
  ).for({ id });
  ```

  This emits a real SPARQL sub-`SELECT … ORDER BY … LIMIT … OFFSET …` that bounds the collection per parent. `orderBy` accepts a proxy callback (`f => f.name`) or a property-name string and defaults to ascending.

  Notes:

  - Per-group pagination across **multiple** parents is not supported and now throws a clear error instead of silently applying a global limit. The same applies to `.limit()` on a deeper (grandchild) collection, and to `.limit()` called directly on a traversal without `.select(...)`.
  - Queries with no inner pagination are emitted exactly as before.

### Patch Changes

- [#91](https://github.com/linked-cm/core/pull/91) [`46b519e`](https://github.com/linked-cm/core/commit/46b519eae3abf9a243f2f04acb04e338635b2e6a) Thanks [@flyon](https://github.com/flyon)! - `initTree()` is now idempotent: if `global.lincd` already exists (which
  happens structurally under Vite SSR — Vite resolves `@_linked/core/utils/Package`
  from `src/`, and any `/* @vite-ignore */` dynamic import via Node's resolver
  gets it from `lib/esm/`), the function attaches to the existing registry
  instead of throwing or warning.

  Previous behavior used a `_lincdMultiWarned` one-shot flag that logged a
  warning on the second initialization. This was framed as "interim" but
  was actually the correct semantic for the Vite-SSR-vs-Node-resolver split.
  The new code expresses the same behavior as the explicit design rather
  than as a workaround.

  No API change. Existing consumers see the same `lincd` global tree they
  saw before. Apps that previously saw "Multiple versions of Linked are
  loaded — accepted during HMR/Vite interim" in their dev log will no
  longer see that line.

- [#96](https://github.com/linked-cm/core/pull/96) [`3114383`](https://github.com/linked-cm/core/commit/3114383563fc9d1c8a4ae11356792a8595f6027a) Thanks [@flyon](https://github.com/flyon)! - Lower multi-valued projected traversals into OPTIONAL (left-join) subtrees.

  Report 014 fixed projection-only **singular** object traversals (`maxCount <= 1`)
  to use nested `OPTIONAL` so a parent with a missing nested object is preserved.
  That gate is now lifted: **multi-valued** projected traversals (e.g. a
  `ShapeSet` like `knows`/`friends`/`pets`, with no `maxCount`) are lowered the
  same way.

  A query such as `Person.select(p => [p.givenName, p.knows.select(k => [k.givenName])])`
  now returns every person — those with no `knows` get `knows: []` — instead of
  inner-joining the parent away. The result grouper already collects multiple
  child bindings into an array, so no mapping changes were needed.

  Filtered (`.where(...)`) and otherwise-required traversals keep their existing
  semantics, and paginated nested selects (inner `LIMIT`/`OFFSET`) are still
  emitted as sub-SELECTs.

## 2.7.0

### Minor Changes

- [#93](https://github.com/linked-cm/core/pull/93) [`89b3f55`](https://github.com/linked-cm/core/commit/89b3f5503329d88d0e6d9fe0a2a1418e06a58252) Thanks [@flyon](https://github.com/flyon)! - Development-mode source resolution and an instance-count diagnostic.

  - **Conditional `development` exports.** `package.json` now declares a `development` export condition resolving to `./src/*.ts` (and `./src/index.ts` for the root). Vite's browser-side resolver picks the TypeScript source in dev mode, enabling HMR-on-source for `@_linked/core` from a consuming app. Production resolution (`import` → `lib/esm`, `require` → `lib/cjs`, `types`) is unchanged.
  - **`LinkedStorage.getLoadedInstanceCount(): number`** — new public static method reporting how many `@_linked/core` instances are registered on the global tree (a diagnostic for the Vite-SSR-vs-Node-resolver dual-load split).

- [#93](https://github.com/linked-cm/core/pull/93) [`89b3f55`](https://github.com/linked-cm/core/commit/89b3f5503329d88d0e6d9fe0a2a1418e06a58252) Thanks [@flyon](https://github.com/flyon)! - Shape, package, and framework-vocabulary IRIs now use the canonical `linked.cm` namespace, with a configurable per-package publish root.

  **New scheme (arch-aligned):**

  - Shape IRIs: `https://linked.cm/shape/{packageSlug}/{ShapeName}` (PascalCase shape name; previously `https://data.lincd.org/module/{sanitized}/shape/{lowercased}`).
  - Package IRIs: `https://linked.cm/pkg/{packageSlug}` (previously `…/module/{name}`).
  - Framework vocabulary: `https://linked.cm/ont/linked-core/` (prefix `linked_core`; previously `https://purl.org/on/lincd/`, prefix `lincd`). The `Module` term is renamed to `Package`.

  **New / changed public API:**

  - `linkedPackage(name, { baseUri? })` — packages declare where they publish. `baseUri` defaults to `https://linked.cm/` (first-party); a host app can inject a workspace-scoped root (`{workspaceSlug}.example.org`) for private packages. The IRI slug is the package **basename** with the npm scope dropped (`@_linked/core` → `core`, `@linked.cm/blog` → `blog`); there is no separate slug param. Slugs must be globally unique within the publish root — the registry enforces this and reserves the first-party (`@_linked`) names.
  - New exports `LINKED_DATA_ROOT`, `getPackageUri()`, `setPackagePublishConfig()`, `packageNameToSlug()` (replaces the removed `LINCD_DATA_ROOT`).
  - The framework ontology export is now `coreOntology` (was `lincd`).

  **Breaking:** generated shape/package/term IRIs change. Consumers that hardcoded `data.lincd.org` IRIs, imported `LINCD_DATA_ROOT`, or used the `lincd` ontology export must update. Stored data keyed on the old IRIs needs migration.

- [#93](https://github.com/linked-cm/core/pull/93) [`89b3f55`](https://github.com/linked-cm/core/commit/89b3f5503329d88d0e6d9fe0a2a1418e06a58252) Thanks [@flyon](https://github.com/flyon)! - SPARQL generation: structured property paths on named properties, and inner pagination for nested selects.

  **Structured `sh:path` on named properties now resolve correctly.** A query that references a named property whose SHACL `sh:path` is structured (a sequence `[a, b]`, an inverse `^p`, or an alternative `a|b`) previously collapsed to a shadow IRI and matched nothing. It now emits the correct SPARQL property-path predicate. Simple single-predicate properties are unaffected (output unchanged).

  **Nested selects can now bound a related collection with `.limit()` / `.offset()` / `.orderBy()`** — when the outer query targets a single subject:

  ```ts
  // Up to 2 friends, ordered, for one person
  Person.select((p) =>
    p.friends
      .select((f) => f.name)
      .orderBy((f) => f.name)
      .limit(2)
  ).for({ id });
  ```

  This emits a real SPARQL sub-`SELECT … ORDER BY … LIMIT … OFFSET …` that bounds the collection per parent. `orderBy` accepts a proxy callback (`f => f.name`) or a property-name string and defaults to ascending.

  Notes:

  - Per-group pagination across **multiple** parents is not supported and now throws a clear error instead of silently applying a global limit. The same applies to `.limit()` on a deeper (grandchild) collection, and to `.limit()` called directly on a traversal without `.select(...)`.
  - Queries with no inner pagination are emitted exactly as before.

### Patch Changes

- [#93](https://github.com/linked-cm/core/pull/93) [`89b3f55`](https://github.com/linked-cm/core/commit/89b3f5503329d88d0e6d9fe0a2a1418e06a58252) Thanks [@flyon](https://github.com/flyon)! - `initTree()` is now idempotent: if `global.lincd` already exists (which
  happens structurally under Vite SSR — Vite resolves `@_linked/core/utils/Package`
  from `src/`, and any `/* @vite-ignore */` dynamic import via Node's resolver
  gets it from `lib/esm/`), the function attaches to the existing registry
  instead of throwing or warning.

  Previous behavior used a `_lincdMultiWarned` one-shot flag that logged a
  warning on the second initialization. This was framed as "interim" but
  was actually the correct semantic for the Vite-SSR-vs-Node-resolver split.
  The new code expresses the same behavior as the explicit design rather
  than as a workaround.

  No API change. Existing consumers see the same `lincd` global tree they
  saw before. Apps that previously saw "Multiple versions of Linked are
  loaded — accepted during HMR/Vite interim" in their dev log will no
  longer see that line.

## 2.6.0

### Minor Changes

- [#80](https://github.com/linked-cm/core/pull/80) [`439d1a3`](https://github.com/linked-cm/core/commit/439d1a3ac0a5754a191876ca6dfe50905829a5fd) Thanks [@flyon](https://github.com/flyon)! - Storage refactor (`parseDatasetsConfig` + `loadStores`) and dataset-terminology renames.

  **New: `parseDatasetsConfig`.** Reads `linked.<side>.datasets.json` in the new shape `{ datasets: { <alias>: { store: "<npm-path>", config: {...} } } }`, resolves `${VAR}` placeholders against the runtime environment, and returns a typed config object. Replaces the old shape that pre-baked store classes.

  **New: `loadStores` (BE async dispatcher).** Given the parsed config, dynamically imports each alias's `store` package by its npm path and instantiates with the alias's `config`. Lives in its own file (`utils/loadStores.ts`) so frontend bundles can import `parseDatasetsConfig` without webpack flagging the dynamic import as a critical dependency. Frontend code hardcodes the per-alias store mapping; only backend uses `loadStores`.

  **Breaking: `buildStoresFromConfig` removed.** Replaced by the `parseDatasetsConfig` + `loadStores` pair. Migration: split your call into the parse + load steps; the parsed config can be re-used by frontend code (which then imports stores statically).

  **Breaking: dataset-terminology renames.** Continuing the IQuadStore → IDataset rename from 2.5.0 to public API surfaces:

  ```ts
  // before
  LinkedStorage.setDefaultStore(store);
  LinkedStorage.setStoreForShapes(store, [Shape1, Shape2]);
  import { SparqlStore } from "@_linked/core/datasets/SparqlStore";

  // after
  LinkedStorage.setDefaultDataset(dataset);
  LinkedStorage.setDatasetForShapes(dataset, [Shape1, Shape2]);
  import { SparqlDataset } from "@_linked/core/datasets/SparqlDataset";
  ```

  The class is the same; the public name now reflects the "every store is a dataset" model.

  **Fix: mutation-side URI resolution.** Companion to PR #77 — apply the same URI fidelity fix on the SPARQL mutation path (was previously only on the read path).

  **Fix: projected optional traversals.** SPARQL execution preserves projection through optional triple patterns.

  **Fix: SHACL malformed inherited property shapes guarded.** No longer throws on malformed inheritance chains; emits a warning instead.

  **Internal: harden `selectQuery` + asset helpers.** Better error messages on invalid input. Test helper `findComposeFile` updated to find docker-compose test files in additional paths.

### Patch Changes

- [#82](https://github.com/linked-cm/core/pull/82) [`e340be8`](https://github.com/linked-cm/core/commit/e340be8c104ba709df5d14d0f3b3ed4c7f7decbd) Thanks [@flyon](https://github.com/flyon)! - CI: remove `publishConfig.provenance: true`. npm registry rejects publishes with provenance when trusted-publishing isn't configured for the package. Aligns with the other `@_linked/*` packages, which publish without provenance.

- [#87](https://github.com/linked-cm/core/pull/87) [`c7089bf`](https://github.com/linked-cm/core/commit/c7089bf06c4d1f027acef311631bbcb5deb1aa5e) Thanks [@flyon](https://github.com/flyon)! - CI: switch to OIDC trusted publishing.

  Publishes from this repo's `publish.yml` workflow now authenticate via GitHub Actions OIDC, signed against the trusted-publisher entry on npm for `@_linked/core`. No `NPM_AUTH_TOKEN` is used. Each published tarball carries provenance attestation.

  The npm-side package settings should pair this with `mfa=publish` + Trusted Publisher entry: `linked-cm/core` repo + `publish.yml` workflow. Token-based publishes (including from leaked GH secrets) are then blocked entirely; only this specific workflow can publish.

## 2.5.0

### Minor Changes

- [#70](https://github.com/linked-cm/core/pull/70) [`43a38fb`](https://github.com/linked-cm/core/commit/43a38fb9aaf41dd3f73dd05ea540d02ba300f9fb) Thanks [@flyon](https://github.com/flyon)! - Rename `IQuadStore` → `IDataset`

  The universal dataset interface is now exported as `IDataset`. This better reflects its role: every dataset in the Linked framework accepts Linked Queries as input, and the implementing class decides how to handle them (compile to SPARQL, forward to a Host Agent API, translate to SQL, etc.).

  **Migration:** replace all imports of `IQuadStore` with `IDataset`:

  ```ts
  // before
  import type { IQuadStore } from "@_linked/core/interfaces/IQuadStore";
  // after
  import type { IDataset } from "@_linked/core/interfaces/IDataset";
  ```

  Classes that previously `implements IQuadStore` should now `implements IDataset`. The interface contract is unchanged — `init`, `selectQuery`, `updateQuery`, `createQuery`, `deleteQuery`.

### Patch Changes

- [#70](https://github.com/linked-cm/core/pull/70) [`e39f5fc`](https://github.com/linked-cm/core/commit/e39f5fc177648bef4100242abf4b15c3380b89cc) Thanks [@flyon](https://github.com/flyon)! - `linkedShape`: store un-sanitized `packageName` on each shape constructor during registration. Consumers like `LincdServerProxy.parseShape` can now route backend calls using the real module specifier (e.g. `@_linked/server`) rather than extracting from the URI — the URI form is lossy (`URI.sanitize` strips `@` and `/` to `-`), so round-tripping the sanitized form as a module specifier fails module resolution.

## 2.4.1

### Patch Changes

- [#60](https://github.com/Semantu/linked/pull/60) [`ec239d3`](https://github.com/Semantu/linked/commit/ec239d301d38580b3e58eee1227090dd5f831c2a) Thanks [@flyon](https://github.com/flyon)! - Fix QueryBuilder.toJSON() to serialize where, orderBy, minus, and preload clauses that were previously silently dropped during JSON round-trips

- [#64](https://github.com/Semantu/linked/pull/64) [`a8d9ad9`](https://github.com/Semantu/linked/commit/a8d9ad955579418388649b524b4bb30ce2654d67) Thanks [@flyon](https://github.com/flyon)! - Refine SPARQL select lowering so top-level null-rejecting filters emit required triples instead of redundant `OPTIONAL` bindings. Queries like `Person.select().where((p) => p.name.equals('Semmy'))` now lower to a required `?a0 <name> ?a0_name` triple, while cases that still need nullable behavior such as `p.name.equals('Jinx').or(p.hobby.equals('Jogging'))` remain optional.

  This change does not add new DSL APIs, but it does change the generated SPARQL shape for some outer `where()` clauses to better match hand-written intent. Inline traversal `.where(...)`, `EXISTS` filters, and aggregate `HAVING` paths keep their previous behavior.

  See `documentation/sparql-algebra.md` for the updated lowering rules and examples.

## 2.4.0

### Minor Changes

- [#53](https://github.com/Semantu/linked/pull/53) [`44da872`](https://github.com/Semantu/linked/commit/44da87295524226f430fdfb6cdf98e686d591913) Thanks [@flyon](https://github.com/flyon)! - ### New: `.none()` collection quantifier

  Added `.none()` on `QueryShapeSet` for filtering where no elements match a condition:

  ```typescript
  // "People who have NO friends that play chess"
  Person.select((p) => p.name).where((p) =>
    p.friends.none((f) => f.hobby.equals("Chess"))
  );
  ```

  Generates `FILTER(NOT EXISTS { ... })` in SPARQL. Equivalent to `.some(fn).not()`.

  ### Changed: `.equals()` now returns `ExpressionNode` (was `Evaluation`)

  `.equals()` on query proxies now returns `ExpressionNode` instead of `Evaluation`, enabling `.not()` chaining:

  ```typescript
  // Now works — .equals() chains with .not()
  .where(p => p.name.equals('Alice').not())
  .where(p => Expr.not(p.name.equals('Alice')))
  ```

  ### Changed: `.some()` / `.every()` now return `ExistsCondition` (was `SetEvaluation`)

  `.some()` and `.every()` on collections now return `ExistsCondition` which supports `.not()`:

  ```typescript
  .where(p => p.friends.some(f => f.name.equals('Alice')).not()) // same as .none()
  ```

  ### Breaking: `Evaluation` class removed

  The `Evaluation` class and related types (`SetEvaluation`, `WhereMethods`, `WhereEvaluationPath`) have been removed. Code that imported or depended on these types must migrate to `ExpressionNode` / `ExistsCondition`. The `WhereClause` type now accepts `ExpressionNode | ExistsCondition | callback`.

  ### New exports

  - `ExistsCondition` — from `@_linked/core/expressions/ExpressionNode`
  - `isExistsCondition()` — type guard for ExistsCondition

## 2.3.0

### Minor Changes

- [#47](https://github.com/Semantu/linked/pull/47) [`4917894`](https://github.com/Semantu/linked/commit/49178946a0a5fc95c71c69a430da6602e561c5f2) Thanks [@flyon](https://github.com/flyon)! - Fix maxCount-aware result mapping for single-value and multi-value properties

  **Single-value properties** (`maxCount: 1`, e.g. `bestFriend`) now return a single `ResultRow` (or `null` when absent) instead of `ResultRow[]` when accessed via traversal queries like `Person.select(p => p.bestFriend.name)`.

  **Multi-value object properties** (e.g. `friends`, without `maxCount`) now correctly return `ResultRow[]` arrays when selected via flat projections like `Person.select(p => p.friends)`. Previously, only the first entity reference was returned.

  **Multi-value literal properties** (e.g. `nickNames: string[]`) now correctly return typed arrays (e.g. `string[]`). Previously, values were silently dropped and an empty array was returned.

  **Behavioral changes:**

  - If your code accesses single-value traversal results as arrays (e.g. `result.bestFriend[0]`), update to access the value directly (`result.bestFriend`).
  - If your code expects multi-value flat select results as single objects (e.g. `result.friends.id`), update to handle arrays (`result.friends[0].id`).

  The `maxCount` metadata from `PropertyShape` is now propagated through the full IR pipeline (`IRTraversePattern.maxCount`, `IRPropertyExpression.maxCount`) and used during SPARQL result mapping.

## 2.2.3

### Patch Changes

- [#42](https://github.com/Semantu/linked/pull/42) [`1b4d114`](https://github.com/Semantu/linked/commit/1b4d114f22aec4e984b744733dbab603df8b282d) Thanks [@flyon](https://github.com/flyon)! - Add `PendingQueryContext` for lazy query context resolution. `getQueryContext()` now returns a live reference with a lazy `.id` getter instead of `null` when the context hasn't been set yet. `QueryBuilder.for()` accepts `PendingQueryContext` and `null`. New `hasPendingContext()` method. `setQueryContext(name, null)` now properly clears the entry. Test Fuseki port changed to 3939; `globalSetup`/`globalTeardown` added for reliable Fuseki auto-start.

## 2.2.2

### Patch Changes

- [#40](https://github.com/Semantu/linked/pull/40) [`4688fdd`](https://github.com/Semantu/linked/commit/4688fdd3edb949ddca50886d51549aa543a99033) Thanks [@flyon](https://github.com/flyon)! - ### Bug fixes

  - **`MutationQuery.convertNodeDescription()`** no longer mutates the caller's input object. Previously, `delete obj.id` / `delete obj.__id` operated directly on the passed-in object, causing shared references to lose their `id` across sequential creates.
  - **`SparqlStore.createQuery()`** now respects a pre-set `data.id` from `__id` instead of always generating a new URI via `generateEntityUri()`. Entities created with custom identity (e.g. webID) are now stored under the correct URI.

  ### Test infrastructure

  - Jest config simplified: `roots` + single `testMatch` pattern prevents duplicate test runs.
  - Fuseki integration tests now call `ensureFuseki()` to auto-start Docker when Fuseki isn't running.
  - Parallel test safety: `afterAll` clears data instead of deleting the shared dataset.
  - Added regression tests for both fixes (unit + Fuseki integration).

## 2.2.1

### Patch Changes

- [#37](https://github.com/Semantu/linked/pull/37) [`0a3adc1`](https://github.com/Semantu/linked/commit/0a3adc1b9c47d9101da6d5c8b09e44531e2e396f) Thanks [@flyon](https://github.com/flyon)! - Fix SPARQL generation for `.where()` filters with OR conditions and `.every()`/`.some()` quantifiers.
  Tightened assertions across multiple integration tests.

## 2.2.0

### Patch Changes

- [#34](https://github.com/Semantu/linked/pull/34) [`e2ae4a2`](https://github.com/Semantu/linked/commit/e2ae4a28e5be28716e1634ca81d9c379a291cbc6) Thanks [@flyon](https://github.com/flyon)! - ### SHACL property path support

  Property decorators now accept full SPARQL property path syntax:

  ```ts
  @literalProperty({path: 'foaf:knows/foaf:name'})        // sequence
  @literalProperty({path: '<http://ex.org/a>|<http://ex.org/b>'})  // alternative
  @literalProperty({path: '^foaf:knows'})                  // inverse
  @literalProperty({path: 'foaf:knows*'})                  // zeroOrMore
  ```

  New exports from `src/paths/`:

  - `PathExpr`, `PathRef` — AST types for property paths
  - `parsePropertyPath(input): PathExpr` — parser for SPARQL property path strings
  - `normalizePropertyPath(input): PathExpr` — normalizes any input form to canonical AST
  - `pathExprToSparql(expr): string` — renders PathExpr to SPARQL syntax
  - `serializePathToSHACL(expr): SHACLPathResult` — serializes to SHACL RDF triples

  `PropertyShape.path` is now typed as `PathExpr` (was opaque). Complex paths flow through the full IR pipeline and emit correct SPARQL property path syntax in generated queries.

  ### Strict prefix resolution in query API

  `QueryBuilder.for()` and `.forAll()` now throw on unregistered prefixes instead of silently passing through. New export:

  - `resolveUriOrThrow(str): string` — strict prefix resolution (throws on unknown prefix)

  ### SHACL constraint field fixes

  - `hasValue` and `in` config fields now correctly handle literal values (`string`, `number`, `boolean`) — previously all values were wrapped as IRI nodes
  - `lessThan` and `lessThanOrEquals` config fields are now wired into `createPropertyShape` and exposed via `getResult()`
  - New `PropertyShapeResult` interface provides typed access to `getResult()` output

## 2.1.0

### Minor Changes

- [#31](https://github.com/Semantu/linked/pull/31) [`eb88865`](https://github.com/Semantu/linked/commit/eb8886564f2c9663805c4308a834ca615f9a1dab) Thanks [@flyon](https://github.com/flyon)! - Properties in `select()` and `update()` now support expressions — you can compute values dynamically instead of just reading or writing raw fields.

  ### What's new

  - **Computed fields in queries** — chain expression methods on properties to derive new values: string manipulation (`.strlen()`, `.ucase()`, `.concat()`), arithmetic (`.plus()`, `.times()`, `.abs()`), date extraction (`.year()`, `.month()`, `.hours()`), and comparisons (`.gt()`, `.eq()`, `.contains()`).

    ```typescript
    await Person.select((p) => ({
      name: p.name,
      nameLen: p.name.strlen(),
      ageInMonths: p.age.times(12),
    }));
    ```

  - **Expression-based WHERE filters** — filter using computed conditions, not just equality checks. Works on queries, updates, and deletes.

    ```typescript
    await Person.select((p) => p.name).where((p) => p.name.strlen().gt(5));
    await Person.update({ verified: true }).where((p) => p.age.gte(18));
    ```

  - **Computed updates** — when updating data, calculate new values based on existing ones instead of providing static values. Pass a callback to `update()` to reference current field values.

    ```typescript
    await Person.update((p) => ({ age: p.age.plus(1) })).for(entity);
    await Person.update((p) => ({
      label: p.firstName.concat(" ").concat(p.lastName),
    })).for(entity);
    ```

  - **`Expr` module** — for expressions that don't start from a property, like the current timestamp, conditional logic, or coalescing nulls.

    ```typescript
    await Person.update({ lastSeen: Expr.now() }).for(entity);
    await Person.select((p) => ({
      displayName: Expr.firstDefined(p.nickname, p.name),
    }));
    ```

  Update expression callbacks are fully typed — `.plus()` only appears on number properties, `.strlen()` only on strings, etc.

  ### New exports

  `ExpressionNode`, `Expr`, `ExpressionInput`, `PropertyRefMap`, `ExpressionUpdateProxy<S>`, `ExpressionUpdateResult<S>`, and per-type method interfaces (`NumericExpressionMethods`, `StringExpressionMethods`, `DateExpressionMethods`, `BooleanExpressionMethods`, `BaseExpressionMethods`).

  See the [README](./README.md#computed-expressions) for the full method reference and more examples.

## 2.0.1

### Patch Changes

- [#27](https://github.com/Semantu/linked/pull/27) [`d3c1e91`](https://github.com/Semantu/linked/commit/d3c1e918b2a63240ddbf3cb550ec43fa1e019c35) Thanks [@flyon](https://github.com/flyon)! - Add MINUS support on QueryBuilder with multiple call styles:

  - `.minus(Shape)` — exclude by shape type
  - `.minus(p => p.prop.equals(val))` — exclude by condition
  - `.minus(p => p.prop)` — exclude by property existence
  - `.minus(p => [p.prop1, p.nested.prop2])` — exclude by multi-property existence with nested path support

  Add bulk delete operations:

  - `Shape.deleteAll()` / `DeleteBuilder.from(Shape).all()` — delete all instances with schema-aware blank node cleanup
  - `Shape.deleteWhere(fn)` / `DeleteBuilder.from(Shape).where(fn)` — conditional delete

  Add conditional update operations:

  - `.update(data).where(fn)` — update matching instances
  - `.update(data).forAll()` — update all instances

  API cleanup:

  - Deprecate `sortBy()` in favor of `orderBy()`
  - Remove `DeleteBuilder.for()` — use `DeleteBuilder.from(shape, ids)` instead
  - Require `data` parameter in `Shape.update(data)`

## 2.0.0

### Major Changes

- [#23](https://github.com/Semantu/linked/pull/23) [`d2d1eca`](https://github.com/Semantu/linked/commit/d2d1eca3517af11f39348dc83ba5e60703ef86d2) Thanks [@flyon](https://github.com/flyon)! - ## Breaking Changes

  ### `Shape.select()` and `Shape.update()` no longer accept an ID as the first argument

  Use `.for(id)` to target a specific entity instead.

  **Select:**

  ```typescript
  // Before
  const result = await Person.select({ id: "..." }, (p) => p.name);

  // After
  const result = await Person.select((p) => p.name).for({ id: "..." });
  ```

  `.for(id)` unwraps the result type from array to single object, matching the old single-subject overload behavior.

  **Update:**

  ```typescript
  // Before
  const result = await Person.update({ id: "..." }, { name: "Alice" });

  // After
  const result = await Person.update({ name: "Alice" }).for({ id: "..." });
  ```

  `Shape.selectAll(id)` also no longer accepts an id — use `Person.selectAll().for(id)`.

  ### `ShapeType` renamed to `ShapeConstructor`

  The type alias for concrete Shape subclass constructors has been renamed. Update any imports or references:

  ```typescript
  // Before
  import type { ShapeType } from "@_linked/core/shapes/Shape";

  // After
  import type { ShapeConstructor } from "@_linked/core/shapes/Shape";
  ```

  ### `QueryString`, `QueryNumber`, `QueryBoolean`, `QueryDate` classes removed

  These have been consolidated into a single generic `QueryPrimitive<T>` class. If you were using `instanceof` checks against these classes, use `instanceof QueryPrimitive` instead and check the value's type.

  ### Internal IR types removed

  The following types and functions have been removed from `SelectQuery`. These were internal pipeline types — if you were using them for custom store integrations, the replacement is `FieldSetEntry[]` (available from `FieldSet`):

  - Types: `SelectPath`, `QueryPath`, `CustomQueryObject`, `SubQueryPaths`, `ComponentQueryPath`
  - Functions: `fieldSetToSelectPath()`, `entryToQueryPath()`
  - Methods: `QueryBuilder.getQueryPaths()`, `BoundComponent.getComponentQueryPaths()`
  - `RawSelectInput.select` field renamed to `RawSelectInput.entries` (type changed from `SelectPath` to `FieldSetEntry[]`)

  ### `getPackageShape()` return type is now nullable

  Returns `ShapeConstructor | undefined` instead of `typeof Shape`. Code that didn't null-check the return value will now get TypeScript errors.

  ## New Features

  ### `.for(id)` and `.forAll(ids)` chaining

  Consistent API for targeting entities across select and update operations:

  ```typescript
  // Single entity (result is unwrapped, not an array)
  await Person.select((p) => p.name).for({ id: "..." });
  await Person.select((p) => p.name).for("https://...");

  // Multiple specific entities
  await QueryBuilder.from(Person)
    .select((p) => p.name)
    .forAll([{ id: "..." }, { id: "..." }]);

  // All instances (default — no .for() needed)
  await Person.select((p) => p.name);
  ```

  ### Dynamic Query Building with `QueryBuilder` and `FieldSet`

  Build queries programmatically at runtime — for CMS dashboards, API endpoints, configurable reports. See the [Dynamic Query Building](./README.md#dynamic-query-building) section in the README for full documentation and examples.

  Key capabilities:

  - `QueryBuilder.from(Person)` or `QueryBuilder.from('https://schema.org/Person')` — fluent, chainable, immutable query construction
  - `FieldSet.for(Person, ['name', 'knows'])` — composable field selections with `.add()`, `.remove()`, `.pick()`, `FieldSet.merge()`
  - `FieldSet.all(Person, {depth: 2})` — select all decorated properties with optional depth
  - JSON serialization: `query.toJSON()` / `QueryBuilder.fromJSON(json)` and `fieldSet.toJSON()` / `FieldSet.fromJSON(json)`
  - All builders are `PromiseLike` — `await` them directly or call `.build()` to inspect the IR

  ### Mutation Builders

  `CreateBuilder`, `UpdateBuilder`, and `DeleteBuilder` provide the programmatic equivalent of `Person.create()`, `Person.update()`, and `Person.delete()`, accepting Shape classes or shape IRI strings. See the [Mutation Builders](./README.md#mutation-builders) section in the README.

  ### `PropertyPath` exported

  The `PropertyPath` value object is now a public export — a type-safe representation of a sequence of property traversals through a shape graph.

  ```typescript
  import { PropertyPath, walkPropertyPath } from "@_linked/core";
  ```

  ### `ShapeConstructor<S>` type

  New concrete constructor type for Shape subclasses. Eliminates ~30 `as any` casts across the codebase and provides better type safety at runtime boundaries (builder `.from()` methods, Shape static methods).

## 1.3.0

### Minor Changes

- [#20](https://github.com/Semantu/linked/pull/20) [`33e9fb0`](https://github.com/Semantu/linked/commit/33e9fb0205343eca8c84723cbabc3f3342e40be5) Thanks [@flyon](https://github.com/flyon)! - **Breaking:** `QueryParser` has been removed. If you imported `QueryParser` directly, replace with `getQueryDispatch()` from `@_linked/core/queries/queryDispatch`. The Shape DSL (`Shape.select()`, `.create()`, `.update()`, `.delete()`) and `SelectQuery.exec()` are unchanged.

  **New:** `getQueryDispatch()` and `setQueryDispatch()` are now exported, allowing custom query dispatch implementations (e.g. for testing or alternative storage backends) without subclassing `LinkedStorage`.

## 1.2.1

### Patch Changes

- [#17](https://github.com/Semantu/linked/pull/17) [`0654780`](https://github.com/Semantu/linked/commit/06547807a7bae56e992eba73263f83e092b7788b) Thanks [@flyon](https://github.com/flyon)! - Preserve nested array sub-select branches in canonical IR so `build()` emits complete traversals, projection fields, and `resultMap` entries for nested selections.

  This fixes cases where nested branches present in `toRawInput().select` were dropped during desugar/lowering (for example nested `friends.select([name, hobby])` branches under another sub-select).

  Also adds regression coverage for desugar preservation, IR lowering completeness, and updated SPARQL golden output for nested query fixtures.

## 1.2.0

### Minor Changes

- [#9](https://github.com/Semantu/linked/pull/9) [`381067b`](https://github.com/Semantu/linked/commit/381067b0fbc25f4a0446c5f8cc0eec57ddded466) Thanks [@flyon](https://github.com/flyon)! - Replaced internal query representation with a canonical backend-agnostic IR AST. `SelectQuery`, `CreateQuery`, `UpdateQuery`, and `DeleteQuery` are now typed IR objects with `kind` discriminators, compact shape/property ID references, and expression trees — replacing the previous ad-hoc nested arrays. The public Shape DSL is unchanged; what changed is what `IQuadStore` implementations receive. Store result types (`ResultRow`, `SelectResult`, `CreateResult`, `UpdateResult`) are now exported. All factories expose `build()` as the primary method. See `documentation/intermediate-representation.md` for the full IR reference and migration guidance.

- [#14](https://github.com/Semantu/linked/pull/14) [`b65e156`](https://github.com/Semantu/linked/commit/b65e15688ac173478e58e1dbb9f26dbaf5fc5a37) Thanks [@flyon](https://github.com/flyon)! - Add SPARQL conversion layer — compiles Linked IR queries into executable SPARQL and maps results back to typed DSL objects.

  **New exports from `@_linked/core/sparql`:**

  - **`SparqlStore`** — abstract base class for SPARQL-backed stores. Extend it and implement two methods to connect any SPARQL 1.1 endpoint:

    ```ts
    import { SparqlStore } from "@_linked/core/sparql";

    class MyStore extends SparqlStore {
      protected async executeSparqlSelect(
        sparql: string
      ): Promise<SparqlJsonResults> {
        /* ... */
      }
      protected async executeSparqlUpdate(sparql: string): Promise<void> {
        /* ... */
      }
    }
    ```

  - **IR → SPARQL string** convenience functions (full pipeline in one call):

    - `selectToSparql(query, options?)` — SelectQuery → SPARQL string
    - `createToSparql(query, options?)` — CreateQuery → SPARQL string
    - `updateToSparql(query, options?)` — UpdateQuery → SPARQL string
    - `deleteToSparql(query, options?)` — DeleteQuery → SPARQL string

  - **IR → SPARQL algebra** (for stores that want to inspect/optimize the algebra before serialization):

    - `selectToAlgebra(query, options?)` — returns `SparqlSelectPlan`
    - `createToAlgebra(query, options?)` — returns `SparqlInsertDataPlan`
    - `updateToAlgebra(query, options?)` — returns `SparqlDeleteInsertPlan`
    - `deleteToAlgebra(query, options?)` — returns `SparqlDeleteInsertPlan`

  - **Algebra → SPARQL string** serialization:

    - `selectPlanToSparql(plan, options?)`, `insertDataPlanToSparql(plan, options?)`, `deleteInsertPlanToSparql(plan, options?)`, `deleteWherePlanToSparql(plan, options?)`
    - `serializeAlgebraNode(node)`, `serializeExpression(expr)`, `serializeTerm(term)`

  - **Result mapping** (SPARQL JSON results → typed DSL objects):

    - `mapSparqlSelectResult(json, query)` — handles flat/nested/aggregated results with XSD type coercion
    - `mapSparqlCreateResult(uri, query)` — echoes created fields with generated URI
    - `mapSparqlUpdateResult(query)` — echoes updated fields

  - **All algebra types** re-exported: `SparqlTerm`, `SparqlTriple`, `SparqlAlgebraNode`, `SparqlExpression`, `SparqlSelectPlan`, `SparqlInsertDataPlan`, `SparqlDeleteInsertPlan`, `SparqlDeleteWherePlan`, `SparqlPlan`, `SparqlOptions`, etc.

  **Bug fixes included:**

  - Fixed `isNodeReference()` in MutationQuery.ts — nested creates with predefined IDs (e.g., `{id: '...', name: 'Bestie'}`) now correctly insert entity data instead of only creating the link.

  See [SPARQL Algebra Layer docs](./documentation/sparql-algebra.md) for the full type reference, conversion rules, and store implementation guide.

## 1.1.0

### Minor Changes

- [#4](https://github.com/Semantu/linked/pull/4) [`c35e686`](https://github.com/Semantu/linked/commit/c35e6861600d7aa8683b4b288fc4d1dc74c4aff2) Thanks [@flyon](https://github.com/flyon)! - - Added `Shape.selectAll()` plus nested `selectAll()` support on sub-queries.
  - Added inherited property deduplication via `NodeShape.getUniquePropertyShapes()` so subclass overrides win by label and are selected once.
  - Improved `selectAll()` type inference (including nested queries) and excluded base `Shape` keys from inferred results.
  - Added registration-time override guards: `minCount` cannot be lowered, `maxCount` cannot be increased, and `nodeKind` cannot be widened.
  - Fixed `createPropertyShape` to preserve explicit `minCount: 0` / `maxCount: 0`.
  - Expanded tests and README documentation for `selectAll`, CRUD return types, and multi-value update semantics.

## 1.0.0

### Major Changes

This is a rebranding + extraction release. It moves the core query/shape system into `@_linked/core` and removes RDF models and React-specific code.

Key changes:

- **New package name:** import from `@_linked/core` instead of `lincd`.
- **Node references everywhere:** use `NodeReferenceValue = {id: string}` everywhere. `NamedNode` does not exist in this package.
  - **Before (LINCD.js):**
    ```typescript
    import { NamedNode } from "lincd/models";
    const name = NamedNode.getOrCreate("https://schema.org/name");
    ```
  - **After (`@_linked/core`):**
    ```typescript
    import { createNameSpace } from "@_linked/core/utils/NameSpace";
    const schema = createNameSpace("https://schema.org/");
    const name = schema("name"); // {id: 'https://schema.org/name'}
    ```
- **Decorator paths:** property decorators now require `NodeReferenceValue` paths (no strings, no `NamedNode`).
  - **Before:**
    ```typescript
    @literalProperty({path: foaf.name})
    ```
  - **After:**
    ```typescript
    const name = schema('name');
    @literalProperty({path: name})
    ```
- **Target class and node kinds:** `targetClass`, `datatype`, `nodeKind`, etc. now take `NodeReferenceValue`.
  - **Before:**
    ```typescript
    static targetClass = foaf.Person; // NamedNode
    ```
  - **After:**
    ```typescript
    static targetClass = schema('Person'); // {id: string}
    ```
- **Query context:** context values are `NodeReferenceValue` (or QResults) instead of RDF nodes.
  - **Before:**
    ```typescript
    setQueryContext("user", NamedNode.getOrCreate(userId), Person);
    ```
  - **After:**
    ```typescript
    setQueryContext("user", { id: userId }, Person);
    ```
- **No RDF models in core:** `NamedNode`, `Literal`, `BlankNode`, `Quad`, `Graph`, and all RDF collections are not available in `@_linked/core`. Use a store package (e.g. `@_linked/rdf-mem-store`) if you need RDF models or quad-level access.
- **Shape instances:** shape classes no longer carry RDF nodes or instance graph APIs. Decorated accessors register SHACL metadata but do not implement runtime get/set behavior.
- **Query tracing:** query tracing is proxy-based (no `TestNode`/`TraceShape`).
- **SHACL metadata:** node/property shapes are plain JS objects (`QResult`), not RDF triples.
- **Package registration:** `linkedPackage` now stores package metadata as plain JS (`PackageMetadata`) and keeps legacy URI ids for compatibility.
- **Storage routing:** `LinkedStorage` routes queries to an `IQuadStore` implementation (e.g. `@_linked/rdf-mem-store`).
- **Imports updated:** ontology namespaces now return `NodeReferenceValue` objects, and decorators require `NodeReferenceValue` paths.

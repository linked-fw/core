---
summary: What the wire contract showed about core's DSL-JSON encoder and builders - envelopes core cannot read back, refusals and types that disagree, documentation that differs from the wire. Nothing was changed; the contract records today's behaviour.
packages: [core]
---

# DSL-JSON encoder findings

Found while writing `translations/contract/` (reports 122 and 123) and the first libraries against it. The cases named here pin today's behaviour, so a fix changes the contract: run `npm run contract:update` and raise `CONTRACT_REVISION` or the wire version.

## Fix first

By what goes wrong without a word, writes before reads.

1. **A write with a lost filter or target** (46): on an update, `.for` drops an earlier `.where` and `.where` an earlier `.for`; a second `.where` drops the first everywhere. More nodes are changed than the code says.
2. **A lost `txId`** (45): a step after `inTransaction` sends the write outside the transaction.
3. **A property of a context read from the wrong shape** (56): in a condition such as `author.name == user.name`, the server can compare another property than the code says.
4. **A lost filter or count in a read or a computed value** (6, 31, 32): wrong answers, and with 31 in an update a wrong stored number.
5. **Prefixed names in a path stored unexpanded** (23): after a sync the shape describes a property no data has, so nothing is validated.
6. **`@disallowProperty` without effect** (43) and **pattern flags lost** (25): the stored shape allows or refuses other data than the code. Both fixes change hashes, so do them together with 5 and one new `SHAPE_HASH_VERSION`.
7. **Envelopes core cannot read back** (1, 2, 47): casts in computed values, a bare boolean condition. Loud on a remote store, and never a wrong answer; 47 is the exception, it reads nobody.

## Envelopes core writes and cannot read back

1. **Casts are dropped in computed fields, sort keys and mutation values.** `p.firstPet.as(Dog).guardDogLevel.plus(1)` writes `firstPet.guardDogLevel`, which does not resolve on Pet (`expr.fields/cast`, `expr.fields/sort-cast`).
2. **A boolean property as a condition** writes `{"@path":"isRealPerson"}`, merged with other conditions under the key `@path` (`where.logic/boolean-property*`).
3. **The subject as a selected item** writes the field `""` (`select.fields/subject`).
4. **A path through a relation that has only a `class`**: `topics.label` (`select.class-relation/root-properties`).
5. **An empty selection** (`"fields":[]`) is written again without `fields`; `.for(null).for(id)` keeps `nullSubject` (`select.fields/empty-list`, `select.target/after-null`).

## Behaviour that looks unintended

6. `.size()` silently drops a filter on its path: `p.friends.where(…).size()` counts all friends (`select.inline-filter/count`; also backlog 108). `.size().as(label)` ignores the label.
7. `count` and `ask` carry no `requires` when their condition uses `min` or `max` (`count/aggregate-where`), so an older reader is not warned.
8. A relation with only a `class` is typed as that class, while its members are the root shape at run time: `a.topics.name` compiles and is refused. `topics.equals(x)` writes `topics.as(Shape).some`.
9. A sub-shape's override does not inherit `pattern`, lengths, ranges or `in`, so narrowing one thing widens the others: `PressRelease.title` loses `minLength`.
10. `undefined` clears a required property, and passes for one in a create, where `null` is refused (`validation/undefined-required*`).
11. Aggregates are accepted in update data and refused only where the query is lowered (`update.expression/aggregate`).
12. `{add}` / `{remove}` on multi-valued literals is impossible, with a message about `@objectProperty` (`update.set-change/add-literals`).
13. An unset context in `{remove}` serializes as `null`.
14. `languageIn` and `uniqueLang` are accepted by the decorators and dropped from the shape data.
15. A path of the outer node inside a quantifier or filter is written without a mark, so it reads as a path of the member (`where.quantifiers/outer-path`; backlog 108 has the inline filter).

## Errors and types

16. A property (`p.name`) is refused as an argument of `Expr.*` and in `oneOf` of a computed value, at run time only; `p.name.str()` works. The README's examples use the first form.
17. `condition.and(quantifier)` is refused with "Invalid expression input: [object Object]"; `quantifier.and(condition)` works.
18. `p.bestFriend.equals(p.bestFriend.bestFriend)` fails with a circular-structure error.
19. A cast after a multi-valued path crashes: `p.friends.firstPet.as(Dog)`.
20. `FieldSet.for` with an object nested twice crashes with `path.split is not a function`.
21. The types refuse a `nodeKind` list the documentation describes.

## Documentation

22. `documentation/dsl-json.md` and the README differ from the wire in places (`as`, `minus`, `$ctx`, `singleResult`, the old create envelope). `translations/contract/SPEC.md` describes the current one; the older document could become a pointer to it.

## Shapes: Turtle and sync

Changing what is written here also needs a new `SHAPE_HASH_VERSION`.

23. **Prefixed names in a path stay unexpanded.** `path: 'field:next*'` gives `sh:zeroOrMorePath <field:next>` in Turtle and `{"@id":"field:next"}` in the sync envelope: an IRI nobody means (`turtle.shapes/Trail`). A single-owner constraint takes over the same IRI.
24. **One negated property set blocks a package.** SHACL has no form for it, so `syncShapes` refuses to plan at all and `packageShapesTurtle` writes nothing, without naming the shape (`shape-sync.failures/negated-path-all`, `turtle.packages/negated-path`). With `force` only that task fails.
25. **Pattern flags are lost**: `/^a$/i` is stored as `sh:pattern "^a$"` without `sh:flags`, which is another constraint (`turtle.shapes/Entry`).
26. **Constraint values are not typed by the property's datatype.** An `xsd:decimal` limit of 0.5 is written as `xsd:double`, an `xsd:date` default as `xsd:dateTime`, an `xsd:time` default as a plain string; `in` and `hasValue` compare terms, so a decimal property never matches a double member. `1e21` becomes `"1e+21"^^xsd:integer`, which is no integer (`turtle.shapes/Specimen`).
27. A path chain in Turtle has cells without `rdf:type`, while the cells of `in` have it; both are valid.
28. `getSubShapes(Shape)` is empty, while `isSubShapeOf(x, Shape)` is true (`registry.inheritance/sub-root`).
29. The message of a failed read holds the stack trace of the store's error (`Error while executing query: …`).
30. Registering a second shape for a class changes the JSON of queries through a relation that names only that `class`: `topics.some` becomes `topics.as(Topic).some`. The same query then differs between two apps.

## Shapes, found by writing the other languages

43. **`@disallowProperty` has no effect on a property that states no `maxCount`.** The copy gets `maxCount: 0`, but its "maxCount was stated" mark is that of the inherited property, so `inheritOmittedConstraints` puts the inherited value back: none, 1 for a list, or the number of a further ancestor. Data for the property is accepted (`shape-hash.shapes/Sealed`). A fix is to set the mark in `disallowProperty`; it changes the hash of the shapes concerned.
44. **`sh:pattern` holds `RegExp.source`**, with `\/` for `/` and `(?:)` for the empty pattern. JavaScript reads that, but XPath regular expressions, which SPARQL and SHACL engines use, have no `\/` or `(?:` (`turtle.shapes/Patterns`).

## Found by writing the other languages

31–38, 45, 46 and 50 lose or garble part of a query without a word. The contract has no case for those; its SPEC section 19 lets a library refuse them.

31. **`.size()` as an argument loses the count.** `m.count.gt(m.scores.size())` writes `{"count":{">":{"@path":"scores"}}}`; `a.wordCount.plus(a.sections.size())` adds the relation, also as the new value in an update, where a wrong number is stored. `p.friends.size().oneOf([1, 2])` writes `{"friends":{"oneOf":[1,2]}}`.
32. **A filter before a quantifier, a condition or `preloadFor` is dropped.** `p.friends.where(…).some(…)`, `p.friends.where(…).name.equals(…)` and `p.friends.where(…).preloadFor(card)` read all friends.
33. **A field set nested under a relation** (`{bestFriend: fieldSet}`) counts `whereIndex` one too high (2 for the segment at 1), writes a computed field as the relation itself, and loses names and counts.
34. **`FieldSet.merge` and `.add` compare paths only.** Every computed field has the empty path, so `merge` keeps the first only and `.add` none beside one already there. Of two filters on one path the first survives.
35. **`orderBy` of a sub-select keeps the last label only**: `f.bestFriend.name` and a filtered path both become `{"name":"ASC"}`, which sorts by the member's own name.
36. **`limit` and `offset` are not checked**: `limit(-1)` and `offset(1.5)` are written as given. (`TriplesBuilder.limit` does check.)
37. **Names that are array indexes change the order of the fields**: `{'10': p.name, '2': p.hobby}` writes `2` first, since `Object.entries` does.
38. **A context without a value in `.forAll`** writes `"subjects":[null]`, which core's own `fromJSON` crashes on. The same in `{remove}` is finding 13.
39. **A preloaded component that uses `min` or `max` does not add `requires`** (`select.preload/field-min`). After `fromJSON` the same query does carry it, so an older store reads the first envelope wrongly.
40. **A relation as an argument of `Expr.*`** writes `{}`: `Expr.firstDefined(p.bestFriend, p.firstPet)` gives `["COALESCE",{},{}]`. In a comparison it fails (finding 18).
41. **An empty `orderBy(() => [])`** writes `"sortBy":[]`, which is gone after `fromJSON`.
42. `sources.label` through a relation that names neither a shape nor a class is written in a condition and cannot be read back, like finding 4.

## Found by the reviews of the libraries

45. **A builder step after `inTransaction(query, id)` drops the `txId`**: `inTransaction(q, 't').limit(3)` and `inTransaction(Person.update(…), 't').for(id)` are written without it.
46. **Steps replace each other silently.** A second `.where()` replaces the first; on an update or delete a target replaces a filter and the other way round (`select.builder/where-replaced`, `update.bulk/one-after-where`). The other languages add the second condition and refuse target with filter.
47. **`.for(null).forAll(ids)`** writes `subjects` and `nullSubject`; `fromJSON` keeps only `nullSubject` (`select.target/several-after-null`).
48. **Long input overflows the stack**: `oneOf` with 200,000 values, a chain of 10,000 `.and()`.
49. **Contexts are resolved at three moments**: `.for` at the call, `{remove}` when serialized, `.forAll` at the call or, without a value then, when serialized (`context/*-then-*`). A process-wide context store also leaks between requests on a server.
50. **A field with an empty name** loses it: `{'': p.name}` writes `"name"`.
51. **A property that takes nodes and literals** (`nodeKind` IRI and literal) refuses `equals('x')` ("Invalid value for .equals()"), while `oneOf(['x'])` and `having` take it (`where.one-of/nodes-and-literals`, `group-by/having-literal-or-node`). The types refuse a node in `having`, which works.
52. **The cast of an empty sub-select is lost**: `p.pets.as(Dog).select(() => [])` writes `pets` (`select.cast/subselect-empty`).
53. **The orphan sweep crashes on a store that answers `null`** ("existingRows is not iterable"); the hash read accepts it.
54. **An expression in a template string** (`` `${p.hobby}` ``) becomes the literal `[object Object]`.
55. **Nested data below ten levels is not checked, and nothing says so**: `validate` stops at `maxDepth` (10 by default) without a result (`src/shapes/validation.ts`, `walk.depth < walk.maxDepth`), so the node counts as conforming. Read from the code, not run. An `sh:Info` result or an error would do.
56. **`fromJSON` looks up the path of a context's property on the queried shape**, not on the context's (`src/queries/DslJsonExpression.ts`, the `@ctx` branch of the expression decoder). `Doc.where(d => d.author.name.equals(user.name))` writes `{"@ctx":"user","@path":"name"}`; read back it is `Doc`'s `name`, or an error if `Doc` has none. Run: built with `userName`, read back with `docName`. The wire carries no shape for the context, so a fix needs one there, or a registered context on the reader's side. The case with two shapes is `context/path-other-shape`.
57. **`.for(null)` is taken back by one call only.** `.for(context)` without a value clears `nullSubject`; `.for(id)`, `.for(context)` with a value and `.forAll` keep it, so these still read nobody (`context/subject-after-null`, `/subject-set-after-null`, `select.target/after-null`). Whether `.for(null).for(getQueryContext('user'))` reads somebody depends on whether the context has its value yet. See 47.
58. **`.one().limit(5)`** writes `"limit":5,"one":true`; `fromJSON` makes the limit 1 again (`select.target/limit-after-one`).
59. **The graph builders do not check or order content.** `{text, mediaType}` keeps the caller's key order, also when sent, and `parseGraphQuery` turns it round (`graph-queries/replace-text-first`). An unknown media type and a patch without `insert` and `delete` are built without an error and refused only by the reader.
60. **`syncShapes(ds, {orphanScope: 'all'})` with nothing but the built-in shapes registered deletes every other shape of the store.** A forgotten import is enough. The languages refuse it; core could too.
61. **A shape sync deletes before it knows the create is valid** (`writeShape` in `src/shapes/syncShapes.ts`): the create data is hashed, the old shape deleted, and only then does the create validate its data. Data it refuses, such as a fractional `order`, leaves the store without the shape. Read from the code, not run. Build and validate the create first.

## Found with results, stores, routing, syncs and catalogs

Report 125 has the cases behind these. "Store" is `RemoteDataset` of `@_linked/server` 4.0.2.

Answers:

62. **Computed fields of a sub-select land on the root row, with one value for all members**: wrong answers without a word.
63. **A computed field over a nested path drops the rows without that relation**, where a plain field gives `null`.
64. **Queries that end in invalid SPARQL** (oxigraph refuses them): `expr.aggregates/arithmetic`, `-all`, `where.size/in-quantifier`, `select.fields/duplicate`, `update/plain-id`. `expr.fields/unnamed-list` fails on a duplicate key, and `expr.arithmetic/power-one` answers a list.
65. **A change with `add` and `remove` answers `null`** for the field. The README and the types name `updatedTo`, `added` and `removed`; nothing writes them.
66. **A bulk write says nothing of what it did**: an update of all or with a condition answers `{"id": ""}`, a delete `{"deleted": [], "count": 0}`. A delete by id counts what was asked for, not what existed.
67. **The name of a sub-select or a filtered relation is not in the answer** (`results.labels/subselect`, `/filtered`), and of a name with a dot only the part after the last one is.
68. **A create of a list property with one value answers that value, not a list** (`create/single-in-list`).
69. `InMemoryDataset` finds instances of subclasses always, `SparqlDataset` only when its store infers them.

Shapes, catalogs, prefixes:

70. **`fromJSON` cannot follow a relation or a cast of a shape registered as data only** (`registerNodeShape`): there is no class to find. Inside a `ShapeCatalog` it can.
71. **A shape of a catalog goes to the default store, although a registered shape with its IRI, or one it extends, has a store of its own** (`catalogs.routing/same-iri`, `/extends`). A host that pins shapes and serves drafts from a catalog reads the wrong store.
72. **`select(['a.b'])` is refused** by the dynamic builder, for classes too, while a callback and the JSON take the path. The message blames a missing decorator.
73. **`Prefix.toPrefixed` takes the first namespace that fits**; when the rest is no legal name it gives up, though a longer namespace further on would do (`prefixes.compact/overlap`).
74. **`owl.DataProperty` is no term of OWL** (`src/ontologies/owl.ts`); the vocabulary has `owl:DatatypeProperty`.

Syncs and configuration:

75. **After a store has refused its first graph query, the ontology trial sends two more drops** (`ontology-sync.probe`).
76. **In a routed sync every ontology also goes to the default store**, unless shapes for its terms are registered and routed. A package that lives in another store leaves a copy there (`routed-sync.ontologies/default-too`).
77. `parseDatasetsConfig` lets `"config": null` through, though its message says it must be an object.
78. A shape Turtle cannot express, such as a negated property set, ends the graph sync of all packages in that store, after some may have been written (`routed-sync.shapes/unwritable`). The shape sync refuses it before it writes.

The store and the server:

79. *(Fixed in `@_linked/server`, branch `fix/remote-dataset-gaps`.)* **A date from the store with a `url` is `{__dt: …}`, not a `Date`**: it reads with `JSON.parse`, where the form without a url uses `JSONParser`.
80. **The server refuses a delete with `keepIncoming` (400) and a create with a chosen id (403)**, so `syncShapes` cannot write any shape through it. Both stay refused there (its backlog 007); core should write shapes through a server as graphs, or refuse with that advice. The clean-up of `syncShapeGraphs` sends the same delete.
81. *(Fixed on the same branch but for the last.)* `supports` of the store lacks `groupBy`, `min`, `max` and `shapelessDelete`, so these are always refused before they are sent, whatever the server can do. A delete without a shape stays refused (its backlog 009).
82. *(Fixed on the same branch.)* `graph-not-routed` of the server is not among the codes the store knows as a refusal; it arrives as an ordinary error.
83. The store has no `replaceDefaultGraphTerms`, so the ontology mode `default` cannot work through a data server.
84. *(Fixed on the same branch.)* An answer that breaks off while its body is read is not made a `RemoteDatasetUnreachableError`. Read from the code, not run.

## From running every query on the reference server

Every query of the layer `dsl` ran once on `SparqlDataset` over `oxigraph`; `src/tests/wire-contract-server.test.ts` lists those that fail. The invalid SPARQL is that of finding 64, nothing else. Where `InMemoryDataset` answers too, the answers and the data after each write were compared, which gave these.

85. **A property without a value changes the outcome of `not` and `every`.** `not(name = 'Moa' and hobby = 'Go')` leaves out a person without a hobby, though the name alone already makes it true (`where.logic/not-and`, `fixtures.queries/where-expr-not`); `where.logic/not-or` leaves the same person out. `InMemoryDataset` finds them in all three. And `every` counts a member without the property as fitting: `friends.every(isRealPerson = true)` and `friends.every(isRealPerson = false)` both hold for the same person.
86. **A delete of all nodes of a shape leaves them in lists.** `references` still names a deleted person after `delete/all`; `InMemoryDataset` takes them out.
87. **The path `rdf:rest*` of a list is written with the prefixes of the moment the module loads** (`REST_STAR` in `src/sparql/irToAlgebra.ts`). When a map with `rdf` is loaded before core and another without it later, every select of a list property is invalid SPARQL.

Found while the rules for libraries were written:

88. **An empty 200 passes for an answer.** `RemoteDataset` resolves `undefined`, so a select through it looks like no match (`store.answers/empty`), and a commit like a success.
89. **A commit whose answer got lost is reported as `rolledBack`** (`src/utils/Transaction.ts`), also after a 502 or 504 of a gateway, though the server may have committed.

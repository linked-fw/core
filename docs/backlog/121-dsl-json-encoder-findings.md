---
summary: What the wire contract showed about core's DSL-JSON encoder and builders - envelopes core cannot read back, refusals and types that disagree, documentation that differs from the wire. What report 126 fixed is taken out; the contract records today's behaviour.
packages: [core]
---

# DSL-JSON encoder findings

Found while writing `translations/contract/` (report 129) and the first libraries against it. The cases named here pin today's behaviour, so a fix changes the contract: AGENTS.md, "The wire contract", has the steps.

Reports 126 and 128 have the fixes of most findings, and of those from their pull requests. They are taken out here, so numbers are missing; the rest keep theirs. Of 5, 6, 24, 64, 65 and 67 the open part is left.

## Fix first

By what goes wrong without a word, writes before reads.

1. **A write with a misspelled filter writes to everyone** (123): the reader drops the member it does not know.
2. **A list given to `select().for([a, b])` reads everyone** (124).
3. **Wrong pages on Jena when a condition compares with a property of a context** (105): rows are missing or too many, without a word.
4. **`syncShapes` with `orphanScope: 'all'` and a forgotten import deletes the shapes of others** (60).
5. **A field set nested under a relation** (33): lost filters, counts and fields.

## Envelopes core writes and cannot read back

3. **The subject as a selected item** writes the field `""` (`select.fields/subject`).
4. **A path through a relation that has only a `class`**: `topics.label` (`select.class-relation/root-properties`).
5. **An empty selection** (`"fields":[]`) is written again without `fields` (`select.fields/empty-list`).

## Behaviour that looks unintended

6. `.size().as(label)` ignores the label.
7. `count` and `ask` carry no `requires` when their condition uses `min` or `max` (`count/aggregate-where`), so an older reader is not warned.
8. A relation with only a `class` is typed as that class, while its members are the root shape at run time: `a.topics.name` compiles and is refused. `topics.equals(x)` writes `topics.as(Shape).some`.
9. A sub-shape's override does not inherit `pattern`, lengths, ranges or `in`, so narrowing one thing widens the others: `PressRelease.title` loses `minLength`.
10. `undefined` clears a required property, and passes for one in a create, where `null` is refused (`validation/undefined-required*`).
11. Aggregates are accepted in update data and refused only where the query is lowered (`update.expression/aggregate`).
12. `{add}` / `{remove}` on multi-valued literals is impossible, with a message about `@objectProperty` (`update.set-change/add-literals`).

## Errors and types

17. `condition.and(quantifier)` is refused with "Invalid expression input: [object Object]"; `quantifier.and(condition)` works.
19. **A cast reached through a set and one more step crashes** with "Cannot read properties of null (reading 'getLeastSpecificShape')", in fields and in conditions: `p.friends.pets.as(Dog)`, `p.friends.firstPet.as(Dog)`, `p.friends.friends.as(Employee)`, also with a filter on either step (`p.friends.where(…).pets.as(Dog)`). `p.pets.as(Dog)`, `p.pets.where(…).as(Dog)` and `p.bestFriend.pets.as(Dog)` work, and so does a sub-select: `p.friends.select((f) => f.pets.as(Dog).guardDogLevel)`.
20. `FieldSet.for` with an object nested twice crashes with `path.split is not a function`.
21. The types refuse a `nodeKind` list the documentation describes.

## Documentation

22. `documentation/dsl-json.md` is an introduction beside `translations/contract/SPEC.md`, and says so. Its wrong examples are corrected; nothing keeps its prose from drifting again.

## Shapes: Turtle and sync

Changing what is written here also needs a new `SHAPE_HASH_VERSION`.

24. **One negated property set blocks a package.** SHACL has no form for it, so `syncShapes` refuses to plan at all and `packageShapesTurtle` writes nothing; the error names the shape (`shape-sync.failures/negated-path-all`, `turtle.packages/negated-path`). With `force` only that task fails.
26. **Constraint values are not typed by the property's datatype.** An `xsd:decimal` limit of 0.5 is written as `xsd:double`, an `xsd:date` default as `xsd:dateTime`, an `xsd:time` default as a plain string; `in` and `hasValue` compare terms, so a decimal property never matches a double member. `1e21` becomes `"1e+21"^^xsd:integer`, which is no integer (`turtle.shapes/Specimen`).
27. A path chain in Turtle has cells without `rdf:type`, while the cells of `in` have it; both are valid.
28. `getSubShapes(Shape)` is empty, while `isSubShapeOf(x, Shape)` is true (`registry.inheritance/sub-root`).
29. The message of a failed read holds the stack trace of the store's error (`Error while executing query: …`).
30. Registering a second shape for a class changes the JSON of queries through a relation that names only that `class`: `topics.some` becomes `topics.as(Topic).some`. The same query then differs between two apps.

## Shapes, found by writing the other languages

44. **`sh:pattern` holds `RegExp.source`**, with `\/` for `/` and `(?:)` for the empty pattern. JavaScript reads that, but XPath regular expressions, which SPARQL and SHACL engines use, have no `\/` or `(?:` (`turtle.shapes/Patterns`).

## Found by writing the other languages

33, 37 and 50 lose or garble part of a query without a word. The contract has no case for those; its SPEC section 19 lets a library refuse them.

33. **A field set nested under a relation** (`{bestFriend: fieldSet}`) counts `whereIndex` one too high (2 for the segment at 1), writes a computed field as the relation itself, and loses names and counts.
37. **Names that are array indexes change the order of the fields**: `{'10': p.name, '2': p.hobby}` writes `2` first, since `Object.entries` does.
39. **A preloaded component that uses `min` or `max` does not add `requires`** (`select.preload/field-min`). After `fromJSON` the same query does carry it, so an older store reads the first envelope wrongly.
41. **An empty `orderBy(() => [])`** writes `"sortBy":[]`, which is gone after `fromJSON`.
42. `sources.label` through a relation that names neither a shape nor a class is written in a condition and cannot be read back, like finding 4.

## Found by the reviews of the libraries

48. **Long input overflows the stack**: `oneOf` with 200,000 values, a chain of 10,000 `.and()`.
49. *(Fixed in 1.13: a context is a reference in every place, resolved when the query runs, and a process for several users keeps their values apart.)* **Contexts were resolved at three moments**: `.for` at the call, `{remove}` when serialized, `.forAll` at the call or, without a value then, when serialized.
50. **A field with an empty name** loses it: `{'': p.name}` writes `"name"`.
51. **A property that takes nodes and literals** (`nodeKind` IRI and literal) refuses `equals('x')` ("Invalid value for .equals()"), while `oneOf(['x'])` and `having` take it (`where.one-of/nodes-and-literals`, `group-by/having-literal-or-node`). The types refuse a node in `having`, which works.
52. **The cast of an empty sub-select is lost**: `p.pets.as(Dog).select(() => [])` writes `pets` (`select.cast/subselect-empty`).
54. **An expression in a template string** (`` `${p.hobby}` ``) becomes the literal `[object Object]`.
58. **`.one().limit(5)`** writes `"limit":5,"one":true`; `fromJSON` makes the limit 1 again (`select.target/limit-after-one`).
59. **The graph builders do not check or order content.** `{text, mediaType}` keeps the caller's key order, also when sent, and `parseGraphQuery` turns it round (`graph-queries/replace-text-first`). An unknown media type and a patch without `insert` and `delete` are built without an error and refused only by the reader.
60. **`syncShapes(ds, {orphanScope: 'all'})` with nothing but the built-in shapes registered deletes every other shape of the store.** A forgotten import is enough. The languages refuse it; core could too.

## Found with results, stores, routing, syncs and catalogs

"Store" is `RemoteDataset` of `@_linked/server` 4.0.2, the last release. What is marked fixed is on the open branch the contract records, linked-fw/server#246.

Answers:

64. **Queries that end badly in the store**: `update/plain-id`, an id that is no absolute IRI, is invalid SPARQL and should be refused where it is given. `expr.fields/unnamed-list` fails on a duplicate key, and `expr.arithmetic/power-one` answers a list for one value.
65. **An overwrite answers an array**, while the README and the types name `updatedTo`; nothing writes it.
66. **A bulk write says nothing of what it did**: an update of all or with a condition answers `{"id": ""}`, a delete `{"deleted": [], "count": 0}`. A delete by id counts what was asked for, not what existed.
67. **Of a name with a dot only the part after the last one is in the answer** (`results.labels`).
68. **A create of a list property with one value answers that value, not a list** (`create/single-in-list`).
69. `InMemoryDataset` finds instances of subclasses always, `SparqlDataset` only when its store infers them.

Shapes, catalogs, prefixes:

70. **`fromJSON` cannot follow a relation or a cast of a shape registered as data only** (`registerNodeShape`): there is no class to find. Inside a `ShapeCatalog` it can.
72. **`select(['a.b'])` is refused** by the dynamic builder, for classes too, while a callback and the JSON take the path. The message blames a missing decorator.
73. **`Prefix.toPrefixed` takes the first namespace that fits**; when the rest is no legal name it gives up, though a longer namespace further on would do (`prefixes.compact/overlap`).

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

Every query of the layer `dsl` ran once on `SparqlDataset` over `oxigraph`; `src/tests/wire-contract-server.test.ts` lists those that fail. The failures are listed there. Where `InMemoryDataset` answers too, the answers and the data after each write were compared, which gave these.

86. **A delete of all nodes of a shape leaves them in lists.** `references` still names a deleted person after `delete/all`; `InMemoryDataset` takes them out.
87. **The path `rdf:rest*` of a list is written with the prefixes of the moment the module loads** (`REST_STAR` in `src/sparql/irToAlgebra.ts`). When a map with `rdf` is loaded before core and another without it later, every select of a list property is invalid SPARQL.

Found while the rules for libraries were written:

## After the fixes of report 126

Its own open points, and what the contract showed on the new build.

91. **The types lag behind what runs.** They refuse a count or a property of a context as an argument (`m.count.gt(m.scores.size())`), and in the callback of an update `size()` and `.as()` are missing.
92. **An `and` with one operand** (`["and", {"@path": …}]`) is a new shape of the array form, written for `none(p => p.active.not())`. Readers other than core's must take it.
93. **A count as the value of an update** is written and refused only where the query is lowered, like finding 11 (`update.expression/size`).
94. **The message about a path of an outer node names its last label only**, which does not say which node was meant.
96. **A count over two relations** (`{m: p.friends.friends.size()}`) is one total on the root, but beside any other field a count per friend.
97. **Two reads of one relation under one name are refused**: a field named like a relation another field reads, and a filtered beside an unfiltered read. They could be answered under their own names.
98. **A computed value takes no quantifier as its argument.** A count works since 5.1 (`expr.functions/computed-argument-size`). See 17.
99. **A `where` with a count on a grouped select is refused**, though the lowering could answer it now.
100. **A cast names a shape by its label**, so of two registered shapes with one label the first is taken.
102. **Two conditions on one path with several values ask for one value that fits both** on a SPARQL store: `p.nickNames.equals('a').and(p.nickNames.equals('b'))` finds nothing, while `InMemoryDataset` tests each apart. Two `some` on a relation work.
103. **A condition on a relation also limits a field that reads it**: `Person.select((p) => p.friends.name).where((p) => p.friends.name.equals('Moa'))` answers only the friends called Moa. Its negation does not limit.
104. **A count inside a quantifier is slow on an engine that evaluates each sub-select on its own**, such as the one of the reference server: half a minute for 2,000 people with eight friends each. Jena is fast.

Found by the last review of the fixes; `main` has it too.

105. **On Jena, in a store with shape graphs, a condition that compares with a property of a context pages wrongly.** `Person.select((p) => p.friends.name).where((p) => p.name.equals(user.name)).limit(2)` with five matches gives nobody; with `orderBy`, limit 2 and offset 1 it gives three. Oxigraph is right, and so is Jena with a literal in place of the context. The smallest query that shows it, without core, on five triples `<e:1>` to `<e:5> <e:n> "M"` in the graph `<g:a>`; it should answer `<e:1>` and `<e:2>`, and Jena answers `<e:1>` alone (without the `ORDER BY`, or without the lines with `?h` and `?c`, it answers two):

     ```sparql
     SELECT ?x {
       { SELECT DISTINCT ?x {
           VALUES ?g { <g:a> <g:b> } GRAPH ?g { ?x <e:n> ?n }
           VALUES ?h { <g:a> <g:b> } GRAPH ?h { <e:3> <e:n> ?c }
           FILTER(?n = ?c)
         } ORDER BY ?x LIMIT 2 }
       VALUES ?g { <g:a> <g:b> } GRAPH ?g { ?x <e:n> ?n }
       VALUES ?h { <g:a> <g:b> } GRAPH ?h { <e:3> <e:n> ?c }
       FILTER(?n = ?c)
     }
     ```

Found by running a library on the reference server:

107. **`SparqlDataset` answers a blank node in a relation as a bare text**, `{"friends": ["b1", {"id": "…"}]}`, which a client cannot tell from a literal (seen with `rdfs:subClassOf` of a class with an OWL restriction). With a field asked of the members (`p.friends.name`, or a sub-select) the answer is `{"friends": "b1"}`: no list, the other friends are gone, and so is the name the blank node has.

Found by running the ontology sync of a library on the reference server:

110. **The hierarchy probe leaves its two graphs behind on a store that refuses its update** (`runProbe` in `src/ontology/hierarchyProbe.ts`). When the axiom cannot be written, `axiomAdded` is true already, so the probe tries to take it away; that is refused too, and the graphs stay as a mark for the next sweep. The sweep begins with the same update, so it fails at the first old probe and drops none. The probe rejects and is not cached, so every sync adds two graphs. Shown with a store that infers nothing and refuses every update: two probes, four graphs. An axiom whose write was refused needs no removal, unless the outcome of that write is unknown.

## After the merge of 5.1 and 5.2

What revision 1.11.0 of the contract showed, on the follow-ups of report 128.

114. **The store of a data server never sends `sharedNodes` or a query of an extension.** `RemoteDataset` of `@_linked/server` lists `ask`, `groupBy`, `min` and `max`, and takes only `transactions` from `ping`. Such a query is refused, though the server could run it.
115. **A literal of another datatype comes back in a form nobody reads.** `JSONWriter` of `@_linked/server-utils` 2.1.1 writes a `TypedLiteral` as `{"lexical","datatype"}`, and `JSONParser` leaves it an object. It should be `{"@value","@type"}`, as in a query. No case shows an answer with one.
116. **A write takes a literal of any datatype for a property whose own datatype is not of XSD.** Only a declared XSD datatype is compared.
117. **A 1.10 reader misreads a literal with a datatype in a condition.** It compares with the text `[object Object]`: nothing in `requires` protects it. A server from before 1.11 has to be upgraded first.
119. **`p.bestFriend.equals(p.firstPet)` runs and does not compile**, see 91.

## Found by the review of the contract

Each was tried on core 5.4.0. The contract tells libraries not to copy them (SPEC 19, 34).

123. **`fromJSON` drops what it does not know, also on a write.** `{"op":"delete","shape":…,"mode":"all","filter":{"name":"Moa"}}` decodes to a delete of every instance; so does `where` misspelled beside `mode: "all"` on an update. In a select, a count and an ask the filter is lost and the answer too large; unknown options of a field go the same way (`{"friends":{"wher":…}}`), and so does the old key `minus`. The reader refuses an unknown mode and a contradicting one, and could as well refuse every member it has no rule for: a newer writer names what may not be dropped in `requires`, which stays.
124. **`Person.select(…).for([a, b])` reads everyone.** It writes `"one":true` without a subject: a list has no `id`. The types refuse it; a call from untyped code or with a cast gets the first of all persons. `update` and `upsert` with a list write mode `for` without a `targetId`, which reader and store refuse.
125. **Unknown operators and tags in a condition are kept and compared as the text `[object Object]`**: `{"name":{"~":"x"}}`, `{"name":{"@foo":"x"}}`, `{"name":{"in":{"@list":[…]}}}`. Under a `not` that is every node, also in a delete. A path-keyed object as the `value` of a computed field gives that text as its answer. See 117.
126. **NaN and the infinities are written as `null`** in conditions, `oneOf`, arguments, list members, and data of a property without a datatype. In data the `null` clears the property.
127. **Ids are not looked at.** `{id: 5}`, `{id: ''}`, `delete({id: undefined})` (`"ids":[null]`) and a context without a value as an id (`{"@id":{"contextName":"user"}}`) are written, and refused where the JSON is read; with a value the last fails with "Converting circular structure to JSON".
128. **A literal of the property's own XSD datatype is refused**: `new TypedLiteral('99', xsd:decimal)` for a decimal gives "Property 'rating' expects xsd:decimal (a number), but was given a xsd:decimal literal". For a property without a datatype any text passes, `"abc"^^xsd:integer` too.
129. **`Expr.ifThen` takes anything as its condition**, a text or a relation too, where `Expr.not` checks. `p.name.concat()` without arguments and `orderBy(…, 'DOWN')` are written as well.
130. **A date in the option `in` never matches**: dates are compared by identity, so every value is refused.
131. **`Person.update((p) => ({hobby: p.name}))` is refused**, though the JSON `{"hobby":{"@path":"name"}}` is read and runs. The message names what works, `p.name.str()`; the builder could take the path itself.
132. **`minus` with `min` or `max` adds no `requires`** (`select.minus/aggregate`), like 7 and 39.
133. **Data that contains itself overflows the stack** instead of being refused.
134. **Two computed fields without a name are written and fail in the store** ("Duplicate result key"), and a create or an upsert with a computed value is written though nothing runs it (`expr.fields/unnamed-list`, `create/expression`, `upsert/expression`). They could be refused where they are written.
135. **`toCount()` drops the name of a shared path that stands alone** without a word (`select.shared-nodes/count-one`). It compares nothing, so the number is right.

Found by the review of paths of a query context:

137. **A quantifier on a literal says only "some is not a function"** (`p.nickNames.some(…)`, `user.name.some(…)`), and its JSON names the shape `Shape` as the one that lacks the property.
138. **A context cannot be written as JSON or cloned**: `JSON.stringify` of one with a value, or of a path of it, gives "Converting circular structure to JSON", and `structuredClone` fails for all of them.
139. **The negation of a comparison trusts `maxCount: 1`.** In data with two names on one node, `p.name.equals('a').not()` holds for a node named `a` and `b`, in a write too. With several values allowed it does not.
140. **Malformed JSON often fails with an error of JavaScript**, such as "Cannot read properties of undefined", instead of one that says what is wrong with it. It is refused all the same.

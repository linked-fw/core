# Features

Every feature of the wire contract, how it reads in Java, and what tests it.

- `done`: every case of the feature gives exactly what the contract has, or is refused as the case says.
- `todo`: not there yet.
- `no`: does not apply to this library, with the reason.

`FeaturesTest` compares this table with `features.json` of the contract. A refused case may be refused by the compiler: those are marked with `doesNotCompile` in the tests, each with its reason, and `NotExpressibleTest` checks that they really do not compile. In the examples `p` is a person and `Linked.*` is imported statically.

| Feature | Status | In Java | Tests |
| --- | --- | --- | --- |
| `shape.iri` | done | `@LinkedPackage(name = "@acme/crm", baseUri = "…")` in `package-info.java`; `@LinkedShape(name = "…")` | `ShapeCases`, `ShapesTest` |
| `shape.options` | done | `@LinkedShape(targetClass = "…", description = "…", closed = true, dependent = true)` | `ShapesTest` |
| `shape.cardinality` | done | `String name()`, `Set<String> tags()`, `required = true`, `minCount = 1`, `maxCount = 3` | `ShapesTest`, `ProcessorTest` |
| `shape.literal` | done | from the Java type; `datatype = Xsd.time` for another one | `ShapesTest`, `ProcessorTest` |
| `shape.relation` | done | `Person author()`, `Set<Shape> topics()` with `valueClass = "…"`, `Shape license()` | `ShapesTest` |
| `shape.node-kind` | done | `nodeKind = {NodeKind.IRI, NodeKind.LITERAL}`; `Object` or `Set<Object>` without a datatype | `ShapesTest` |
| `shape.owned` | done | `contains = true` | `ShapesTest` |
| `shape.constraints` | done | `minLength`, `maxInclusive`, `pattern`, `in`, `hasValue`, `lessThan`, … | `ShapesTest`, `ValueCases` |
| `shape.display` | done | `name`, `description`, `order`, `group`, `displayRank`, `displayHidden` | `ShapesTest` |
| `shape.lists` | done | `List<String> keywords()`, `List<Shape>`, `List<Object>` | `ShapeCases`, `ShapesTest` |
| `shape.paths` | done | `path = "^ex:knows/ex:name"` | `ShapeCases`, `ShapesTest`, `PathExpressionTest` |
| `shape.inheritance` | done | `interface Employee extends Person`, `@Override`, `@Disallowed` | `ShapeCases`, `ShapesTest`, `ProcessorTest` |
| `shape.labels` | done | the processor refuses `$…`, `and`, `or` and `not` | `ShapeCases` |
| `shape.owned-refusals` | done | the processor refuses `contains` without a value shape | `ShapeCases` |
| `select.fields` | done | `Person_.select(p -> fields(p.name, p.friends().name))` | `SelectCases`, `RefusalsTest` |
| `select.object` | done | `p.name.as("title")` | `SelectCases` |
| `select.subselect` | done | `p.friends().select(f -> fields(f.name, f.hobby))` | `SelectCases` |
| `select.class-relation` | done | `a.topics().label`, `a.topics().as(Topic_.SHAPE).name` | `SelectCases` |
| `select.all` | done | `Person_.selectAll()`, `p.friends().selectAll()` | `SelectCases` |
| `select.inline-filter` | done | `p.friends().where(f -> f.name.eq("Moa")).name` | `SelectCases` |
| `select.match` | done | `Person_.select(p -> Article_.match(a -> a.author().eq(p)).select(a -> a.title))` | `ScopeCases`, `ScopeTest` |
| `select.shared-nodes` | done | `p.hobby.sharedAs("hobby")`, `p.hobby.sharedWith(p.bestFriend().hobby.sharedAs("hobby"))` | `SharedCases`, `SharedNodesTest` |
| `select.size` | done | `p.friends().size().as("n")` | `SelectCases` |
| `select.nested-paging` | done | `p.friends().select(f -> f.name).orderBy(f -> f.name, DESC).limit(5)` | `SelectCases` |
| `select.cast` | done | `p.pets().as(Dog_.SHAPE).guardDogLevel` | `SelectCases` |
| `select.type` | done | `p.rdfType()` | `SelectCases` |
| `select.preload` | done | `p.bestFriend().preloadFor(card)`, `Person_.select(p -> p.name).preload("bestFriend", card)` | `SelectCases` |
| `select.target` | done | `.forId("ex:p1")`, `.forIds(…)`, `.forAll()`, `.one()` | `SelectCases` |
| `select.paging` | done | `.limit(10).offset(20)` | `SelectCases` |
| `select.sort` | done | `.orderBy(p -> fields(p.hobby, p.name), DESC)` | `SelectCases` |
| `select.minus` | done | `.minus(Employee_.SHAPE)`, `.minus(p -> p.hobby)`, `.minus(p -> p.hobby.eq("Chess"))` | `SelectCases` |
| `select.graphs` | done | `.from("urn:graph:a", Graphs.default_)` | `SelectCases` |
| `select.builder` | done | `Person_.select(FieldSet.of(Person_.SHAPE, "name", "friends.name"))`, `DynamicShape.of(iri).select(p -> p.string("name"))` | `SelectCases`, `DynamicShapeTest` |
| `select.combinations` | done | all of these together | `SelectCases` |
| `select.list-refusals` | done | the path of a list has no operations, so they do not compile | `SelectCases` |
| `transactions` | done | `.inTransaction("t-1")` | `RawCases` |
| `where.equals` | done | `p.name.eq("Semmy")`, `p.bestFriend().eq(ref)` | `WhereCases` |
| `where.implicit-some` | done | `p.friends().name.eq("Moa")` | `WhereCases` |
| `where.compare` | done | `eq`, `neq`, `lt`, `lte`, `gt`, `gte` | `WhereCases` |
| `where.one-of` | done | `p.hobby.oneOf("Chess", "Go")`, `notOneOf` | `WhereCases` |
| `where.logic` | done | `a.and(b).or(c)`, `a.not()`, `not(a)`, `p.isRealPerson` alone | `WhereCases` |
| `where.quantifiers` | done | `p.friends().some(f -> f.name.eq("Moa"))`, `every`, `none` | `WhereCases` |
| `where.quantifier-bare` | done | `p.friends().some()`, `p.friends().none()` | `WhereCases` |
| `where.outer` | done | `p.friends().some(f -> f.hobby.eq(p.hobby))` | `ScopeCases`, `ScopeTest` |
| `where.node-path` | done | `p.friends().eq(p.bestFriend())` | `WhereCases` |
| `where.match` | done | `Person_.select().where(p -> Article_.match(a -> a.author().eq(p)).some())` | `ScopeCases` |
| `where.quantifier-nesting` | done | `p.friends().some(f -> f.friends().every(g -> g.name.eq("Moa")))` | `WhereCases` |
| `where.quantifier-logic` | done | `p.friends().some(f -> f.name.eq("Moa")).and(p.name.eq("Semmy"))`, in either order | `WhereCases` |
| `where.cast` | done | `p.pets().as(Dog_.SHAPE).some(d -> d.guardDogLevel.gt(2))` | `WhereCases` |
| `where.existence` | done | `p.hobby.isDefined()`, `isNotDefined()` | `WhereCases` |
| `where.terms` | done | `p.isIri()`, `p.isBlank()`, `p.str()` | `WhereCases` |
| `where.size` | done | `p.friends().size().gt(2)` | `WhereCases` |
| `where.special-labels` | done | properties called `label`, `type` or `count` | `WhereCases` |
| `context` | done | `Context.named("user")`, `.withValue(ref)`, `user.as(Person_.SHAPE).name` | `RawCases` |
| `expr.arithmetic` | done | `plus`, `minus`, `times`, `divide`, `abs`, `round`, `ceil`, `floor`, `power` | `ExpressionCases` |
| `expr.compare` | done | `p.name.eq("Moa").as("isMoa")` | `ExpressionCases` |
| `expr.string` | done | `concat`, `contains`, `substr`, `replace`, `matches`, `ucase`, `lcase`, `strlen`, … | `ExpressionCases` |
| `expr.date` | done | `year()`, `month()`, `day()`, `hours()`, `minutes()`, `seconds()`, `timezone()`, `tz()` | `ExpressionCases` |
| `expr.null` | done | `p.hobby.defaultTo("none")` | `ExpressionCases` |
| `expr.type` | done | `str`, `iri`, `isLiteral`, `isNumeric`, `lang`, `datatype` | `ExpressionCases` |
| `expr.hash` | done | `md5`, `sha256`, `sha512` | `ExpressionCases` |
| `expr.functions` | done | `now()`, `concat`, `firstDefined`, `ifThen`, `count()`, `not` | `ExpressionCases` |
| `expr.aggregates` | done | `m.scores.max()`, `min()`, `countDistinct()` | `ExpressionCases` |
| `expr.fields` | done | `p.name.strlen().as("len")` | `ExpressionCases` |
| `expr.where` | done | `p.name.strlen().gt(5)` | `ExpressionCases` |
| `values.numbers` | done | any `Number`, checked against the datatype | `ValueCases`, `JsonTest` |
| `values.strings` | done | `String` | `ValueCases`, `JsonTest` |
| `values.dates` | done | `Instant`, `OffsetDateTime`, `ZonedDateTime`, `LocalDate` | `ValueCases` |
| `values.typed-literals` | done | `TypedLiteral.of("1..5", iri)`, or a type that implements it | `LiteralCases`, `TypedLiteralTest` |
| `values.booleans` | done | `boolean` | `ValueCases` |
| `create` | done | `Person_.create(p -> p.name("Moa").hobby("Chess"))` | `MutationCases` |
| `create.nested` | done | `.bestFriend(f -> f.name("Jinx"))`, `.pets(Dog_.data().guardDogLevel(3))` | `MutationCases` |
| `mutation.lists` | done | `.keywords("b", "a")`, `RdfList.of("a", ref)` | `MutationCases` |
| `update` | done | `Person_.update(p -> p.hobby("Chess")).forId(id)`, `.unsetHobby()`, `.forceUnset("name")` for a required one | `MutationCases` |
| `update.set-change` | done | `.addFriends(ref)`, `.removeFriends(ref)` | `MutationCases` |
| `update.expression` | done | `Dog_.update((d, dog) -> d.guardDogLevel(dog.guardDogLevel.plus(1)))` | `MutationCases` |
| `update.bulk` | done | `.forAll()`, `.where(p -> …)` | `MutationCases` |
| `upsert` | done | `Person_.upsert(p -> p.name("Moa")).forId(id)` | `MutationCases` |
| `delete` | done | `Person_.delete(ref)`, `Person_.deleteAll()`, `Person_.deleteWhere(p -> p.hobby.eq("Chess"))`, with more `.where(…)` | `MutationCases` |
| `delete.shapeless` | done | `Shape_.delete(ref)` | `MutationCases` |
| `validation` | done | `InvalidDataException`, with every problem | `ValueCases`, `InvalidDataTest` |
| `validation.patterns` | done | `pattern = "^\\d+$"`, `patternFlags = "i"`: they mean what they mean in JavaScript | `ValueCases`, `PatternTest` |
| `count` | done | `Person_.count()`, `select.count()` | `RawCases` |
| `ask` | done | `Person_.exists(id)`, `select.exists()`, `Ask.forNode(ref)` | `RawCases` |
| `group-by` | done | `.groupBy("hobby").having("n", n -> n.gt(1)).orderBy("n", DESC)` | `GroupCases` |
| `group-by.refusals` | done | refused by `groupBy` and by what follows it | `GroupCases` |
| `triples` | done | `Triples.forNode(ref).withPredicate(ref).limit(10)` | `RawCases` |
| `triples.terms` | done | `TripleTerms.objects(a, b).from("urn:graph:a")`, `TripleTerms.predicates(list)` | `RawCases`, `QueryTest` |
| `graph-queries` | done | `OntologyGraph_.update(iri, g -> g.version("1.1.0")).replaceContent(turtle)`; `content.withTextFirst()` for that order of keys | `RawCases`, `QueryTest` |
| `fieldset` | done | `FieldSet.of(Person_.SHAPE, "name", "friends.name")` | `FieldSetCases` |
| `fieldset.all` | done | `FieldSet.all(Person_.SHAPE, 2)` | `FieldSetCases` |
| `fieldset.compose` | done | `add`, `remove`, `pick`, `set`, `FieldSet.merge(names, hobbies)` | `FieldSetCases` |
| `extensions.calls` | done | `Booking_.select(b -> Spans.measure(b.during))`, a static method that a package writes with `call` and `aggregate` | `ExtensionCases`, `QueryExtensionTest` |
| `extensions.register` | done | `QueryExtension.named("geo").function("distance", iri).register()` | `ExtensionCases`, `QueryExtensionTest` |
| `fixtures.queries` | done | the queries that stores are tested with | `FixtureCases` |
| `fixtures.counts` | done | the same, for counts | `FixtureCases` |
| `fixtures.asks` | done | the same, for asks | `FixtureCases` |
| `registry.lookup` | done | `ShapeRegistry.global().all()`, `.find(iri)`; `Person_.SHAPE.definition()` | `ShapeLayerCases`, `BuildTest` |
| `registry.inheritance` | done | `shape.superShapes()`, `shape.isSubShapeOf(Person_.SHAPE)`, `registry.subShapes(Person_.SHAPE)` | `ShapeLayerCases` |
| `registry.target-class` | done | `shape.targetClass()`, `registry.shapesForClass(iri)` | `ShapeLayerCases` |
| `registry.properties` | done | `shape.properties()`, `allProperties()`, `uniqueProperties()`, `findProperty("name")`, `findOwnProperty("name")` | `ShapeLayerCases` |
| `registry.packages` | done | `registry.packages()`, `registry.inPackage("@acme/crm")` | `ShapeLayerCases` |
| `turtle.shapes` | done | `new ShapeTurtle().write(Person_.SHAPE)` | `ShapeLayerCases` |
| `turtle.options` | done | `new ShapeTurtle().prefix("ex", "https://acme.example/").ownNamespace("…")` | `ShapeLayerCases` |
| `turtle.single-owner` | done | `.writeSingleOwnerConstraints(Person_.SHAPE)` | `ShapeLayerCases` |
| `turtle.packages` | done | `.writePackage("@acme/crm")` | `ShapeLayerCases` |
| `shape-hash.values` | done | used by `ShapeHash.of` | `ShapeLayerCases` |
| `shape-hash.shapes` | done | `ShapeHash.of(Person_.SHAPE)` | `ShapeLayerCases` |
| `shape-sync.data` | done | what `ShapeSync` writes | `ShapeLayerCases` |
| `shape-sync.one` | done | `ShapeSync.to(dataset).one(Person_.SHAPE).run()` | `ShapeLayerCases` |
| `shape-sync.all` | done | `ShapeSync.to(dataset).all().forEach(Runnable::run)`; `.forced()` | `ShapeLayerCases` |
| `shape-sync.orphans` | done | `.orphans(OrphanScope.OWNED_NAMESPACES)` | `ShapeLayerCases`, `ShapeSyncTest` |
| `shape-sync.failures` | done | exceptions of the dataset are passed on as they are | `ShapeLayerCases` |
| `ontologies.names` | no | the constants of an ontology are written by hand, so no names are generated | `OntologyCasesTest` |
| `ontologies.register` | done | `@LinkedOntology`, `Ontologies.registered()`, `Shacl.ns("path")` | `OntologyCasesTest`, `OntologiesTest` |
| `prefixes.load` | done | `Prefix.load(map)`, `Prefix.add("ex", "https://acme.example/")` | `OntologyCasesTest` |
| `prefixes.expand` | done | `Prefix.toFull("schema:name")` | `OntologyCasesTest` |
| `prefixes.compact` | done | `Prefix.toPrefixed(iri)` | `OntologyCasesTest` |
| `results.fields` | done | `Person_.select(p -> p.name).exec(dataset).get(0).name()` | `ResultsTest`, `RowsTest` |
| `results.labels` | done | `p.name.strlen().as("length")` is read by `row.get("length")` | `ResultsTest` |
| `results.nested` | done | rows in rows; an interface or a record of your own with `as(Card.class)` | `ResultsTest`, `RowsTest` |
| `results.conditions` | done | a comparison with a missing value is false, and its `not()` true | `ResultsTest` |
| `results.outer` | done | a value of a node around, under its label | `ResultsTest` |
| `results.match` | done | rows in rows, under the label or the name of the shape | `ResultsTest` |
| `results.shared-nodes` | done | read like other fields | `ResultsTest` |
| `results.rows` | done | `Person_.select().forId(id).exec(dataset)` is an `Optional` | `ResultsTest` |
| `results.grouped` | done | a `Row` for each group | `ResultsTest` |
| `results.min-max` | done | `Metric_.select(m -> m.scores.max().as("best")).exec(dataset)` | `ResultsTest` |
| `results.scalars` | done | `Person_.count().exec(dataset)`, `Person_.exists(id).exec(dataset)` | `ResultsTest` |
| `results.writes` | done | the typed node of a create, `DeleteResult`, and `Changed` with what was added to a set and removed | `ResultsTest`, `RowsTest` |
| `results.lenient` | done | read as well | `ResultsTest` |
| `results.misfits` | done | `AnswerException`, with its `field()` | `ResultsTest` |
| `store.methods` | done | `new RemoteDataset(url, token)` | `StoreTest`, `RemoteDatasetTest` |
| `store.features` | done | `dataset().supports()` | `StoreTest` |
| `store.graphs` | done | `OntologyGraph_.delete(iri).exec(dataset)` | `StoreTest` |
| `store.contexts` | done | `RemoteDataset` sends the value of `Context.named("user")` | `StoreTest`, `RemoteDatasetTest` |
| `store.config` | done | `RemoteDataset.builder(url).token("secret").build()` | `StoreTest` |
| `store.ping` | done | `dataset().init()` | `StoreTest` |
| `store.answers` | done | `RemoteDatasetException`, with its status | `StoreTest`, `RemoteDatasetTest` |
| `store.transactions` | done | `failure.mayHaveBeenDone()` | `StoreTest`, `WriteFailureTest` |
| `store.user-token` | done | `builder.headers(address -> …)`, for each request | `StoreTest`, `RemoteDatasetTest` |
| `routing.shapes` | done | `LinkedStorage.setDatasetForShapes(dataset, Person_.SHAPE)` | `RoutingTest` |
| `routing.shapeless` | done | `LinkedStorage.setDefaultDataset(dataset)` | `RoutingTest` |
| `routing.features` | done | refused before anything is sent | `RoutingTest` |
| `routing.ask` | done | `Person_.exists(id).exec()` | `RoutingTest` |
| `routing.count` | done | `Person_.count().exec()` | `RoutingTest` |
| `routing.triples` | done | `Triples.forNode(ref).exec()` | `RoutingTest` |
| `routing.graphs` | done | `OntologyGraph_.delete(iri).exec()` | `RoutingTest` |
| `routing.transactions` | done | `transaction(tx -> …)`, `LinkedStorage.begin()`, `query.exec(tx)` | `RoutingTest`, `RemoteDatasetTest`, `WriteFailureTest` |
| `config.file` | done | `DatasetsConfig.parse(json, variables).loadStores()` | `ConfigTest`, `DatasetsConfigTest` |
| `config.variables` | done | `${NAME}` in the text of the file | `ConfigTest` |
| `config.refused` | done | refused with the place in the file | `ConfigTest` |
| `config.graph-targets` | done | `GraphTargets.fromEnvironment(variables)` | `ConfigTest` |
| `turtle.data` | done | `new Rdf4jTurtleReader().read("<urn:a> <urn:b> 1 .")`, in the artifact `linked-turtle` | `OntologyGraphSyncTest` |
| `turtle.blank-nodes` | done | the same labels for the same files | `OntologyGraphSyncTest` |
| `turtle.other` | done | all of Turtle; a graph in braces is refused | `OntologyGraphSyncTest` |
| `turtle.refused` | done | the package is in `unreadable()` of the result, and the log says why | `OntologyGraphSyncTest` |
| `ontology-sync.package` | done | `new OntologyGraphSync().run(dataset)`; `.packages("@acme/crm")`, `.forced()` | `OntologyGraphSyncTest` |
| `ontology-sync.orphans` | done | `new OntologyGraphSync().dropUnregistered()` | `OntologyGraphSyncTest` |
| `ontology-sync.shared` | done | `LINKED_ONTOLOGY_GRAPH` is an IRI | `OntologyGraphSyncTest` |
| `ontology-sync.default` | done | refused before anything is sent | `OntologyGraphSyncTest` |
| `ontology-sync.other-modes` | done | a warning in the log, and nothing is touched | `OntologyGraphSyncTest` |
| `ontology-sync.probe` | done | once for each dataset; `.withoutTrial()` leaves it out | `OntologyGraphSyncTest` |
| `ontology-sync.failures` | done | `new OntologyGraphSync().run(dataset).unreadable()`; what the dataset throws is passed on | `OntologyGraphSyncTest` |
| `shape-graphs.package` | done | `new ShapeGraphSync().run(dataset)` | `ShapeGraphSyncTest` |
| `shape-graphs.app` | done | the shapes that `contains` made, in the graph of your app | `ShapeGraphSyncTest` |
| `shape-graphs.shared` | done | `LINKED_SHAPE_GRAPH` is an IRI | `ShapeGraphSyncTest` |
| `shape-graphs.default` | done | `LINKED_SHAPE_GRAPH` is `default` | `ShapeGraphSyncTest` |
| `shape-graphs.failures` | done | each package has its outcome in the report | `ShapeGraphSyncTest` |
| `routed-sync.ontologies` | done | `new OntologyGraphSync().runRouted()`, `.routes()`, `.keepMoved()` | `OntologyGraphSyncTest` |
| `routed-sync.shapes` | done | `new ShapeGraphSync().runRouted()` | `ShapeGraphSyncTest` |
| `catalogs.contents` | done | `ShapeCatalog.fromJson(name, json).shape(iri)` | `CatalogsTest`, `ShapeCatalogTest` |
| `catalogs.queries` | done | `withShapeCatalog(catalog, () -> …)` | `CatalogsTest` |
| `catalogs.kept` | done | a query keeps the catalog it was made in | `CatalogsTest` |
| `catalogs.decode` | no | JSON is never read back into queries | `CatalogsTest` |
| `catalogs.routing` | done | the store of the shape with the same IRI, or of the nearest it extends | `CatalogsTest` |

# Features

Every feature of the wire contract, how it reads in this library, and what tests it. The statuses:

- `done`: every case of the feature gives the contract's exact JSON, or is refused as it says.
- `todo`: not there yet.
- `n/a`: has no meaning in Python; the last column says why.

`tests/test_features.py` compares this table with the contract's `features.json`. The refused cases
that cannot even be written here are listed, with the reason, as `not_expressible` in
`tests/corpus/`.

## DSL to JSON

| Feature | Status | In this library | Tests |
| --- | --- | --- | --- |
| `shape.iri` | done | `__linked_package__ = "my-app"` or `class Part(Shape, package=..., name="Part")` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.options` | done | `class Article(Entry, target_class=field.Article, description=..., closed=True, ignored_properties=[...], dependent=True, shared_target_class=True)` | `test_shapes_metadata.py` |
| `shape.cardinality` | done | `One[str]`, `Many[str]`; `required=True`, `min_count=1`, `max_count=3` | `test_shapes_metadata.py` |
| `shape.literal` | done | `One[int] = literal_property(path=field.count)`; `datatype=xsd.long` for another datatype | `test_shapes_metadata.py` |
| `shape.relation` | done | `Many[Person] = object_property(path=schema.knows)`; `Many[Node]` with `class_=field.Topic` | `test_shapes_metadata.py` |
| `shape.node-kind` | done | `One[Node]`, `Many[Node \| str] = linked_property(...)`, `node_kind=shacl.BlankNodeOrIRI` | `test_shapes_metadata.py` |
| `shape.owned` | done | `Many[Section] = object_property(path=field.section, contains=True)` | `test_shapes_metadata.py` |
| `shape.constraints` | done | `One[Literal["a", "b"]]`; `in_=[...]`, `pattern=...`, `min_length=4`, `max_inclusive=5`, `less_than=field.end` | `test_shapes_metadata.py` |
| `shape.display` | done | `name="Code"`, `description=...`, `order=1`, `group=field.Identity`, `display_rank=1` | `test_shapes_metadata.py` |
| `shape.lists` | done | `Ordered[str] = literal_property(path=field.keyword)` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.paths` | done | `path="^ex:knows/ex:name"`, `path=[schema.knows, schema.name]`, `path=paths.one_or_more(field.next)` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.inheritance` | done | `class Employee(Person): name: One[str] = literal_property(max_length=80)`; `legacy_id = disallowed()` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.labels` | done | `price: One[int] = literal_property(..., label="$price")` raises `ShapeError` | `corpus/other.py` |
| `shape.owned-refusals` | done | `Many[Node] = object_property(..., contains=True)` raises `ShapeError` | `corpus/other.py` |
| `select.fields` | done | `Person.select(lambda p: [p.name, p.friends.name])` | `corpus/select.py` |
| `select.object` | done | `Person.select(lambda p: {"title": p.name})` | `corpus/select.py` |
| `select.subselect` | done | `lambda p: p.friends.select(lambda f: [f.name, f.hobby])` | `corpus/select.py` |
| `select.class-relation` | done | `lambda a: a.topics.as_(Topic).name` | `corpus/select.py` |
| `select.all` | done | `Person.select_all()`, `p.friends.select_all()` | `corpus/select.py` |
| `select.inline-filter` | done | `p.friends.where(lambda f: f.name.equals("Moa")).hobby` | `corpus/select.py` |
| `select.size` | done | `Person.select(lambda p: p.friends.size())` | `corpus/select.py` |
| `select.nested-paging` | done | `p.friends.select(lambda f: f.name).order_by(lambda f: f.name).limit(3)` | `corpus/select.py` |
| `select.cast` | done | `p.pets.as_(Dog).guard_dog_level` | `corpus/select.py` |
| `select.type` | done | `p.types()`, `p.friends.types()` | `corpus/select.py` |
| `select.preload` | done | `p.best_friend.preload_for(PersonCard)`, `.preload(lambda p: p.best_friend, PersonCard)` | `corpus/select.py` |
| `select.target` | done | `.for_(node)`, `.for_all([...])`, `.for_all()`, `.one()` | `corpus/select.py` |
| `select.paging` | done | `.limit(10).offset(20)` | `corpus/select.py` |
| `select.sort` | done | `.order_by(lambda p: [p.hobby, p.name], "DESC")` | `corpus/select.py` |
| `select.minus` | done | `.minus(Employee)`, `.minus(lambda p: p.hobby.equals("Go"))`, `.minus(lambda p: [p.hobby, p.friends])` | `corpus/select.py` |
| `select.graphs` | done | `.from_(["urn:graph:a", graphs.default])` | `corpus/select.py` |
| `select.builder` | done | `shape_by_iri(iri).select(["name", "bestFriend.name"])` | `corpus/select.py` |
| `select.combinations` | done | the parts above together | `corpus/select.py` |
| `select.list-refusals` | done | `a.keywords.equals("x")` does not exist; `a.keywords == "x"` raises `QueryError` | `corpus/select.py` |
| `transactions` | done | `.in_transaction("t-1")`, as the last step | `corpus/other.py` |
| `where.equals` | done | `p.name.equals("Moa")`, `p.best_friend.equals(node)`, `p.equals(node)`; `==` | `corpus/where.py` |
| `where.implicit-some` | done | `p.nick_names.equals("Sem")`, `p.friends.name.equals("Moa")`, `p.friends.equals(node)` | `corpus/where.py` |
| `where.compare` | done | `not_equals`, `lt`, `lte`, `gt`, `gte`; `!=`, `<`, `<=`, `>`, `>=` | `corpus/where.py` |
| `where.one-of` | done | `.one_of([...])`, `.not_one_of([...])` | `corpus/where.py` |
| `where.logic` | done | `.and_()`, `.or_()`, `.not_()`; `&`, `\|`, `~` | `corpus/where.py` |
| `where.quantifiers` | done | `p.friends.some(lambda f: f.name.equals("Moa"))`, `.every(...)`, `.none(...)` | `corpus/where.py` |
| `where.quantifier-nesting` | done | `p.friends.some(lambda f: f.friends.none(lambda g: g.name.equals("Moa")))` | `corpus/where.py` |
| `where.quantifier-logic` | done | `p.name.equals("Moa").and_(p.friends.some(...))`, in either order | `corpus/where.py` |
| `where.cast` | done | `p.pets.as_(Dog).some(lambda d: d.guard_dog_level.gt(2))` | `corpus/where.py` |
| `where.existence` | done | `.is_defined()`, `.is_not_defined()` | `corpus/where.py` |
| `where.terms` | done | `p.id.is_iri()`, `p.id.is_blank()` | `corpus/where.py` |
| `where.size` | done | `p.friends.size().gte(2)` | `corpus/where.py` |
| `where.special-labels` | done | `p.label.equals("Moa")`, `p.type.equals(node)` | `corpus/where.py` |
| `context` | done | `get_query_context("user")` wherever a node goes, `get_query_context("user", Person).name`, `set_query_context("user", node)` | `corpus/other.py` |
| `expr.arithmetic` | done | `.plus()`, `.minus()`, `.times()`, `.divide()`, `.power(2)`, `.abs()`, `.round()`, `.ceil()`, `.floor()`; `+ - * /`, `** 2` | `corpus/expressions.py` |
| `expr.compare` | done | `Person.select(lambda p: {"is_moa": p.name.equals("Moa")})` | `corpus/expressions.py` |
| `expr.string` | done | `.concat()`, `.contains()`, `.starts_with()`, `.ends_with()`, `.matches()`, `.replace()`, `.substr()`, `.before()`, `.after()`, `.ucase()`, `.lcase()`, `.strlen()`, `.encode_for_uri()`; `+` | `corpus/expressions.py` |
| `expr.date` | done | `p.birth_date.year()`, `.month()`, `.day()`, `.hours()`, `.minutes()`, `.seconds()`, `.timezone()`, `.tz()` | `corpus/expressions.py` |
| `expr.null` | done | `.default_to("none")`, `.is_defined()`, `.is_not_defined()` | `corpus/expressions.py` |
| `expr.type` | done | `.str()`, `.iri()`, `.is_iri()`, `.is_blank()`, `.is_literal()`, `.is_numeric()`, `.lang()`, `.datatype()` | `corpus/expressions.py` |
| `expr.hash` | done | `.md5()`, `.sha256()`, `.sha512()` | `corpus/expressions.py` |
| `expr.functions` | done | `Expr.now()`, `Expr.concat()`, `Expr.first_defined()`, `Expr.if_then()`, `Expr.count()` | `corpus/expressions.py` |
| `expr.aggregates` | done | `.min()`, `.max()`, `.count_distinct()` | `corpus/expressions.py` |
| `expr.fields` | done | `Person.select(lambda p: {"length": p.name.strlen()})` | `corpus/expressions.py` |
| `expr.where` | done | `.where(lambda p: p.name.strlen().gt(5))` | `corpus/expressions.py` |
| `values.numbers` | done | `int`, `float`, `Decimal` | `corpus/mutations.py` |
| `values.strings` | done | `str` | `corpus/mutations.py` |
| `values.dates` | done | aware `datetime`, `date`; `xsd.time` as text | `corpus/mutations.py` |
| `values.booleans` | done | `bool`; `p.is_real_person.equals(True)` | `corpus/mutations.py` |
| `create` | done | `Person.create(name="Moa", id=...)`, `.with_id(...)` | `corpus/mutations.py` |
| `create.nested` | done | `Person.create(friends=[Person(name="Jinx"), node])` | `corpus/mutations.py` |
| `mutation.lists` | done | `Article.update(keywords=["a", "b"])`; `rdf_list([...])` for a list built by hand | `corpus/mutations.py` |
| `update` | done | `Person.update(hobby="Go").for_(node)`; `None` or `UNSET` clears | `corpus/mutations.py` |
| `update.set-change` | done | `Person.update(friends=change(add=[...], remove=[...]))` | `corpus/mutations.py` |
| `update.expression` | done | `Metric.update(lambda m: {"count": m.count.plus(1)})` | `corpus/mutations.py` |
| `update.bulk` | done | `.where(condition)`, `.for_all()` | `corpus/mutations.py` |
| `upsert` | done | `Person.upsert(name="Moa").for_(node)` | `corpus/mutations.py` |
| `delete` | done | `Person.delete([node, ...])`, `Person.delete_where(condition)`, `Person.delete_all()` | `corpus/mutations.py` |
| `delete.shapeless` | done | `Shape.delete([node, ...])`, `Shape.delete_where(condition)`, `Shape.delete_all()` | `corpus/mutations.py` |
| `validation` | done | a `ValidationError` with every problem, on `create()`, `update()` and `upsert()` | `corpus/mutations.py` |
| `validation.patterns` | done | `pattern=r"^\d+$", pattern_flags="i"`, with the meaning JavaScript gives it | `corpus/mutations.py` |
| `count` | done | `Person.select().where(...).count()` | `corpus/other.py` |
| `ask` | done | `Person.exists(node)`, `Shape.exists(node)`, `Person.select().where(...).exists()` | `corpus/other.py` |
| `group-by` | done | `.group_by("hobby").having("n", lambda n: n.gt(1)).order_by("n", "DESC")` | `corpus/fields.py` |
| `group-by.refusals` | done | `QueryError`, when the query is written | `corpus/fields.py` |
| `triples` | done | `TriplesBuilder.for_node(node).with_predicate(rdf.type)`, `TriplesBuilder.to_node(node)` | `corpus/other.py` |
| `triples.terms` | done | `TriplesBuilder.to_node([a, b]).from_(...).which_exist()` | `corpus/other.py` |
| `graph-queries` | done | `DraftGraph.create(id=...).with_content(turtle(...))`, `.update(...).for_(...)`, `.replace_content()`, `.patch_content()`, `.delete()`; content also as `{"text": ..., "mediaType": ...}` | `corpus/other.py` |
| `fieldset` | done | `FieldSet.for_(Person, lambda p: [p.name, p.friends.name])` | `corpus/fields.py` |
| `fieldset.all` | done | `FieldSet.all(Person, depth=2)` | `corpus/fields.py` |
| `fieldset.compose` | done | `.add()`, `.remove()`, `.pick()`, `.set()`, `FieldSet.merge([...])` | `corpus/fields.py` |
| `fixtures.queries` | done | core's test queries | `corpus/core_fixtures.py` |
| `fixtures.counts` | done | core's test counts | `corpus/other.py` |
| `fixtures.asks` | done | core's test asks | `corpus/other.py` |

## Shapes themselves

| Feature | Status | In this library | Tests |
| --- | --- | --- | --- |
| `registry.lookup` | done | `shapes()`, `shape_by_iri(iri)`, `find_shape(iri)`; `Person.__shape__` is the metadata | `shapes_corpus/of_registry.py` |
| `registry.inheritance` | done | `super_shapes(Person)`, `sub_shapes(Person)` | `shapes_corpus/of_registry.py` |
| `registry.target-class` | done | `Person.__shape__.target_class`, `shapes_for_class(schema.Person)` | `shapes_corpus/of_registry.py` |
| `registry.properties` | done | `.properties`, `.all_properties`, `.find(label)` of the metadata | `shapes_corpus/of_registry.py` |
| `registry.packages` | done | `packages()`, `shapes_of("acme.people")` | `shapes_corpus/of_registry.py` |
| `turtle.shapes` | done | `shapes_to_turtle([Person])` | `shapes_corpus/of_turtle.py` |
| `turtle.options` | done | `shapes_to_turtle(..., prefixes={...}, own_namespace=...)` | `shapes_corpus/of_turtle.py` |
| `turtle.single-owner` | done | `single_owner_turtle([Person])` | `shapes_corpus/of_turtle.py` |
| `turtle.packages` | done | `package_to_turtle("acme.people")` | `shapes_corpus/of_turtle.py` |
| `shape-hash.values` | done | what `shape_hash()` hashes | `shapes_corpus/of_hashes.py` |
| `shape-hash.shapes` | done | `shape_hash(Person)` | `shapes_corpus/of_hashes.py` |
| `shape-sync.data` | done | the data of `sync_shape()` | `shapes_corpus/of_sync.py` |
| `shape-sync.one` | done | `sync_shape(Person, dataset, force=False)` | `shapes_corpus/of_sync.py` |
| `shape-sync.all` | done | `sync_shapes(dataset)`, `plan_sync(dataset)` | `shapes_corpus/of_sync.py` |
| `shape-sync.orphans` | done | `sync_shapes(dataset, orphans="owned_namespaces")`; `"all"` is refused without own shapes | `shapes_corpus/of_sync.py` |
| `shape-sync.failures` | done | errors of the dataset come through; `sync_shapes()` gathers them in an `ExceptionGroup` | `shapes_corpus/of_sync.py` |

## Around a query

These are in the contract too, but not in its list of features. Their cases run in the tests named
here.

| What | In this library | Tests |
| --- | --- | --- |
| Terms and ontologies | `create_name_space()`, `linked.ontologies`, `Package.register_ontologies()`, `get_registered_ontologies()` | `test_ontologies.py` |
| Prefixes | `Prefix.load()`, `Prefix.to_full()`, `Prefix.to_prefixed()`, `suggested_prefixes()` | `test_ontologies.py` |
| Running | `query.exec()`, `await query`, `query.exec(dataset)`, `query.exec(tx)`, `await query.exec_async(tx)` | `test_running.py` |
| Routing by shape | `LinkedStorage.set_default_dataset()`, `.set_dataset_for_shapes()`, `.init()` | `test_routing.py` |
| A store of your own | `class Store(Dataset)`, `supports` | `test_routing.py`, `test_running.py` |
| Contexts through a data server | sent as the node they stand for | `test_remote_contexts.py` |
| Transactions | `with LinkedStorage.transaction() as tx:`, `LinkedStorage.begin()` | `test_routing.py` |
| Data servers | `RemoteDataset(url, token, headers=..., timeout=...)`, `RemoteDatasetError` | `test_store_cases.py`, `test_remote.py` |
| Typed results | instances of the shape, `Row`, `DeleteResult`, `GraphResult`, `Triple`; `AnswerError` | `test_results.py` |
| Shapes as whole graphs | `sync_shape_graphs(dataset)`, `sync_shape_graphs_routed()`, `AppShapes`, `set_graph_targets(graph_targets_from_env())` | `test_shape_graphs.py` |
| Datasets from a file | `load_stores("linked.datasets.json")`, `parse_datasets_config()` | `test_config.py` |
| Shape catalogs | `ShapeCatalog.from_(shapes, name=...)`, `shape_catalog()` | `test_catalogs.py` |
| All of it in one app | `examples/office` | `test_example.py` |

Not there yet: writing ontologies to a store. `LINKED_ONTOLOGY_GRAPH` is checked, and has no use
until then. Not planned: reading a query from its JSON,
SPARQL, live queries, stores other than the data server.

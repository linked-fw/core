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
| `shape.options` | done | `class Article(Entry, target_class=ex.Article, description=..., closed=True, ignored_properties=[...], dependent=True, shared_target_class=True)` | `test_shapes_metadata.py` |
| `shape.cardinality` | done | `One[str]`, `Many[str]`, `prop(required=True, min_count=1, max_count=3)` | `test_shapes_metadata.py` |
| `shape.literal` | done | `One[int] = prop(ex.count)`; `datatype=xsd.long` for another datatype | `test_shapes_metadata.py` |
| `shape.relation` | done | `Many[Person]`, or `Many[Node] = prop(ex.topic, class_=ex.Topic)` | `test_shapes_metadata.py` |
| `shape.node-kind` | done | `One[Node]`, `Many[Node \| str]`, `node_kind=sh.BlankNodeOrIRI` | `test_shapes_metadata.py` |
| `shape.owned` | done | `Many[Section] = prop(ex.section, owned=True)` | `test_shapes_metadata.py` |
| `shape.constraints` | done | `One[Literal["a", "b"]]`, `prop(in_=[...], pattern=..., min_length=4, max_inclusive=5, less_than=ex.end)` | `test_shapes_metadata.py` |
| `shape.display` | done | `prop(name="Code", description=..., order=1, group=ex.Identity, display_rank=1)` | `test_shapes_metadata.py` |
| `shape.lists` | done | `Ordered[str] = prop(ex.keyword)` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.paths` | done | `prop("^ex:knows/ex:name")`, `prop([ex.a, ex.b])`, `prop(paths.one_or_more(ex.next))` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.inheritance` | done | `class Employee(Person): name: One[str] = prop(max_length=80)`; `legacy_id = disallowed()` | `corpus/other.py`, `test_shapes_metadata.py` |
| `shape.labels` | done | `price: One[int] = prop(ex.price, label="$price")` raises `ShapeError` | `corpus/other.py` |
| `shape.owned-refusals` | done | `Many[Node] = prop(ex.part, owned=True)` raises `ShapeError` | `corpus/other.py` |
| `select.fields` | done | `Person.select(Person.name, Person.friends.name)` | `corpus/select.py` |
| `select.object` | done | `Person.select(title=Person.name)` | `corpus/select.py` |
| `select.subselect` | done | `Person.select(Person.friends.select(Person.name, Person.hobby))` | `corpus/select.py` |
| `select.class-relation` | done | `Article.topics.as_(Topic).name` | `corpus/select.py` |
| `select.all` | done | `Person.select_all()`, `Person.friends.select_all()` | `corpus/select.py` |
| `select.inline-filter` | done | `Person.friends.where(Person.name == "Moa").hobby` | `corpus/select.py` |
| `select.size` | done | `Person.select(Person.friends.size())` | `corpus/select.py` |
| `select.nested-paging` | done | `Person.friends.select(Person.name).order_by(Person.name).limit(3)` | `corpus/select.py` |
| `select.cast` | done | `Person.pets.as_(Dog).guard_dog_level` | `corpus/select.py` |
| `select.type` | done | `Person.types()`, `Person.friends.types()` | `corpus/select.py` |
| `select.preload` | done | `Person.best_friend.preload(PersonCard)`, `.preload(Person.best_friend, PersonCard)` | `corpus/select.py` |
| `select.target` | done | `.for_id(node)`, `.for_ids([...])`, `.for_all()`, `.one()` | `corpus/select.py` |
| `select.paging` | done | `.limit(10).offset(20)` | `corpus/select.py` |
| `select.sort` | done | `.order_by(Person.hobby, Person.name, descending=True)` | `corpus/select.py` |
| `select.minus` | done | `.exclude(Employee)`, `.exclude(Person.hobby == "Go")`, `.exclude(Person.hobby, Person.friends)` | `corpus/select.py` |
| `select.graphs` | done | `.from_graphs("urn:graph:a", graphs.default)` | `corpus/select.py` |
| `select.builder` | done | `shape_by_iri(iri).select("name", "bestFriend.name")` | `corpus/select.py` |
| `select.combinations` | done | the parts above together | `corpus/select.py` |
| `select.list-refusals` | done | `Article.keywords == "x"` raises `QueryError`, and is a type error | `corpus/select.py` |
| `transactions` | done | `.in_transaction("t-1")`, as the last step | `corpus/other.py` |
| `where.equals` | done | `Person.name == "Moa"`, `Person.best_friend == node`, `Person.id == node` | `corpus/where.py` |
| `where.implicit-some` | done | `Person.nick_names == "Sem"`, `Person.friends.name == "Moa"`, `Person.friends == node` | `corpus/where.py` |
| `where.compare` | done | `!=`, `<`, `<=`, `>`, `>=` | `corpus/where.py` |
| `where.one-of` | done | `.in_([...])`, `.not_in([...])` | `corpus/where.py` |
| `where.logic` | done | `&`, `\|`, `~` | `corpus/where.py` |
| `where.quantifiers` | done | `Person.friends.any(Person.name == "Moa")`, `.all(...)`, `.none(...)` | `corpus/where.py` |
| `where.quantifier-nesting` | done | `Person.friends.any(Person.friends.none(Person.name == "Moa"))` | `corpus/where.py` |
| `where.quantifier-logic` | done | `(Person.name == "Moa") & Person.friends.any(...)`, in either order | `corpus/where.py` |
| `where.cast` | done | `Person.pets.as_(Dog).any(Dog.guard_dog_level > 2)` | `corpus/where.py` |
| `where.existence` | done | `.is_defined()`, `.is_missing()` | `corpus/where.py` |
| `where.terms` | done | `Person.id.is_iri()`, `Person.id.is_blank()` | `corpus/where.py` |
| `where.size` | done | `Person.friends.size() >= 2` | `corpus/where.py` |
| `where.special-labels` | done | `Person.label == "Moa"`, `Person.type == node` | `corpus/where.py` |
| `context` | done | `context("user")` wherever a node goes, `context("user")[Person.name]`, `set_context("user", node)` | `corpus/other.py` |
| `expr.arithmetic` | done | `+ - * /`, `** 2`, `abs()`, `.round()`, `.ceil()`, `.floor()` | `corpus/expressions.py` |
| `expr.compare` | done | `Person.select(is_moa=Person.name == "Moa")` | `corpus/expressions.py` |
| `expr.string` | done | `+`, `.concat()`, `.contains()`, `.startswith()`, `.endswith()`, `.matches()`, `.replace()`, `.substr()`, `.before()`, `.after()`, `.upper()`, `.lower()`, `.length()`, `.encode_for_uri()` | `corpus/expressions.py` |
| `expr.date` | done | `Person.birth_date.year`, `.month`, `.day`, `.hour`, `.minute`, `.second`, `.timezone`, `.tz` | `corpus/expressions.py` |
| `expr.null` | done | `.default("none")`, `.is_defined()`, `.is_missing()` | `corpus/expressions.py` |
| `expr.type` | done | `.to_str()`, `.to_iri()`, `.is_iri()`, `.is_blank()`, `.is_literal()`, `.is_numeric()`, `.lang()`, `.datatype()` | `corpus/expressions.py` |
| `expr.hash` | done | `.md5()`, `.sha256()`, `.sha512()` | `corpus/expressions.py` |
| `expr.functions` | done | `fn.now()`, `fn.concat()`, `fn.coalesce()`, `fn.if_else()`, `fn.count()` | `corpus/expressions.py` |
| `expr.aggregates` | done | `.min()`, `.max()`, `.count_distinct()` | `corpus/expressions.py` |
| `expr.fields` | done | `Person.select(length=Person.name.length())` | `corpus/expressions.py` |
| `expr.where` | done | `.where(Person.name.length() > 5)` | `corpus/expressions.py` |
| `values.numbers` | done | `int`, `float`, `Decimal` | `corpus/mutations.py` |
| `values.strings` | done | `str` | `corpus/mutations.py` |
| `values.dates` | done | aware `datetime`, `date`; `xsd.time` as text | `corpus/mutations.py` |
| `values.booleans` | done | `bool`; `Person.is_real_person == True`, or `.is_(True)` | `corpus/mutations.py` |
| `create` | done | `Person.create(name="Moa", id=...)`, `.with_id(...)` | `corpus/mutations.py` |
| `create.nested` | done | `Person.create(friends=[Person(name="Jinx"), node])` | `corpus/mutations.py` |
| `mutation.lists` | done | `Article.update(keywords=["a", "b"])`; `rdf_list([...])` for a list built by hand | `corpus/mutations.py` |
| `update` | done | `Person.update(hobby="Go").for_id(node)`; `None` or `UNSET` clears | `corpus/mutations.py` |
| `update.set-change` | done | `Person.update(friends=change(add=[...], remove=[...]))` | `corpus/mutations.py` |
| `update.expression` | done | `Metric.update(count=Metric.count + 1)` | `corpus/mutations.py` |
| `update.bulk` | done | `.where(condition)`, `.for_all()` | `corpus/mutations.py` |
| `upsert` | done | `Person.upsert(name="Moa").for_id(node)` | `corpus/mutations.py` |
| `delete` | done | `Person.delete(node, ...)`, `Person.delete_where(condition)`, `Person.delete_all()` | `corpus/mutations.py` |
| `delete.shapeless` | done | `Shape.delete(node, ...)`, `Shape.delete_where(condition)`, `Shape.delete_all()` | `corpus/mutations.py` |
| `validation` | done | a `ValidationError` with every problem, on `create()`, `update()` and `upsert()` | `corpus/mutations.py` |
| `validation.patterns` | done | `prop(..., pattern=r"^\d+$", pattern_flags="i")`, with the meaning JavaScript gives it | `corpus/mutations.py` |
| `count` | done | `Person.select().where(...).count()` | `corpus/other.py` |
| `ask` | done | `Person.exists(node)`, `Shape.exists(node)`, `Person.select().where(...).exists()` | `corpus/other.py` |
| `group-by` | done | `.group_by("hobby").having(fn.count() > 1).order_by("n", descending=True)` | `corpus/fields.py` |
| `group-by.refusals` | done | `QueryError`, when the query is written | `corpus/fields.py` |
| `triples` | done | `Triples.for_node(node).with_predicate(rdf.type)`, `Triples.to_node(node)`, `Triples.for_predicate(...)` | `corpus/other.py` |
| `triples.terms` | done | `Triples.to_node([a, b]).from_graphs(...).which_exist()` | `corpus/other.py` |
| `graph-queries` | done | `DraftGraph.create(id=...).with_content(turtle(...))`, `.update(...).for_id(...)`, `.replace_content()`, `.patch_content()`, `.delete()`; content also as `{"text": ..., "mediaType": ...}` | `corpus/other.py` |
| `fieldset` | done | `FieldSet(Person, Person.name, Person.friends.name)` | `corpus/fields.py` |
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
| `registry.target-class` | done | `Person.__shape__.target_class`, `shapes_for_class(ex.Person)` | `shapes_corpus/of_registry.py` |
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
| `shape-sync.all` | done | `sync_shapes(dataset)`, `plan_sync(dataset)`; the same in `linked.aio` with `await` | `shapes_corpus/of_sync.py` |
| `shape-sync.orphans` | done | `sync_shapes(dataset, orphans="owned_namespaces")`; `"all"` is refused without own shapes | `shapes_corpus/of_sync.py` |
| `shape-sync.failures` | done | errors of the dataset come through; `sync_shapes()` gathers them in an `ExceptionGroup` | `shapes_corpus/of_sync.py` |

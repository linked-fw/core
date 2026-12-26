# What this library can express

Every feature of the wire contract, version 1.11.0, and how it reads in PHP. `done` means that every case of
the feature gives the same text, byte for byte, or is refused where core refuses it.

## Shapes and queries

The tests are `tests/Corpus/cases/<feature>.php` and `tests/Corpus/refused/<feature>.php`. The features of shapes
are tested by `tests/Contract/ShapesTest.php`, which compares the metadata of the fixtures in `tests/Fixtures` with the
contract.

One case is not expressible: `select.size/label`. Core has a second way to name a count, whose name is not written to
the JSON. Two cases that core refuses are written here, as the contract asks: a condition on related nodes may come second
in `and()` and `or()`.

| Feature | Status | In PHP | Tests |
| --- | --- | --- | --- |
| shape.iri | done | `#[LinkedShape(name: 'PressRelease', package: '…')]`; packages: `Package::register('acme', namespace: 'Acme\Shapes')` | [cases](tests/Corpus/cases/shape.iri.php), [metadata](tests/Contract/ShapesTest.php) |
| shape.options | done | `#[LinkedShape(targetClass: Shop::Book, description: '…', dependent: true, closed: true)]` | [metadata](tests/Contract/ShapesTest.php) |
| shape.cardinality | done | `string $x` is required, `?string $x` optional, `array $x` many; `required:`, `minCount:`, `maxCount:` | [metadata](tests/Contract/ShapesTest.php) |
| shape.literal | done | `#[LiteralProperty(path: Shop::pages)] public ?int $pages;` says `xsd:integer`; `datatype: Xsd::decimal` says otherwise. A `string` has no datatype unless it is given | [metadata](tests/Contract/ShapesTest.php) |
| shape.relation | done | `#[ObjectProperty(path: Shop::author)] public Author $author;`, `#[ObjectProperty(path: Shop::chapters, shape: Chapter::class)] public array $chapters;`, `class: Shop::Genre` | [metadata](tests/Contract/ShapesTest.php) |
| shape.node-kind | done | `nodeKind: Shacl::IRI`, `nodeKind: [Shacl::IRI, Shacl::Literal]` | [metadata](tests/Contract/ShapesTest.php) |
| shape.owned | done | `contains: true`; `#[LinkedShape(dependent: true)]` | [metadata](tests/Contract/ShapesTest.php) |
| shape.constraints | done | `pattern:` (a JavaScript pattern, written plainly), `minLength:`, `minInclusive:`, `in:` (or a backed enum as the type), `hasValue:`, `lessThan:`, … | [metadata](tests/Contract/ShapesTest.php) |
| shape.display | done | `name:`, `description:`, `order:`, `group:`, `displayRank:`, `displayHidden:`, `sortBy:` | [metadata](tests/Contract/ShapesTest.php) |
| shape.lists | done | `#[LiteralProperty(path: Shop::keywords, list: true)] public array $keywords;`; `#[ObjectProperty]` for nodes, `#[LinkedProperty]` for both | [refused](tests/Corpus/refused/shape.lists.php), [metadata](tests/Contract/ShapesTest.php) |
| shape.paths | done | `path: '^ex:parent/ex:name'`, `path: ['alt' => [Shop::name, Shop::title]]` | [refused](tests/Corpus/refused/shape.paths.php), [metadata](tests/Contract/ShapesTest.php) |
| shape.inheritance | done | `class Employee extends Person`, with redeclared properties that may only narrow, and `#[DisallowProperty]` | [refused](tests/Corpus/refused/shape.inheritance.php), [metadata](tests/Contract/ShapesTest.php) |
| shape.labels | done | refused with a `ShapeException`; `label:` gives another name | [refused](tests/Corpus/refused/shape.labels.php) |
| shape.owned-refusals | done | refused with a `ShapeException` | [refused](tests/Corpus/refused/shape.owned-refusals.php) |
| select.fields | done | `Person::select(fn($p) => [$p->name, $p->friends->name])` | [cases](tests/Corpus/cases/select.fields.php) |
| select.object | done | `Person::select(fn($p) => ['title' => $p->name])` | [cases](tests/Corpus/cases/select.object.php) |
| select.subselect | done | `$p->friends->select(fn($f) => [$f->name])` | [cases](tests/Corpus/cases/select.subselect.php), [refused](tests/Corpus/refused/select.subselect.php) |
| select.class-relation | done | `$a->topics->as(Topic::class)->name` | [cases](tests/Corpus/cases/select.class-relation.php), [refused](tests/Corpus/refused/select.class-relation.php) |
| select.all | done | `Person::selectAll()`, `$p->friends->selectAll()` | [cases](tests/Corpus/cases/select.all.php) |
| select.inline-filter | done | `$p->friends->where(fn($f) => $f->name->equals('Moa'))->name` | [cases](tests/Corpus/cases/select.inline-filter.php), [refused](tests/Corpus/refused/select.inline-filter.php) |
| select.match | done | `Article::match(fn($a) => $a->author->equals($p))->select(fn($a) => $a->title)` | [cases](tests/Corpus/cases/select.match.php), [refused](tests/Corpus/refused/select.match.php) |
| select.shared-nodes | done | `[$p->friends->hobby->sharedAs('h'), $p->hobby->sharedAs('h')]`, `->sharedWith($path)`, `'friends.hobby as h'` in a list of labels | [cases](tests/Corpus/cases/select.shared-nodes.php), [refused](tests/Corpus/refused/select.shared-nodes.php) |
| select.size | done | `$p->friends->size()` | [cases](tests/Corpus/cases/select.size.php) |
| select.nested-paging | done | `$p->friends->select(fn($f) => $f->name)->orderBy(fn($f) => $f->name)->limit(3)` | [cases](tests/Corpus/cases/select.nested-paging.php), [refused](tests/Corpus/refused/select.nested-paging.php) |
| select.cast | done | `$p->pets->as(Dog::class)->guardDogLevel` | [cases](tests/Corpus/cases/select.cast.php) |
| select.type | done | `$p->type()` | [cases](tests/Corpus/cases/select.type.php) |
| select.preload | done | `$p->friends->preloadFor(PersonCard::class)`, `->preload('friends', PersonCard::class)` | [cases](tests/Corpus/cases/select.preload.php) |
| select.target | done | `->for($node)`, `->forAll([$a, $b])`, `->one()` | [cases](tests/Corpus/cases/select.target.php), [refused](tests/Corpus/refused/select.target.php) |
| select.paging | done | `->limit(10)->offset(20)` | [cases](tests/Corpus/cases/select.paging.php), [refused](tests/Corpus/refused/select.paging.php) |
| select.sort | done | `->orderBy(fn($p) => $p->name, 'DESC')`, `->orderBy(fn($p) => [$p->hobby->lcase(), $p->name])` | [cases](tests/Corpus/cases/select.sort.php), [refused](tests/Corpus/refused/select.sort.php) |
| select.minus | done | `->minus(Employee::class)`, `->minus(fn($p) => $p->hobby->equals('Chess'))` | [cases](tests/Corpus/cases/select.minus.php), [refused](tests/Corpus/refused/select.minus.php) |
| select.graphs | done | `->from('urn:graph:a', Graphs::default)` | [cases](tests/Corpus/cases/select.graphs.php), [refused](tests/Corpus/refused/select.graphs.php) |
| select.builder | done | `Select::of(Person::class)->select(…)`, `Select::of(Shapes::byIri($iri))` | [cases](tests/Corpus/cases/select.builder.php), [refused](tests/Corpus/refused/select.builder.php) |
| select.combinations | done | any of these together | [cases](tests/Corpus/cases/select.combinations.php) |
| select.list-refusals | done | refused with a `QueryException` | [refused](tests/Corpus/refused/select.list-refusals.php) |
| transactions | done | `$query->inTransaction($id)`, as the last step | [cases](tests/Corpus/cases/transactions.php), [refused](tests/Corpus/refused/transactions.php) |
| where.equals | done | `->where(fn($p) => $p->name->equals('Moa'))` | [cases](tests/Corpus/cases/where.equals.php), [refused](tests/Corpus/refused/where.equals.php) |
| where.implicit-some | done | `->where(fn($p) => $p->friends->name->equals('Moa'))` | [cases](tests/Corpus/cases/where.implicit-some.php) |
| where.compare | done | `$p->birthDate->lt($date)`, `->gte(…)` | [cases](tests/Corpus/cases/where.compare.php) |
| where.one-of | done | `$p->hobby->oneOf(['Chess', 'Go'])`, `->notOneOf([…])` | [cases](tests/Corpus/cases/where.one-of.php) |
| where.logic | done | `$a->and($b)`, `->or(…)`, `->not()`; every `->where(…)` adds a condition | [cases](tests/Corpus/cases/where.logic.php), [refused](tests/Corpus/refused/where.logic.php) |
| where.quantifiers | done | `$p->friends->some(fn($f) => …)`, `->every(…)`, `->none(…)` | [cases](tests/Corpus/cases/where.quantifiers.php), [refused](tests/Corpus/refused/where.quantifiers.php) |
| where.quantifier-bare | done | `$p->friends->some()`, `$p->friends->where(…)->none()` | [cases](tests/Corpus/cases/where.quantifier-bare.php), [refused](tests/Corpus/refused/where.quantifier-bare.php) |
| where.outer | done | the argument of the closure around: `$p->friends->some(fn($f) => $f->hobby->equals($p->hobby))` | [cases](tests/Corpus/cases/where.outer.php), [refused](tests/Corpus/refused/where.outer.php) |
| where.node-path | done | `$p->bestFriend->equals($p->friends)` | [cases](tests/Corpus/cases/where.node-path.php) |
| where.match | done | `Article::match(fn($a) => $a->author->equals($p))->some()` | [cases](tests/Corpus/cases/where.match.php), [refused](tests/Corpus/refused/where.match.php) |
| where.quantifier-nesting | done | `$p->friends->some(fn($f) => $f->friends->none(fn($g) => …))` | [cases](tests/Corpus/cases/where.quantifier-nesting.php) |
| where.quantifier-logic | done | `$p->friends->some(…)->and($p->name->equals('Moa'))`: the quantifier comes first | [cases](tests/Corpus/cases/where.quantifier-logic.php), [refused](tests/Corpus/refused/where.quantifier-logic.php), [either order](tests/Corpus/either-order.php) |
| where.cast | done | `$p->pets->as(Dog::class)->some(fn($d) => $d->guardDogLevel->gt(2))` | [cases](tests/Corpus/cases/where.cast.php) |
| where.existence | done | `$p->hobby->isDefined()`, `->isNotDefined()` | [cases](tests/Corpus/cases/where.existence.php) |
| where.terms | done | `$p->isIri()`, `$p->bestFriend->isBlank()`, `$p->str()->startsWith('https://')` | [cases](tests/Corpus/cases/where.terms.php) |
| where.size | done | `$p->friends->size()->gt(2)` | [cases](tests/Corpus/cases/where.size.php), [refused](tests/Corpus/refused/where.size.php) |
| where.special-labels | done | `$p->label`, `$p->type`, `$m->count` | [cases](tests/Corpus/cases/where.special-labels.php) |
| context | done | `QueryContext::get('user', Person::class)`, set with `QueryContext::set('user', $node)`, or for one request with `QueryContext::with('user', $node, Person::class, $run)` | [cases](tests/Corpus/cases/context.php), [refused](tests/Corpus/refused/context.php) |
| expr.arithmetic | done | `$m->count->plus(1)->times(2)`, `->round()`, `->power(3)` | [cases](tests/Corpus/cases/expr.arithmetic.php), [refused](tests/Corpus/refused/expr.arithmetic.php) |
| expr.compare | done | `['isMoa' => $p->name->equals('Moa')]` | [cases](tests/Corpus/cases/expr.compare.php) |
| expr.string | done | `$p->name->concat('!')`, `->substr(1, 3)`, `->matches('^S', 'i')`, `->ucase()`, `->strlen()` | [cases](tests/Corpus/cases/expr.string.php), [refused](tests/Corpus/refused/expr.string.php) |
| expr.date | done | `$p->birthDate->year()` | [cases](tests/Corpus/cases/expr.date.php) |
| expr.null | done | `$p->hobby->defaultTo('none')` | [cases](tests/Corpus/cases/expr.null.php) |
| expr.type | done | `->str()`, `->isIri()`, `->lang()`, `->datatype()` | [cases](tests/Corpus/cases/expr.type.php) |
| expr.hash | done | `$p->name->sha256()` | [cases](tests/Corpus/cases/expr.hash.php) |
| expr.functions | done | `Expr::now()`, `Expr::concat(…)`, `Expr::firstDefined(…)`, `Expr::ifThen($condition, $a, $b)`, `Expr::count()` | [cases](tests/Corpus/cases/expr.functions.php), [refused](tests/Corpus/refused/expr.functions.php) |
| expr.aggregates | done | `$m->scores->max()`, `->min()`, `$p->hobby->countDistinct()` | [cases](tests/Corpus/cases/expr.aggregates.php) |
| expr.fields | done | `['len' => $p->name->strlen()]` | [cases](tests/Corpus/cases/expr.fields.php) |
| expr.where | done | `->where(fn($p) => $p->name->strlen()->gt(5))` | [cases](tests/Corpus/cases/expr.where.php) |
| values.numbers | done | `int` and `float`, written the way JavaScript does | [cases](tests/Corpus/cases/values.numbers.php) |
| values.strings | done | UTF-8 strings | [cases](tests/Corpus/cases/values.strings.php) |
| values.dates | done | any `DateTimeInterface`, written in UTC with milliseconds | [cases](tests/Corpus/cases/values.dates.php) |
| values.typed-literals | done | `new TypedLiteral('A-1', Field::code)`; a property says `public ?TypedLiteral $code` | [cases](tests/Corpus/cases/values.typed-literals.php), [refused](tests/Corpus/refused/values.typed-literals.php) |
| values.booleans | done | `true`, `false` | [cases](tests/Corpus/cases/values.booleans.php) |
| create | done | `Person::create(['name' => 'Moa', 'bestFriend' => new Node($iri)])`, `->withId($iri)` | [cases](tests/Corpus/cases/create.php), [refused](tests/Corpus/refused/create.php) |
| create.nested | done | `['bestFriend' => ['name' => 'Jinx']]`, `['pets' => [Dog::node(['guardDogLevel' => 3])]]` | [cases](tests/Corpus/cases/create.nested.php), [refused](tests/Corpus/refused/create.nested.php) |
| mutation.lists | done | `['keywords' => ['b', 'a']]`; `RdfList::of([…])` for a property that is not declared a list | [cases](tests/Corpus/cases/mutation.lists.php), [refused](tests/Corpus/refused/mutation.lists.php) |
| update | done | `Person::update(['hobby' => null])->for($node)` | [cases](tests/Corpus/cases/update.php), [refused](tests/Corpus/refused/update.php) |
| update.set-change | done | `['friends' => ['add' => $a, 'remove' => [$b]]]` | [cases](tests/Corpus/cases/update.set-change.php), [refused](tests/Corpus/refused/update.set-change.php) |
| update.expression | done | `Dog::update(fn($d) => ['guardDogLevel' => $d->guardDogLevel->plus(1)])` | [cases](tests/Corpus/cases/update.expression.php) |
| update.bulk | done | `Person::update([…])->where(fn($p) => $p->hobby->equals('Chess'))`, `->forAll()` | [cases](tests/Corpus/cases/update.bulk.php), [refused](tests/Corpus/refused/update.bulk.php) |
| upsert | done | `Person::upsert(['name' => 'Moa'])->for($node)` | [cases](tests/Corpus/cases/upsert.php), [refused](tests/Corpus/refused/upsert.php) |
| delete | done | `Person::delete([$a, $b])`, `Person::deleteWhere(fn($p) => …)`, `Person::deleteAll()` | [cases](tests/Corpus/cases/delete.php), [refused](tests/Corpus/refused/delete.php) |
| delete.shapeless | done | `Shape::delete($node)` | [cases](tests/Corpus/cases/delete.shapeless.php), [refused](tests/Corpus/refused/delete.shapeless.php) |
| validation | done | a `ValidationException` with every violation, as soon as the data is given | [cases](tests/Corpus/cases/validation.php), [refused](tests/Corpus/refused/validation.php) |
| validation.patterns | done | a `pattern:` means what it means in JavaScript, with the flags `i`, `m`, `s` and `u` | [cases](tests/Corpus/cases/validation.patterns.php), [refused](tests/Corpus/refused/validation.patterns.php) |
| count | done | `Person::count()`, `->count()`, `->toCount()` | [cases](tests/Corpus/cases/count.php), [refused](tests/Corpus/refused/count.php) |
| ask | done | `Person::exists($node)`, `->exists()`, `->toAsk()`, `AskQuery::forNode($node)` | [cases](tests/Corpus/cases/ask.php), [refused](tests/Corpus/refused/ask.php) |
| group-by | done | `->groupBy('hobby')->having('n', fn($n) => $n->gt(1))->orderBy('n', 'DESC')` | [cases](tests/Corpus/cases/group-by.php) |
| group-by.refusals | done | refused with a `QueryException` | [refused](tests/Corpus/refused/group-by.refusals.php) |
| triples | done | `Triples::forNode($node)`, `Triples::toNode($node)`, `DraftGraph::readContent($graph)` | [cases](tests/Corpus/cases/triples.php), [refused](tests/Corpus/refused/triples.php) |
| triples.terms | done | `Triples::toNode([$a, $b])->from($graph)->whichExist()` | [cases](tests/Corpus/cases/triples.terms.php), [refused](tests/Corpus/refused/triples.terms.php) |
| graph-queries | done | `OntologyGraph::update(['version' => '1.1.0'])->for($graph)->replaceContent(Content::turtle($text))` | [cases](tests/Corpus/cases/graph-queries.php), [refused](tests/Corpus/refused/graph-queries.php) |
| fieldset | done | `FieldSet::for(Person::class, ['name', 'friends' => ['name']])` | [cases](tests/Corpus/cases/fieldset.php), [refused](tests/Corpus/refused/fieldset.php) |
| fieldset.all | done | `FieldSet::all(Person::class, depth: 2)` | [cases](tests/Corpus/cases/fieldset.all.php), [refused](tests/Corpus/refused/fieldset.all.php) |
| fieldset.compose | done | `$set->add([…])`, `->remove([…])`, `->pick([…])`, `->select(…)`, `FieldSet::merge([$a, $b])` | [cases](tests/Corpus/cases/fieldset.compose.php), [refused](tests/Corpus/refused/fieldset.compose.php) |
| extensions.calls | done | a method of the extension: `$b->during->overlaps(new Span('1..5'))` | [cases](tests/Corpus/cases/extensions.calls.php), [refused](tests/Corpus/refused/extensions.calls.php) |
| extensions.register | done | `QueryExtensions::register(new QueryExtension('span', functions: […], aggregates: […], datatypes: […]))` | [refused](tests/Corpus/refused/extensions.register.php) |
| fixtures.queries | done | the queries of core's tests | [cases](tests/Corpus/cases/fixtures.queries.php) |
| fixtures.counts | done | the counts of core's tests | [cases](tests/Corpus/cases/fixtures.counts.php) |
| fixtures.asks | done | the asks of core's tests | [cases](tests/Corpus/cases/fixtures.asks.php) |

## The registry, Turtle, hashes and syncs

The tests are `tests/Corpus/shapes/<feature>.php`, run by `tests/Corpus/ShapesLayerTest.php`. `ShapeTurtle`, `ShapeHash`,
`ShapeSync` and `OrphanScope` are in the namespace `Linked\Shacl`.

| Feature | Status | In PHP | Tests |
| --- | --- | --- | --- |
| registry.lookup | done | `Shapes::register(Person::class)`, `Shapes::discover($directory, 'Acme\Shapes')`; `Shapes::all()`, `Shapes::byIri('https://…')` | [cases](tests/Corpus/shapes/registry.lookup.php) |
| registry.inheritance | done | `Shapes::extending(Entry::class)`, `$shape->superShapes()`, `$shape->isSubShapeOf($other)` | [cases](tests/Corpus/shapes/registry.inheritance.php) |
| registry.target-class | done | `$shape->targetClass`, `Shapes::describing(Shop::Book)` | [cases](tests/Corpus/shapes/registry.target-class.php) |
| registry.properties | done | `$shape->properties`, `$shape->propertiesOfLineage()`, `$shape->allProperties()`, `$shape->property('name')`, `$shape->ownProperty('name')` | [cases](tests/Corpus/shapes/registry.properties.php) |
| registry.packages | done | `Shapes::packages()`, `Shapes::ofPackage('acme')` | [cases](tests/Corpus/shapes/registry.packages.php) |
| turtle.shapes | done | `ShapeTurtle::of([Person::class])` | [cases](tests/Corpus/shapes/turtle.shapes.php) |
| turtle.options | done | `ShapeTurtle::of($shapes, ['ex' => 'https://…'], ownNamespace: 'https://…')`; shapes as data: `Shacl\NodeShape::node(['id' => '…', 'properties' => […]])` | [cases](tests/Corpus/shapes/turtle.options.php) |
| turtle.single-owner | done | `ShapeTurtle::ofSingleOwners([Section::class])` | [cases](tests/Corpus/shapes/turtle.single-owner.php) |
| turtle.packages | done | `ShapeTurtle::ofPackage('acme')` | [cases](tests/Corpus/shapes/turtle.packages.php) |
| shape-hash.values | done | `ShapeHash::of(Shacl\NodeShape::node(['id' => '…', …]))` | [cases](tests/Corpus/shapes/shape-hash.values.php) |
| shape-hash.shapes | done | `ShapeHash::of(Person::class)` | [cases](tests/Corpus/shapes/shape-hash.shapes.php) |
| shape-sync.data | done | `ShapeSync::one(Person::class, force: true)` | [cases](tests/Corpus/shapes/shape-sync.data.php) |
| shape-sync.one | done | `ShapeSync::one(Person::class)`, `ShapeSync::one('https://…/shape/acme/Person', $dataset)` | [cases](tests/Corpus/shapes/shape-sync.one.php) |
| shape-sync.all | done | `foreach (ShapeSync::all() as $task) { $task->run(); }` | [cases](tests/Corpus/shapes/shape-sync.all.php) |
| shape-sync.orphans | done | `ShapeSync::all(orphans: OrphanScope::OwnedNamespaces)` | [cases](tests/Corpus/shapes/shape-sync.orphans.php) |
| shape-sync.failures | done | exceptions, those of the dataset as they are | [cases](tests/Corpus/shapes/shape-sync.failures.php) |

## Vocabularies, answers, stores, routing, configuration, Turtle files, syncs and catalogs

`done` means that every case gives what core gives. The few that differ on purpose are in [the report](docs/report.md).

| Feature | Status | In PHP | Tests |
| --- | --- | --- | --- |
| ontologies.names | done | nothing generates an enum from Turtle; a name with a character that PHP does not have gets `_`, and `class` is `class_` | [Ontologies](tests/Contract/OntologiesTest.php) |
| ontologies.register | done | `Package::register(…)->registerOntologies([Shop::class])`, `Package::getRegisteredOntologies()`, `Package::suggestedPrefixes()` | [Ontologies](tests/Contract/OntologiesTest.php) |
| prefixes.load | done | `Prefix::load(['shop' => Shop::NS])`, `Prefix::add('shop', Shop::NS)` | [Ontologies](tests/Contract/OntologiesTest.php) |
| prefixes.expand | done | `Prefix::toFull('shop:Book')` | [Ontologies](tests/Contract/OntologiesTest.php) |
| prefixes.compact | done | `Prefix::toPrefixed($iri)`, `Prefix::toPrefixedIfPossible($iri)` | [Ontologies](tests/Contract/OntologiesTest.php) |
| results.fields | done | `->exec()` gives rows: `$row->id`, `$row->title` | [Answers](tests/Contract/ResultsTest.php) |
| results.labels | done | `$row->name`, `$row->{'other label'}` | [Answers](tests/Contract/ResultsTest.php) |
| results.nested | done | `$row->author->name`, `$row->chapters[0]->title` | [Answers](tests/Contract/ResultsTest.php) |
| results.conditions | done | as in core; what a missing value means is in the [README](README.md) | [Answers](tests/Contract/ResultsTest.php) |
| results.outer | done | as in core | [Answers](tests/Contract/ResultsTest.php) |
| results.match | done | `$row->others`, or the name of the shape: `$row->Article` | [Answers](tests/Contract/ResultsTest.php) |
| results.shared-nodes | done | as in core | [Answers](tests/Contract/ResultsTest.php) |
| results.rows | done | a list of rows; with `for()` and `one()` a row or `null` | [Answers](tests/Contract/ResultsTest.php) |
| results.grouped | done | rows without an `id` | [Answers](tests/Contract/ResultsTest.php) |
| results.min-max | done | `$row->low`, `null` without values; of a decimal a `float` | [Answers](tests/Contract/ResultsTest.php) |
| results.scalars | done | `->count()` is an `int`, `->exists()` a `bool` | [Answers](tests/Contract/ResultsTest.php) |
| results.writes | done | a row of a create, an update and an upsert; a `DeleteResult` | [Answers](tests/Contract/ResultsTest.php) |
| results.lenient | done | as in core | [Answers](tests/Contract/ResultsTest.php) |
| results.misfits | done | a `ResultException` that names the field | [Answers](tests/Contract/ResultsTest.php) |
| store.methods | done | `new RemoteDataset($url)` | [A data server](tests/Contract/StoreTest.php) |
| store.features | done | sent; the refusal of a server is a `RemoteDatasetException` with its words | [A data server](tests/Contract/StoreTest.php) |
| store.graphs | done | a `GraphQueryException` when the server refuses one | [A data server](tests/Contract/StoreTest.php) |
| store.contexts | done | `QueryContext::set('user', $node)`: `RemoteDataset` puts in the node when it sends | [A data server](tests/Contract/StoreTest.php) |
| store.config | done | `new RemoteDataset($url, $token)`, `RemoteDataset::fromOptions(['url' => …])` | [A data server](tests/Contract/StoreTest.php) |
| store.ping | done | `$dataset->init()`, `$dataset->info()` | [A data server](tests/Contract/StoreTest.php) |
| store.answers | done | exceptions below `RemoteDatasetException` | [A data server](tests/Contract/StoreTest.php) |
| store.transactions | done | `LinkedStorage::transaction(…)` | [A data server](tests/Contract/StoreTest.php) |
| store.user-token | done | `new RemoteDataset($url, headers: fn($method, $url) => […])` | [A data server](tests/Contract/StoreTest.php) |
| routing.shapes | done | `LinkedStorage::setDefaultDataset($a)`, `LinkedStorage::setDatasetForShapes($b, [Customer::class])` | [Routing](tests/Contract/RoutingTest.php) |
| routing.shapeless | done | `Shape::exists($node)`, `Shape::delete($node)->exec($dataset)` | [Routing](tests/Contract/RoutingTest.php) |
| routing.features | done | `Dataset::supports()`; a `QueryException` before anything is sent | [Routing](tests/Contract/RoutingTest.php) |
| routing.ask | done | as in core | [Routing](tests/Contract/RoutingTest.php) |
| routing.count | done | as in core | [Routing](tests/Contract/RoutingTest.php) |
| routing.triples | done | `Triples::toNode($node)->exec()` | [Routing](tests/Contract/RoutingTest.php) |
| routing.graphs | done | a `GraphDataset` | [Routing](tests/Contract/RoutingTest.php) |
| routing.transactions | done | `LinkedStorage::transaction(fn($transaction) => …->exec($transaction))`, `LinkedStorage::begin()` | [Routing](tests/Contract/RoutingTest.php) |
| config.file | done | `DatasetsConfig::fromFile($path)->loadStores()` | [Configuration](tests/Contract/ConfigTest.php) |
| config.variables | done | the environment, or `DatasetsConfig::parse($json, ['NAME' => …])` | [Configuration](tests/Contract/ConfigTest.php) |
| config.refused | done | a `DatasetsConfigException` | [Configuration](tests/Contract/ConfigTest.php) |
| config.graph-targets | done | `LINKED_SHAPE_GRAPH` and `LINKED_ONTOLOGY_GRAPH`, or `GraphTargets::set(new GraphTargets(shapeGraph: 'https://…'))` | [Configuration](tests/Contract/ConfigTest.php) |
| turtle.data | done | the files of `#[Ontology(data: ['../data/shop.ttl'])]`, read with `pietercolpaert/hardf` when ontologies are synced | [Turtle](tests/Contract/TurtleTest.php) |
| turtle.blank-nodes | done | the same; they are numbered in the order of the text | [Turtle](tests/Contract/TurtleTest.php) |
| turtle.other | done | the same; a graph in braces is refused, for it is TriG and not Turtle | [Turtle](tests/Contract/TurtleTest.php) |
| turtle.refused | done | the package is not synced, and a warning says why | [Turtle](tests/Contract/TurtleTest.php) |
| ontology-sync.package | done | `OntologyGraphs::sync($dataset, packages: ['acme'], force: true)` | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.orphans | done | `OntologyGraphs::sync($dataset, dropOrphans: true)` | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.shared | done | `LINKED_ONTOLOGY_GRAPH=https://…` | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.default | done | a `ShapeException` | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.other-modes | done | a warning | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.probe | done | done by itself, once for a dataset; a `DatasetWithRoot` says where its graphs go | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| ontology-sync.failures | done | exceptions, those of the dataset as they are; a `GraphQueryException` for one that takes no queries on graphs | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| shape-graphs.package | done | `ShapeGraphs::sync($dataset, dropOrphans: true)` | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| shape-graphs.app | done | `ShapeGraphs::sync($dataset, appGraph: 'https://…', appPackage: 'my-app')` | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| shape-graphs.shared | done | `LINKED_SHAPE_GRAPH=https://…` | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| shape-graphs.default | done | `LINKED_SHAPE_GRAPH=default`; a dataset that is no `GraphDataset` gets it too | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| shape-graphs.failures | done | exceptions, those of the dataset as they are | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| routed-sync.ontologies | done | `OntologyGraphs::syncRouted()` | [Syncs](tests/Contract/OntologyGraphsTest.php) |
| routed-sync.shapes | done | `ShapeGraphs::syncRouted()` | [Syncs](tests/Contract/ShapeGraphsTest.php) |
| catalogs.contents | done | `ShapeCatalog::from($shapes)->get($iri)`; there is no scope to register in | [Catalogs](tests/Contract/CatalogsTest.php) |
| catalogs.queries | done | `Select::of($catalog->get($iri))` | [Catalogs](tests/Contract/CatalogsTest.php) |
| catalogs.kept | done | a catalog is a value; none is active | [Catalogs](tests/Contract/CatalogsTest.php) |
| catalogs.decode | done | nothing here reads the JSON of a query | [Catalogs](tests/Contract/CatalogsTest.php) |
| catalogs.routing | done | that of the shape with the same IRI, or of the nearest one it extends | [Catalogs](tests/Contract/CatalogsTest.php) |

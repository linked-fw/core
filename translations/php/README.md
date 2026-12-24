# linked-fw/core for PHP

Declare the shapes of your RDF data as PHP classes, and read and write that data with typed queries. A query becomes
DSL-JSON, the format that [`@_linked/core`](https://github.com/linked-fw/core) uses between client, server and store:
the same bytes, from every language.

```php
// examples/bookshop/run.php
$rows = Book::select(fn($b) => [
    $b->title,
    $b->price,
    $b->published,
    $b->author->name,
    $b->chapters->select(fn($c) => $c->title),
])
    ->where(fn($b) => $b->genre->equals(Shop::Travel)->and($b->price->lte(20)))
    ->orderBy(fn($b) => $b->title)
    ->limit(10)
    ->exec();
```

- [Install](#install)
- [An application](#an-application): vocabulary, shapes, stores
- [Shapes](#shapes)
- [Selecting](#selecting)
- [Answers](#answers)
- [Creating, updating, deleting](#creating-updating-deleting)
- [Stores](#stores): routing, the configuration file, transactions, workers, tests
- [Contexts, field sets, names known at run time](#contexts-field-sets-names-known-at-run-time)
- [Shape catalogs](#shape-catalogs)
- [Graphs and triples](#graphs-and-triples)
- [The shapes themselves: list, print, sync](#the-shapes-themselves-list-print-sync)
- [PHPStan and editors](#phpstan-and-editors)

[FEATURES.md](FEATURES.md) lists every feature of the format and how it reads here. All code below is run by the tests.

## Install

PHP 8.2 or later. To reach a data server it needs `ext-curl`, or an HTTP client of yours; nothing else. The package is not
on Packagist yet. Until it is, use a [path repository](https://getcomposer.org/doc/05-repositories.md#path) that points to
this folder:

```bash
composer config repositories.linked path ../core/translations/php
composer require linked-fw/core:@dev
```

## An application

[`examples/bookshop`](examples/bookshop) is one that runs. It starts with the **vocabulary**, an enum with a case for each
term:

```php
// examples/bookshop/src/Shop.php
#[Ontology(suggestedPrefix: 'shop')]
enum Shop: string implements Term
{
    use Terms;

    public const NS = 'https://bookshop.example/ont/';

    // Classes
    case Author = self::NS . 'Author';
    case Book = self::NS . 'Book';
```

`Shop::title` goes wherever a node goes: in the attributes of a shape, in a condition, in data. `Shop::ns('other')` is a
term that has no case. RDF, RDFS, OWL, XSD, SHACL, PROV and the service description are there already, in
`Linked\Ontology`. PHP keeps one name for itself: a term `class` is `class_`.

A **shape** is a class, in a file of its own. Its properties say what its nodes look like and what is allowed:

```php
// examples/bookshop/src/Shapes/Book.php
#[LinkedShape(targetClass: Shop::Book, description: 'A book the shop sells')]
final class Book extends Shape
{
    /** The type says that there is one, and that it is required. */
    #[LiteralProperty(path: Shop::title, minLength: 1, maxLength: 120)]
    public string $title;

    #[LiteralProperty(path: Shop::isbn, pattern: '^97[89][0-9]{10}$')]
    public string $isbn;

    #[LiteralProperty(path: Shop::price, datatype: Xsd::decimal, minExclusive: 0, maxInclusive: 500)]
    public ?float $price;

    #[LiteralProperty(path: Shop::published, datatype: Xsd::date)]
    public ?\DateTimeImmutable $published;

    #[ObjectProperty(path: Shop::author)]
    public Author $author;

    #[ObjectProperty(path: Shop::genre, class: Shop::Genre, in: [Shop::Fiction, Shop::Poetry, Shop::Travel])]
    public ?Node $genre;

    /**
     * They belong to the book, and go when it goes.
     *
     * @var list<Chapter>
     */
    #[ObjectProperty(path: Shop::chapters, shape: Chapter::class, contains: true, maxCount: 100)]
    public array $chapters;
}
```

At **start-up** the application says what there is and where it is kept. Here customers have a store of their own:

```php
// examples/bookshop/bootstrap.php
// What there is: the package with its ontology, and every shape in the folder.
Package::register('bookshop', namespace: 'Bookshop')->registerOntologies([Shop::class]);
Shapes::discover(__DIR__ . '/src/Shapes', namespace: 'Bookshop\Shapes');

// Where it is kept: books and authors in one store, customers in another.
$stores = DatasetsConfig::fromFile(__DIR__ . '/datasets.json')->loadStores();
LinkedStorage::setDefaultDataset($stores['books']);
LinkedStorage::setDatasetForShapes($stores['customers'], Customer::class);
```

From then on a query finds its store by its shape. `->toJson()` shows what is sent:

```php
use Bookshop\Shapes\{Author, Book, Chapter, Customer};
use Bookshop\Shop;

echo Book::select(fn($b) => [$b->title, $b->author->name])->where(fn($b) => $b->price->lte(20))->toJson();
```

```json
{
  "v": "1.10",
  "shape": "https://linked.cm/shape/bookshop/Book",
  "fields": ["title", "author.name"],
  "where": {"price": {"<=": 20}}
}
```

## Shapes

A shape extends `Shape` and is never instantiated. Two attributes declare a property, as in TypeScript core:
`#[LiteralProperty]` for values and `#[ObjectProperty]` for nodes. (`#[LinkedProperty]` is for a property that can be
either.) The PHP type says much of the rest:

| Type | Means |
| --- | --- |
| `string $x` | one, and required: the type has no `?` |
| `?int $x`, `?float`, `?bool`, `?\DateTimeImmutable` | at most one, of that datatype |
| `?Author $x` | at most one node, of that shape |
| `?Node $x` | at most one node, of no shape in particular |
| `?Genre $x`, a backed enum | one of its values |
| `array $x` | any number; `shape:` or `datatype:` says of what |

A `string` gives the shape no datatype, as in core, so that both store the same shape; for `xsd:string`, write
`datatype: Xsd::string`.

What the attribute says wins over the type. Its options are core's: `required`, `minCount`, `maxCount`, `minLength`,
`maxLength`, `pattern`, `minInclusive`, `maxInclusive`, `minExclusive`, `maxExclusive`, `in`, `nodeKind`, `class`, `hasValue`,
`equals`, `disjoint`, `lessThan`, `lessThanOrEquals`, `defaultValue`, and those for display. `list: true` makes the value one ordered
`rdf:List`, and `contains: true` makes the values part of the node. Every shape also has `label` and `type`.

A `path` is a term, a full IRI, or a property path: `'^<' . Shop::NS . 'author>'` is the way back from an author to the
books. A prefixed name (`'shop:title'`) works in queries but is stored as it stands when you
[sync](#the-shapes-themselves-list-print-sync), so do not use one in a `path`.

A shape may extend another and redeclare a property with narrower constraints. The path, the cardinality, `shape`, `class`,
`datatype`, `nodeKind`, `list` and `contains` are inherited; everything else, like `pattern`, `maxLength`, `in` and the ranges,
holds only where it is written, so repeat it. `#[DisallowProperty]` forbids an inherited property, if the nearest
declaration of it says how many values there may be at most.

A `pattern` is a regular expression with the meaning it has in JavaScript, because every program that uses the shape has
to agree on it: `\s` includes the no-break space, `$` is only the very end, `\d` and `\w` are ASCII, and an emoji counts as
two characters unless there is `patternFlags: 'u'`. Write it without delimiters: `'^a/b$'`. PHP and JavaScript
still differ in this: what a group matched in an earlier round of a repetition stays known; a value is not checked when
the pattern has a lookbehind whose length varies, which PCRE cannot run; and a pattern that takes more steps than
`pcre.backtrack_limit` is an error.

## Selecting

The closure gets one node of the shape. Return a property, a list of them, or an array with names:

```php
Book::select(fn($b) => $b->title);
Book::select(fn($b) => [$b->title, $b->author->name]);
Book::select(fn($b) => ['name' => $b->title, 'chapterCount' => $b->chapters->size()]);
Book::selectAll();

// Related nodes: filtered, and with a selection, an order and a limit of their own.
Book::select(fn($b) => $b->chapters
    ->where(fn($c) => $c->pages->gte(20))
    ->select(fn($c) => [$c->title, $c->pages])
    ->orderBy(fn($c) => $c->pages, 'DESC')
    ->limit(3));

Book::select(fn($b) => $b->title)->for('https://bookshop.example/data/book/1');          // one node
Book::select(fn($b) => $b->title)->forAll(['https://bookshop.example/data/book/1']);     // these
Book::select(fn($b) => $b->title)->orderBy(fn($b) => $b->price, 'DESC')->limit(10)->offset(20);
Book::select(fn($b) => $b->title)->minus(fn($b) => $b->genre->equals(Shop::Poetry));     // but not those
```

**An empty list of nodes reads all of them.** `forAll([])` is the same as `forAll()`, as in core. When the list
comes from elsewhere, look first whether there is anything in it.

Every step gives a new query. The one it was called on stays what it was, so a query can be kept and built on.

### Conditions

```php
use Linked\Query\Expr;

$titles = Book::select(fn($b) => $b->title);

$titles->where(fn($b) => $b->price->gte(10))->where(fn($b) => $b->price->lt(20));
$titles->where(fn($b) => $b->price->lt(5)->or($b->price->isNotDefined()));
$titles->where(fn($b) => $b->author->name->equals('Moa Berg')->not());
$titles->where(fn($b) => $b->title->startsWith('North')->and($b->published->year()->oneOf([2023, 2024])));

// some, every, none: a condition on related nodes.
$titles->where(fn($b) => $b->chapters->some(fn($c) => $c->title->equals('Harbour')));
$titles->where(fn($b) => $b->chapters->every(fn($c) => $c->pages->gt(5))->and($b->price->gt(10)));
```

Every `where()` adds a condition, and a node has to meet them all; so it is on updates and deletes. (In core a
second `where()` replaces the first.) An "or" is written inside one: `->or(…)`. A boolean property is compared like any other:
`$b->inPrint->equals(true)`.

A common mistake is a property of the outer node inside a condition on related nodes. The JSON has no way to say it, and
every property in there is read as one of the related node:
`$b->chapters->some(fn($c) => $c->title->equals($b->title))` finds chapters whose title is *their own* title. A select
writes this as core does. An update or a delete refuses it, since it would change other nodes.

### Expressions

Each datatype has its own methods, and the result of one can go on in the next. They work in a selection, a condition, an
order and an update.

```php
Book::select(fn($b) => [
    'shout' => $b->title->ucase()->concat('!'),
    'year' => $b->published->year(),
    'withTax' => $b->price->times(1.09)->round(),
    'price' => $b->price->defaultTo(0),
    'shelf' => Expr::ifThen($b->price->lt(10), 'bargains', 'new'),
])->orderBy(fn($b) => $b->title->strlen());
```

### Grouping

```php
Book::select(fn($b) => ['genre' => $b->genre, 'books' => Expr::count(), 'dearest' => $b->price->max()])
    ->groupBy('genre')
    ->having('books', fn($books) => $books->gt(1))
    ->orderBy('books', 'DESC');
```

A data server groups when its own store can. When it cannot, the exception has what it says.

## Answers

`exec()` sends the query, waits, and gives rows. Each has `id` and the fields that were selected, with the types of the
shape: a decimal is a `float`, a date a `DateTimeImmutable` (in UTC when the store names no zone), a relation another row, a property with many
values a list.

```php
foreach (Book::select(fn($b) => [$b->title, $b->price, $b->author->name])->exec() as $book) {
    echo $book->title, ' ', $book->price ?? 'not for sale', ' ', $book->author?->name, "\n";
}

$book = Book::select(fn($b) => $b->title)->for('https://bookshop.example/data/book/1')->exec();   // a row, or null
$cheap = Book::select(fn($b) => $b->title)->where(fn($b) => $b->price->lt(5));
$cheap->count();
$cheap->exists();
```

A field that has no value is `null`, or an empty list. **A field that was not selected is an error**, not `null`:
`$book->price` on the second query above throws and says which fields there are. So does an answer with a value that does
not fit the shape: it names the field. `toArray()` and `json_encode()` give a row as plain data.

To have a count or a question as a query, for its JSON or to send it later, there are `toCount()` and `toAsk()`.

## Creating, updating, deleting

```php
use Linked\Node;

$book = new Node('https://bookshop.example/data/book/1');

Book::create([
    'title' => 'North by Ferry',
    'isbn' => '9780306406157',
    'published' => new \DateTimeImmutable('2024-03-01'),
    'genre' => Shop::Travel,
    'author' => new Node('https://bookshop.example/data/author/moa'),     // one that is there
    'chapters' => [['title' => 'Harbour', 'pages' => 12]],                // a new one, of the shape of the property
])->withId($book)->exec();

Book::update(['price' => 12.5, 'published' => null])->for($book)->exec();  // null clears
Book::update(['chapters' => ['add' => ['title' => 'Epilogue']]])->for($book)->exec();
Book::update(fn($b) => ['price' => $b->price->times(0.9)])->where(fn($b) => $b->price->gt(50))->exec();
Author::upsert(['name' => 'Moa Berg'])->for('https://bookshop.example/data/author/moa')->exec();

Book::delete($book)->exec();
Book::deleteWhere(fn($b) => $b->published->lt(new \DateTimeImmutable('1900-01-01')))->exec();
```

An update, an upsert and a delete are told once which nodes they are for: a second `for()` or `forAll()`, or a `where()`
beside one, is an error, since forgetting either could change far more than was meant.

Data is checked against the shape before anything is sent. A `ValidationException` has everything that is wrong with it in
`$violations`:

```php
use Linked\Exception\ValidationException;

try {
    Book::create(['title' => '', 'isbn' => '12-34', 'author' => ['name' => 'Moa Berg']]);
} catch (ValidationException $error) {
    echo $error->getMessage();
}
```

```text
Book.title must be at least 1 character(s) long, not 0.
Book.isbn must match /^97[89][0-9]{10}$/; "12-34" does not.
```

A plain string is a literal, also where a node is meant: in data and conditions a node is a `Node` or a term. Where only a node
can stand, as in `for()` and `delete()`, a string is its IRI or prefixed name.

## Stores

A store is a `Dataset`. `LinkedStorage` sends each query to that of its shape, or of the nearest shape it extends that
has one, or else to the default one. `exec($dataset)` sends it somewhere else.

`RemoteDataset` is the client of a data server of `@_linked/server`:

```php
use Linked\Http\CurlTransport;
use Linked\LinkedStorage;
use Linked\RemoteDataset;

$server = new RemoteDataset('https://data.bookshop.example', token: 'secret', transport: new CurlTransport(timeout: 10));
```

It verifies TLS, follows no redirects and never sends a query twice. The token is left out of every message and dump. With
`headers:`, a function, the headers of the user who is signed in go along with each query. To use your own HTTP client,
give it `new Psr18Transport($client, $requests, $streams)`. A server that cannot be reached, one that does not
let you in and one that refuses the query each have an exception of their own, below `RemoteDatasetException`.

A store of your own implements `Dataset`: four methods that get a query, and `supports()`, which says what it can do. A query
that needs something else is refused before it is sent.

### The configuration file

Which stores there are can be said in a file. It is the same one for every Linked library:

```json
{
  "_note": "Which stores there are. Which shapes go to which of them is said in bootstrap.php.",
  "datasets": {
    "books": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": { "url": "${BOOKS_URL:-http://localhost:4000}", "token": "${BOOKS_TOKEN:-}" }
    },
    "customers": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": { "url": "${CUSTOMERS_URL:-http://localhost:4001}", "token": "${CUSTOMERS_TOKEN:-}" }
    }
  }
}
```

`${NAME}` is a variable of the environment, which has to be there; `${NAME:-other}` has a text for when it is not. A key that
starts with `_` is a comment. The name of `RemoteDataset` is known. Others are given a function in code; a name from the
file is never loaded as a class:

```php
use Linked\DatasetsConfig;
use Linked\Testing\RecordingDataset;

$stores = DatasetsConfig::parse('{"datasets": {"main": {"store": "acme/archive", "config": {"path": "/srv/books"}}}}')
    ->loadStores(['acme/archive' => fn(array $config) => new RecordingDataset()]);
```

### Transactions

```php
use Linked\Transaction;

LinkedStorage::transaction(function (Transaction $transaction) use ($book) {
    Book::update(['price' => 10.0])->for($book)->exec($transaction);
    Author::update(['name' => 'Moa Lind'])->for('https://bookshop.example/data/author/moa')->exec($transaction);
});
```

It is committed when the function returns and rolled back when it throws. Over several stores each has its own, and one may
fail to commit after another has: the exception says so. `LinkedStorage::begin()` gives one to end yourself.

### Workers

With PHP-FPM all of this lasts for one request. A worker (FrankenPHP, RoadRunner, Swoole, a queue) serves many in one process.
Stores and shapes are set once, when it starts, and stay. `LinkedStorage::reset()` forgets the stores. What belongs to one request
is a [context](#contexts-field-sets-names-known-at-run-time), a transaction or the `headers:` function; none of these may be left in a
global.

### Tests

`RecordingDataset` keeps what it is sent and gives the answers you hand it:

```php
$dataset = new RecordingDataset('[{"id": "urn:book:1", "title": "North by Ferry"}]');

echo Book::select(fn($b) => $b->title)->exec($dataset)[0]->title, "\n", $dataset->sent[0];
```

```text
North by Ferry
{"v":"1.10","shape":"https://linked.cm/shape/bookshop/Book","fields":["title"]}
```

## Contexts, field sets, names known at run time

```php
use Linked\Query\FieldSet;
use Linked\Query\QueryContext;
use Linked\Query\Select;
use Linked\Shapes;

// A node that the place where the query runs knows by name, and what it is for as long as a function runs.
QueryContext::with(
    ['customer' => ['https://bookshop.example/customer/7', Customer::class]],
    fn() => Customer::select(fn($c) => $c->wishes)->for(QueryContext::get('customer'))->exec(),
);

// Fields to share between queries.
$card = FieldSet::for(Book::class, ['title', 'author.name']);
Book::select($card->add(['price']));
Customer::select(fn($c) => [$c->name, $c->wishes->select($card)]);

// A shape and names that are not known until run time.
$shape = Shapes::byIri('https://linked.cm/shape/bookshop/Book');
[$fields, $filters] = [['title', 'price'], ['title' => 'North by Ferry']];
$query = Select::of($shape)->select(FieldSet::for($shape, $fields));
foreach ($filters as $name => $value) {
    $query = $query->where(fn($node) => $node->{$name}->equals($value));
}
```

In conditions and data a query holds the name of a context, and whoever runs it fills in the node. `for()` and `forAll()`
take the node that the context has when you write the query; `for()` holds the name when there is none yet. `remove`
takes the node that the context has when the query is sent.

`with()` puts back what there was before, also after an exception, so give each request or job its own. `QueryContext::set()`
sets a context for the whole process: in a worker the user of one request would still be there in the next, unless
`QueryContext::clear()` is called. Where requests run at the same time in one process, in fibers or coroutines, pass the node
itself instead of a context.

A property of a context (`QueryContext::get('customer')->name`) can be compared with once the context has a value and a
shape. Do this only when the query is for the same shape as the context: the JSON does not say what shape it has,
and core, which reads it, looks the property up on the shape that is queried.

## Shape catalogs

Some shapes are data: those that a project keeps in its store and edits, with another version in each project or branch.
Several can have the same IRI, so they are not registered. A `ShapeCatalog` holds one set of them:

```php
use Linked\ShapeCatalog;

$shapes = json_decode(<<<'JSON'
    [{
      "id": "https://acme.example/shape/Task",
      "label": "Task",
      "targetClass": {"id": "https://acme.example/Task"},
      "propertyShapes": [{
        "label": "title",
        "path": {"id": "https://acme.example/title"},
        "maxCount": 1,
        "nodeKind": {"id": "http://www.w3.org/ns/shacl#Literal"}
      }]
    }]
    JSON, true);

$catalog = ShapeCatalog::from($shapes, name: 'draft');
$task = $catalog->get('https://acme.example/shape/Task');

echo Select::of($task)->select(fn($t) => $t->title)->toJson();
```

```json
{"v": "1.10", "shape": "https://acme.example/shape/Task", "fields": ["title"]}
```

A query stays with the catalog of its shape: relations, superclasses and data are looked up there, and what the catalog
lacks is unknown, also when a class is registered for it. In core a catalog is made active for a function
(`withShapeCatalog`); here it is a value, so it cannot show up in another request that runs at the same time.
`$catalog->get(Book::class)` is the catalog's version of a shape that has a class. Queries go to the default store.

## Graphs and triples

```php
use Linked\Graph\Content;
use Linked\Graph\OntologyGraph;
use Linked\Ontology\Graphs;
use Linked\Query\Triples;

Book::select(fn($b) => $b->title)->from('https://bookshop.example/graph/books', Graphs::default);

OntologyGraph::update(['version' => '1.1.0'])
    ->for('https://bookshop.example/graph/ontology')
    ->replaceContent(Content::turtle('<urn:a> <urn:b> <urn:c> .'));

Triples::toNode($book)->limit(100);
```

## The shapes themselves: list, print, sync

```php
use Linked\Shacl\ShapeTurtle;

foreach (Shapes::ofPackage('bookshop') as $shape) {
    echo $shape->name, ': ', implode(', ', $shape->labels()), "\n";
}
Shapes::describing(Shop::Book);        // the shapes for a class
Shapes::extending(Book::class);        // those that extend it
Shapes::all();                         // also those that Linked brings itself

// The same shapes always give the same text, so it can be kept in version control.
$turtle = ShapeTurtle::ofPackage('bookshop', ['shop' => Shop::NS]);
```

```text
Author: name, website, label, type
Book: title, isbn, price, published, author, genre, chapters, label, type
Chapter: title, pages, label, type
Customer: name, email, wishes, label, type
```

A shape is known to the program once it is used. To list or sync them, all have to be registered at start-up:
`Shapes::discover()` takes a directory, `Shapes::register()` names. `discover()` fails when a shape in the directory cannot
be loaded, so that a sync never takes it for one that is gone.

A sync writes them to a store as SHACL, so that other programs can read them there. Each package has a graph of its own,
with a hash, and only those that changed are written. Run it when you deploy, as
[`sync-shapes.php`](examples/bookshop/sync-shapes.php) of the bookshop does:

```php
// examples/bookshop/sync-shapes.php
// Run it at every deployment: it writes the shapes that changed to each store that has nodes of them.
$sync = ShapeGraphs::syncRouted(appGraph: 'https://bookshop.example/graph/shapes', appPackage: 'bookshop');

foreach ($sync->targets as ['dataset' => $store, 'result' => $result]) {
    echo $store, ': wrote ', implode(', ', $result->written) ?: 'nothing', "\n";
}
foreach ($sync->failed as ['dataset' => $store, 'error' => $error]) {
    fwrite(STDERR, "$store: {$error->getMessage()}\n");
}
exit($sync->failed === [] ? 0 : 1);
```

`syncRouted()` follows `LinkedStorage`: the shapes of a package go to every store that has nodes of one of them, and to where shapes
themselves are kept. A store that fails does not stop the others and throws nothing: look at `failed`. `sync()` writes to
one store:

```php
use Linked\Shacl\ShapeGraphs;

$result = ShapeGraphs::sync($dataset, packages: ['bookshop']);
echo implode(', ', $result->written);
```

- `appGraph` is a graph for what follows from `contains`: that a chapter has one book. It depends on every shape that is
  registered, so it belongs to the application and to no package.
- `LINKED_SHAPE_GRAPH` in the environment, or `GraphTargets::set()`, says where shapes go: `package`, a graph for each package,
  when it says nothing; the IRI of one graph for all of them; or `default`, the default graph. Every program that shares the store
  needs the same setting. Shapes that another setting left there are reported, not moved.
- A sync covers what is registered at that moment, and nothing says so when something is missing. `dropOrphans: true` drops the
  graphs of all packages that are not registered, so it is only for the one program that registers every package.
- In one graph for all, `packages` names everything that is to be in it: the others are gone afterwards.

`ShapeSync` writes shapes one by one into the default graph, and keeps what points to each of them. It needs direct access
to the store. A data server takes that from no client: the error says so, and nothing is written.

```php
use Linked\Shacl\ShapeSync;

foreach (ShapeSync::all() as $task) {  // reads the store; writes nothing before you run a task
    echo $task->isDelete ? 'delete ' : 'write ', $task->shape, "\n";
    $task->run();
}
```

Its `OrphanScope::OwnedNamespaces` also deletes what is in the store in the namespaces of your packages and no longer
in the program, and `OrphanScope::All` every shape that is not registered.

Stored shapes are nodes like any other: `Linked\Shacl\NodeShape::select(fn($s) => [$s->name, $s->properties->path])` reads
them. In tests, `Shapes::with([Book::class], fn() => …)` runs something with only those shapes registered.

## PHPStan and editors

The [PHPStan](https://phpstan.org) extension knows what everything in a closure and in a row is: `$b->titel`,
`$b->published->ucase()` and `$row->price->format('Y')` are errors. With `phpstan/extension-installer` it works at once; without
it, add this to `phpstan.neon`:

```yaml
includes:
    - vendor/linked-fw/core/extension.neon
```

Editors complete the methods by themselves. For the properties, let them read a file that lists yours. It takes the file
that loads your packages and shapes:

```bash
vendor/bin/linked-ide-helper bootstrap.php _linked_ide_helper.php
```

## Working on this library

```bash
composer install
composer check      # formatting, PHPStan, tests
composer format
```

`tests/Corpus` holds every case of the [wire contract](../contract/README.md) as a query. `contract.lock.json` says which
version of the contract that is. The tests read the contract from `../contract`, or from `LINKED_CONTRACT_DIR`.

## License

[MIT](LICENSE)

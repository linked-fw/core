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
- [Query examples](#query-examples), in the order of [core's](https://github.com/linked-fw/core#query-examples)
- [Answers](#answers)
- [What a data server does differently](#what-a-data-server-does-differently)
- [Stores](#stores): routing, the configuration file, workers, tests
- [Contexts, field sets, names known at run time](#contexts-field-sets-names-known-at-run-time)
- [Literals of other datatypes, and extensions](#literals-of-other-datatypes-and-extensions)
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

This is a whole program, in one file beside the folder `vendor`. The store in it answers with what it is given; put a
[`RemoteDataset`](#stores) in its place to ask a data server:

```php
<?php

declare(strict_types=1);

namespace Library;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Attribute\Ontology;
use Linked\LinkedStorage;
use Linked\Ontology\Term;
use Linked\Ontology\Terms;
use Linked\Ontology\Xsd;
use Linked\Package;
use Linked\Shape;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;

require __DIR__ . '/vendor/autoload.php';

#[Ontology(suggestedPrefix: 'lib')]
enum Lib: string implements Term
{
    use Terms;

    public const NS = 'https://library.example/ont/';

    case Book = self::NS . 'Book';
    case title = self::NS . 'title';
    case pages = self::NS . 'pages';
    case sequelOf = self::NS . 'sequelOf';
}

#[LinkedShape(targetClass: Lib::Book)]
class Book extends Shape
{
    #[LiteralProperty(path: Lib::title, minLength: 1, maxLength: 120)]
    public string $title;

    #[LiteralProperty(path: Lib::pages, datatype: Xsd::integer, minInclusive: 1)]
    public ?int $pages;

    #[ObjectProperty(path: Lib::sequelOf)]
    public ?Book $sequelOf;
}

Package::register('library', namespace: 'Library')->registerOntologies([Lib::class]);
Shapes::register(Book::class);
LinkedStorage::setDefaultDataset(new RecordingDataset('[{"id": "urn:book:1", "title": "North by Ferry", "pages": 210}]'));

$thick = Book::select(fn($b) => [$b->title, $b->pages])->where(fn($b) => $b->pages->gte(200));
foreach ($thick->exec() as $book) {
    echo $book->title, ', ', $book->pages, " pages\n";
}
echo $thick->toJson();
```

```text
North by Ferry, 210 pages
{"v":"1.11","shape":"https://linked.cm/shape/library/Book","fields":["title","pages"],"where":{"pages":{">=":200}}}
```

## An application

[`examples/bookshop`](examples/bookshop) is one that runs. It brings two small servers that always give the same answers, so
start those, and in another terminal the program:

```bash
composer install
php examples/bookshop/server.php    # prints every query it gets; Ctrl-C stops it
php examples/bookshop/run.php
```

With `BOOKS_URL` and `CUSTOMERS_URL` it asks servers of yours. It starts with the **vocabulary**, an enum with a case for each term:

```php
// examples/bookshop/src/Shop.php
#[Ontology(suggestedPrefix: 'shop', data: ['../data/shop.ttl'])]
enum Shop: string implements Term
{
    use Terms;

    public const NS = 'https://bookshop.example/ont/';

    // Classes
    case AudioBook = self::NS . 'AudioBook';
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
class Book extends Shape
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
LinkedStorage::setDatasetForShapes($stores['customers'], [Customer::class]);
```

From then on a query finds its store by its shape. `->toJson()` shows what is sent:

```php
use Bookshop\Shapes\{Author, Book, Chapter, Customer};
use Bookshop\Shop;

echo Book::select(fn($b) => [$b->title, $b->author->name])->where(fn($b) => $b->price->lte(20))->toJson();
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/bookshop/Book",
  "fields": ["title", "author.name"],
  "where": {"price": {"<=": 20}}
}
```

### Prefixes

A name with a prefix (`shop:Travel`) can stand wherever a query takes an IRI, once the prefix is loaded. The
`suggestedPrefix` of an ontology is only that, a suggestion: two packages may suggest the same one, so the application
decides, in one place.

```php
use Linked\Package;
use Linked\Prefix;

Prefix::load(['shop' => Shop::NS, 'foaf' => 'http://xmlns.com/foaf/0.1/']);

// Or what the packages suggest.
Prefix::load(array_column(Package::suggestedPrefixes(), 'namespace', 'prefix'));

echo Prefix::toFull('shop:Travel'), ' ', Prefix::toPrefixed(Shop::Travel->iri());
```

```text
https://bookshop.example/ont/Travel shop:Travel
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
| `?TypedLiteral $x` | at most one literal of the `datatype:` it names ([more](#literals-of-other-datatypes-and-extensions)) |
| `array $x` | any number; `shape:` or `datatype:` says of what |

A `string` gives the shape no datatype, as in core, so that both store the same shape; for `xsd:string`, write
`datatype: Xsd::string`.

What the attribute says wins over the type. Its options are core's: `required`, `minCount`, `maxCount`, `minLength`,
`maxLength`, `pattern`, `minInclusive`, `maxInclusive`, `minExclusive`, `maxExclusive`, `in`, `nodeKind`, `class`, `hasValue`,
`equals`, `disjoint`, `lessThan`, `lessThanOrEquals`, `defaultValue`, `languageIn`, `uniqueLang`, and those for display. `list: true` makes the value one ordered
`rdf:List`, and `contains: true` makes the values part of the node. Every shape also has `label` and `type`.

A `path` is a term, a full IRI, or a property path: `'^<' . Shop::NS . 'author>'` is the way back from an author to the
books. A prefixed name (`'shop:title'`) works too. When you [sync](#the-shapes-themselves-list-print-sync), it is stored as the
IRI it stands for, so its prefix has to be known by then.

A shape may extend another and redeclare a property with narrower constraints. The path, the cardinality, `shape`, `class`,
`datatype`, `nodeKind`, `list` and `contains` are inherited; everything else, like `pattern`, `maxLength`, `in` and the ranges,
holds only where it is written, so repeat it. `#[DisallowProperty]` forbids an inherited property: it takes no value on this
shape.

A `pattern` is a regular expression with the meaning it has in JavaScript, because every program that uses the shape has
to agree on it: `\s` includes the no-break space, `$` is only the very end, `\d` and `\w` are ASCII, and an emoji counts as
two characters unless there is `patternFlags: 'u'`. Write it without delimiters: `'^a/b$'`. PHP and JavaScript
still differ in this: what a group matched in an earlier round of a repetition stays known; a value is not checked when
the pattern has a lookbehind whose length varies, which PCRE cannot run; and a pattern that takes more steps than
`pcre.backtrack_limit` is an error. A pattern has 5000 characters at most, and groups 100 deep.

## Query examples

The closure gets one node of the shape. Every step gives a new query, and the one it was called on stays what it was, so a
query can be kept and built on. **`->exec()` sends it.** Without that nothing happens: a query is no answer yet, so reading
a field of it, looping over it or giving it to `json_encode()` is an error that says so.

### Basic selection

```php
Book::select(fn($b) => $b->title);
Book::select(fn($b) => [$b->title, $b->published, $b->genre]);
Book::selectAll();
```

### One node

```php
Book::select(fn($b) => $b->title)->for('https://bookshop.example/data/book/1');        // a row, or null
Book::select(fn($b) => $b->title)->forAll(['https://bookshop.example/data/book/1']);   // these
```

**An empty list is nobody.** `forAll()` without a list reads every node; `forAll([])` sends nothing and answers `[]`, a
count of it is 0. An update of everyone, `forAll()`, and `deleteAll()` take no list at all, and refuse one.

### Several paths, also through other nodes

```php
Book::select(fn($b) => [$b->title, $b->author->name, $b->author->website]);
```

### Related nodes

They can have a selection, a condition, an order and a limit of their own:

```php
Book::select(fn($b) => $b->chapters->select(fn($c) => $c->title));
Book::select(fn($b) => [$b->title, $b->chapters->selectAll()]);
Book::select(fn($b) => $b->chapters
    ->where(fn($c) => $c->pages->gte(20))
    ->select(fn($c) => [$c->title, $c->pages])
    ->orderBy(fn($c) => $c->pages, 'DESC')
    ->limit(3));
```

### Where

```php
$titles = Book::select(fn($b) => $b->title);

$titles->where(fn($b) => $b->author->name->equals('Moa Berg'));
$titles->where(fn($b) => $b->genre->equals(Shop::Travel));
$titles->where(fn($b) => $b->genre->oneOf([Shop::Travel, Shop::Poetry]));
$titles->where(fn($b) => $b->price->isDefined());
$titles->where(fn($b) => $b->title->matches('^north', 'i'));
$titles->where(fn($b) => $b->published->lt(new \DateTimeImmutable('2020-01-01')));
```

A boolean property is a condition by itself, alone or as a part of another. Its `not()` holds for `false` and for a missing
value; to find only `false`, compare it:

```php
use Bookshop\Shapes\Review;

$stars = Review::select(fn($r) => $r->stars);
$stars->where(fn($r) => $r->recommended);
$stars->where(fn($r) => $r->recommended->not());
$stars->where(fn($r) => $r->recommended->equals(false)->and($r->stars->gt(3)));
```

A plain string is a literal, also where a node is
meant: in data and conditions a node is a `Node` or a term. Where only a node can stand, as in `for()` and `delete()`, a
string is its IRI or prefixed name.

### And, or, not

```php
$titles->where(fn($b) => $b->price->gte(10)->and($b->price->lt(20)));
$titles->where(fn($b) => $b->price->lt(5)->or($b->price->isNotDefined()));
$titles->where(fn($b) => $b->author->name->equals('Moa Berg')->not());

// Every where() adds a condition, and a node has to meet them all.
$titles->where(fn($b) => $b->price->gte(10))->where(fn($b) => $b->price->lt(20));
```

### Some, every, none

```php
$titles->where(fn($b) => $b->chapters->title->equals('Harbour'));                      // some chapter has it
$titles->where(fn($b) => $b->chapters->some(fn($c) => $c->title->equals('Harbour')));  // the same
$titles->where(fn($b) => $b->chapters->every(fn($c) => $c->pages->gt(5))->and($b->price->gt(10)));
$titles->where(fn($b) => $b->chapters->none(fn($c) => $c->pages->gt(100)));
```

Inside such a condition, the argument of the closure around it still is the outer node:

```php
$titles->where(fn($b) => $b->chapters->some(fn($c) => $c->title->equals($b->title)));                      // a chapter is called like the book
Customer::select(fn($c) => [$c->name, $c->wishes->where(fn($w) => $w->author->name->equals($c->name))]);   // wishes they wrote themselves
```

Without a closure, `some()` and `none()` ask whether there is a node at all:

```php
$titles->where(fn($b) => $b->chapters->none());
```

A filter goes right before `some()`, `every()`, `none()`, `equals()` or `size()`, and only the values that pass it count:

```php
$titles->where(fn($b) => $b->chapters->where(fn($c) => $c->pages->gt(20))->some(fn($c) => $c->title->contains('Harbour')));
```

`every()` also holds for a node that has none of them. To ask for one, add `->and($b->chapters->size()->gt(0))`.

### Nodes that no relation leads to

A review has a book, and a book does not know its reviews. `match()` on a shape gives the nodes that meet a condition, in which
the node around it can be used. What comes back is used like a relation with many values:

```php
Book::select(fn($b) => [
    'title' => $b->title,
    'reviews' => Review::match(fn($r) => $r->book->equals($b))->select(fn($r) => [$r->stars]),
]);
$titles->where(fn($b) => Review::match(fn($r) => $r->book->equals($b)->and($r->stars->gte(4)))->some());
Book::select(fn($b) => ['title' => $b->title, 'reviews' => Review::match(fn($r) => $r->book->equals($b))->size()]);
```

`match()` works inside the closure of a query only. Without a condition it gives every node of the shape.

### Paths that end at the same node

`sharedAs()` gives the end of a path a name. A row fits only when all paths of the query with one name have a node or a value in
common there, and has only what they share:

```php
Customer::select(fn($c) => [$c->name, $c->wishes->author->name->sharedAs('who'), $c->name->sharedAs('who')]);
Customer::select(function ($c) {
    $who = $c->wishes->author->name->sharedAs('who');

    return [$who, $c->name->sharedWith($who)];
});
```

The name is no name of a field; for that, use a key. Nothing goes on from a shared end, and a count or an `exists()` of such a
select is refused. A dataset has to support it, and a `RemoteDataset` does not yet.

### Missing values in a condition

A comparison with a value that the node does not have is false, and its negation is true:

```php
$titles->where(fn($b) => $b->price->lt(5)->not());       // also the books without a price
$titles->where(fn($b) => $b->price->notEquals(5));       // not those: this is a comparison too
$titles->where(fn($b) => $b->price->isNotDefined());     // only those
```

On a property or a path with several values, a comparison holds when one of them fits, and its negation when none does:

```php
$titles->where(fn($b) => $b->chapters->title->equals('Tides')->not());                      // no chapter is called Tides; also books without chapters
$titles->where(fn($b) => $b->chapters->some(fn($c) => $c->title->notEquals('Tides')));      // some chapter is called something else
```

A value that is missing in the program, `null`, is refused when the condition is written, so a search text that was not given
never matches everything. An empty text does (every title contains `''`), and so does `notOneOf([])`: look at what comes from a
form before you delete by it.

### Counting

How many nodes there are, whether there is one, and how many values each has:

```php
Book::count();
Book::exists('https://bookshop.example/data/book/1');
$titles->where(fn($b) => $b->price->lt(5))->count();
$titles->where(fn($b) => $b->price->lt(5))->exists();

Book::select(fn($b) => ['title' => $b->title, 'chapters' => $b->chapters->size()]);
Book::select(fn($b) => ['long' => $b->chapters->where(fn($c) => $c->pages->gt(20))->size()]);   // only some of them
```

`count()` and `exists()` send the query and give a number and a boolean. To have them as a query, for its JSON or to send
later, there are `toCount()` and `toAsk()`.

### Grouping and aggregates

```php
use Linked\Query\Expr;

Book::select(fn($b) => ['genre' => $b->genre, 'books' => Expr::count(), 'authors' => $b->author->countDistinct(), 'dearest' => $b->price->max()])
    ->groupBy('genre')
    ->having('books', fn($books) => $books->gt(1))
    ->orderBy('books', 'DESC')
    ->limit(10);
```

Every field is a key or an aggregate: `Expr::count()`, `countDistinct()`, `size()`, `min()`, `max()`. `Expr::count()` counts the
nodes of a group; `countDistinct()` and `size()` count each value once in the group. Nodes without the value are left out, so
`min()` and `max()` are `null` only when no node of the group has one. Such a group fails a condition in `having()`, passes its
`not()`, and comes last when you sort by it, in both directions. A data server groups when
its own store can. When it cannot, the exception has what it says.

### Types of a node

```php
Book::select(fn($b) => [$b->title, $b->type()]);
Book::select(fn($b) => $b->title)->where(fn($b) => $b->type()->equals(Shop::AudioBook));
Book::select(fn($b) => ['kind' => $b->type(), 'n' => Expr::count()])->groupBy('kind');
```

### Names for fields, and computed ones

```php
Book::select(fn($b) => [
    'name' => $b->title,
    'isCheap' => $b->price->lt(10),
    'shout' => $b->title->ucase()->concat('!'),
    'year' => $b->published->year(),
    'withTax' => $b->price->times(1.09)->round(),
    'price' => $b->price->defaultTo(0),
]);
Book::select(fn($b) => $b->title)->where(fn($b) => $b->title->strlen()->gt(5));
```

The result of a method has methods itself, and all of them work in a selection, a condition, an order and an update:

| On | Methods |
| --- | --- |
| a number | `plus`, `minus`, `times`, `divide`, `abs`, `round`, `ceil`, `floor`, `power` |
| a string | `concat`, `contains`, `startsWith`, `endsWith`, `substr`, `before`, `after`, `replace`, `matches`, `ucase`, `lcase`, `strlen`, `encodeForUri` |
| a date | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` |
| a condition | `and`, `or`, `not` |
| any of these | `equals`, `notEquals`, `gt`, `gte`, `lt`, `lte`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `defaultTo`, `min`, `max`, `countDistinct`, `str`, `iri`, `isIri`, `isBlank`, `isLiteral`, `isNumeric`, `lang`, `datatype`, `md5`, `sha256`, `sha512` |
| a node | `equals`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `str`, `isIri`, `isBlank`, `countDistinct`, `type`, `as`, `select`, `selectAll`, `preloadFor` |
| many values | `size`, `some`, `every`, `none`, `where` |
| a path, at its end | `sharedAs`, `sharedWith` |

### Expr

What belongs to no property in particular:

```php
Book::update(['published' => Expr::now()])->for('https://bookshop.example/data/book/1');
Book::select(fn($b) => ['shelf' => Expr::ifThen($b->price->lt(10), 'bargains', 'new')]);
Book::select(fn($b) => ['from' => Expr::firstDefined($b->author->website->str(), $b->author->name, 'unknown')]);
```

### A narrower shape

```php
use Bookshop\Shapes\AudioBook;

Customer::select(fn($c) => $c->wishes->as(AudioBook::class)->minutes);
```

### Minus

```php
$titles->minus(AudioBook::class);                                  // that are no audio books
$titles->minus(fn($b) => $b->genre);                               // that have no genre
$titles->minus(fn($b) => [$b->genre, $b->price]);                  // that do not have both
$titles->minus(fn($b) => $b->genre->equals(Shop::Poetry));         // that are not poetry
```

### Sorting, limiting, one

```php
$titles->orderBy(fn($b) => $b->price, 'DESC')->limit(10)->offset(20);
$titles->orderBy(fn($b) => [$b->title->strlen(), $b->title]);
$titles->one();   // the first, or null
```

### Contexts

```php
use Linked\Query\QueryContext;

QueryContext::with(
    'customer',
    'https://bookshop.example/customer/7',
    Customer::class,
    fn() => Customer::select(fn($c) => $c->wishes)->for(QueryContext::get('customer'))->exec(),
);
```

[More about them](#contexts-field-sets-names-known-at-run-time) below.

### Preload

What shows a book can say which fields it needs. One query then reads those for the whole page:

```php
use Linked\Query\Component;
use Linked\Query\FieldSet;

final class BookCard implements Component
{
    public static function query(): FieldSet
    {
        return FieldSet::for(Book::class, ['title', 'author.name']);
    }
}

Customer::select(fn($c) => [$c->name, $c->wishes->preloadFor(BookCard::class)]);
```

### Create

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
```

Data is checked against the shape when the query is sent, or written with `toJson()`, and what is wrong is never sent. A `ValidationException` has everything that is wrong with it in
`$violations`:

```php
use Linked\Exception\ValidationException;

try {
    Book::create(['title' => '', 'isbn' => '12-34', 'author' => ['name' => 'Moa Berg']])->exec();
} catch (ValidationException $error) {
    echo $error->getMessage();
}
```

```text
Book.title must be at least 1 character(s) long, not 0.
Book.isbn must match /^97[89][0-9]{10}$/; "12-34" does not.
```

Of a property with the datatype `xsd:date`, the day is the one that the `DateTimeInterface` shows in its own time zone, and an
answer has that day again. Every other date is a moment, written in UTC.

### Update

```php
Book::update(['price' => 12.5, 'published' => null])->for($book)->exec();             // null clears
Book::update(fn($b) => ['price' => $b->price->times(0.9)])->for($book)->exec();       // computed from what is there; without a price nothing changes
Book::update(['price' => 5.0])->where(fn($b) => $b->price->lt(5))->exec();
Book::update(['genre' => Shop::Fiction])->forAll()->exec();                           // every book

// A property with many values: all of them, or what is added and removed.
Book::update(['chapters' => [['title' => 'Harbour'], ['title' => 'Epilogue']]])->for($book)->exec();
Customer::update(['wishes' => ['add' => $book, 'remove' => new Node('urn:book:2')]])
    ->for('https://bookshop.example/customer/7')->exec();

// An ordered list (`list: true`) is written as a whole.
AudioBook::update(['tracks' => ['Harbour', 'Open sea']])->for($book)->exec();

// An update, or a new node when it is not there.
Author::upsert(['name' => 'Moa Berg'])->for('https://bookshop.example/data/author/moa')->exec();
```

### Delete

```php
use Linked\Shape;

Book::delete($book)->exec();
Book::delete([$book, 'https://bookshop.example/data/book/2'])->exec();
Book::deleteWhere(fn($b) => $b->published->lt(new \DateTimeImmutable('1900-01-01')))->exec();
Customer::deleteAll()->exec();

Shape::delete('https://bookshop.example/data/old')->exec();   // whatever it is
```

After `add` or `remove`, the answer has what was given and not which values there are now. `$row->change('wishes')->added` and
`->removed` have those; reading `$row->wishes` throws. Read the node again to see what is in the store.

An upsert takes plain values. One that computes a value from the node is sent, and refused by the data server, also in core: the
node may not be there yet. When it is, use an update.

An update, an upsert and a delete are told once which nodes they are for: a second `for()` or `forAll()`, or a `where()`
beside a node, is an error, since forgetting either could change far more than was meant. Every query on the way stays as it
was: `where()` gives a new one.

A relation does not take a row of a shape that has nothing to do with it: `Book::update(['author' => $customer])` is refused.
If the node is both, give it without its shape: `new Node($customer->iri())`.

### Transactions

```php
use Linked\LinkedStorage;
use Linked\Transaction;

LinkedStorage::transaction(function (Transaction $transaction) use ($book) {
    Book::update(['price' => 10.0])->for($book)->exec($transaction);
    Author::update(['name' => 'Moa Lind'])->for('https://bookshop.example/data/author/moa')->exec($transaction);
});
```

It is committed when the function returns and rolled back when it throws. `LinkedStorage::begin()` gives one to end yourself.

- **Only a query that is given the transaction is in it.** One that is not, `->exec()`, goes to the store at once and stays there.
  Inside the function of `transaction()` that is a warning, once; after `begin()` nothing can tell.
- **A query that fails ends it**, also when you catch the exception: everything is rolled back, and `commit()` is refused. So does
  one with data that is not valid, though it is never sent. Only a context without a value leaves it open. A mistake in the
  closure of a `where()` or `select()` is thrown before there is a query to send, so do not catch that one and go on.
- Over several stores each has its own, and one may fail to commit after another has: the exception says so.
- A store that has no transactions carries out each query at once, and nothing can be rolled back there. That is a warning
  (`E_USER_WARNING`), and `$transaction->warnings()` has it too. When it is rolled back after a write there, its state is
  `TransactionState::Failed`, not `RolledBack`: the write is still in the store.
- A transaction inside another is independent of it. `$transaction->begin()` is refused; a second `LinkedStorage::transaction()`
  or `begin()` inside the function of the first gives a warning. What the inner one commits stays when the outer one is rolled
  back, and it does not see what that wrote.
- When the connection breaks during the commit, nobody knows whether it was done. Then `$transaction->state()` is
  `TransactionState::Unknown`: read the data again before you repeat anything.

## Answers

`exec()` sends the query, waits, and gives rows. Each has `id` and the fields that were selected, with the types of the
shape: a decimal is a `float`, a date a `DateTimeImmutable` (in UTC when the store names no zone), a relation another row, a
property with many values a list.

```php
foreach (Book::select(fn($b) => [$b->title, $b->price, $b->author->name, $b->genre])->exec() as $row) {
    echo $row->title, ' ', $row->price ?? 'not for sale', ' ', $row->author?->name, "\n";
    if ($row->genre?->id === Shop::Travel->iri()) {
        echo "take it with you\n";
    }
}
```

A field that has no value is `null`, or an empty list. **A field that was not selected is an error**, not `null`:
`$row->isbn` above throws and says which fields there are. So does an answer that does not fit the query, like a text for a
number, no list where there has to be one, or another node than the one asked for: it names the field. `toArray()` and
`json_encode()` give a row as plain data.

## What a data server does differently

- **It chooses the IRI of a new node.** A create with `withId()` is answered with 403, unless the server is set up to take it.
- **It has to be as new as its clients.** An older one reads a [typed literal](#literals-of-other-datatypes-and-extensions) in a condition as
  another value. Upgrade the server first.
- **An update of a node that is not there** changes nothing, and still gives a row with what was sent. Ask `Book::exists($node)`
  when it matters.
- **An update or delete of many nodes** does not say which they were. `$count` of `deleteWhere()` and `deleteAll()` is 0 when the
  server does not say how many.
- **A write without an answer may have been carried out.** When the connection breaks after the query was sent, a gateway
  gives up waiting (408, 502, 504, 524), or something before the server answers in its place with another 5xx, the exception has
  `$outcomeUnknown` set to true and says so. A write that fails with a `RemoteDatasetException` without it was not carried out. `commit()` and
  `LinkedStorage::transaction()` give it too: catch a `QueryException`, which always has it. Look before you send it again.

## Stores

A store is a `Dataset`. `LinkedStorage` sends each query to that of its shape, or of the nearest shape it extends that
has one, or else to the default one. `exec($dataset)` sends it somewhere else.

**A query is answered by one store.** Of a relation to nodes that are kept in another one, it can read the IRIs only: here
`$customer->wishes->title` would be `null`, also for a title that every book has. Read those with a query of their own:

```php
$wishes = Customer::select(fn($c) => $c->wishes)->for('https://bookshop.example/customer/7')->exec()->wishes ?? [];
$titles = $wishes === [] ? [] : Book::select(fn($b) => $b->title)->forAll($wishes)->exec();
```

`RemoteDataset` is the client of a data server of `@_linked/server`:

```php
use Linked\Http\CurlTransport;
use Linked\RemoteDataset;

$server = new RemoteDataset('https://data.bookshop.example', token: 'secret', transport: new CurlTransport(timeout: 10));
```

It verifies TLS and follows no redirects. With `headers:`, a function, the headers of the user who is signed in go along with
each query. It is called for each request, by whoever runs the query and in the same fiber. So look the user up inside the
function, `headers: fn() => $session->headers()`, and do not keep one user in it: a worker has one dataset for all of them. It
cannot set the headers of the connection, like `Host`, and a value that would arrive as another one is refused: letters outside
ASCII, or spaces around it. The token and these headers are left out of every message and
dump, but for values under eight characters, which are part of too many words.

Each query is sent once, on a connection of its own: a client that keeps connections open sends a request again when one of them
turns out to be closed, and a write would then be done twice. To use your own HTTP client, give it
`new Psr18Transport($client, $requests, $streams)`, and turn off that it tries again and that it follows redirects: those would
take the query and the headers of the user to another server. (With the client of Symfony, redirects are turned off for you.)
PHP cannot interrupt the `headers:` function, so the timeout does not cover it: give what it calls a timeout of its own.

A server that cannot be reached, one that does not let you in and one that refuses the query each have an exception of their
own, below `RemoteDatasetException`. `$detail` is what the server said, and `$outcomeUnknown` is true for a write that
[may have been carried out](#what-a-data-server-does-differently).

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
{"v":"1.11","shape":"https://linked.cm/shape/bookshop/Book","fields":["title"]}
```

## Contexts, field sets, names known at run time

```php
use Linked\Query\Select;
use Linked\Shapes;

// A node that the place where the query runs knows by name, and what it is for as long as a function runs.
QueryContext::with(
    'customer',
    'https://bookshop.example/customer/7',
    Customer::class,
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

In conditions and data a query holds the name of a context, and `toJson()` shows that. A `RemoteDataset` puts in the node that
the context has when it sends the query, because a data server does not know the contexts of who asks. `for()` and `forAll()`
take the node that the context has when you write the query; `for()` holds the name when there is none yet. `remove`
takes the node that the context has when the query is sent.

A context without a value sends nothing. A select then answers `null` or an empty list, as there is nobody to ask about yet.
That looks like a query that found nothing; `QueryContext::idOf('customer')` is `null` when the context has no value.
`count()` and `exists()` of the context itself give `0` and `false`. With the context in a condition they throw an
`UnresolvedContextException`, with the name in `$contextName`, and so does every write.
In a transaction such a query changes nothing, and the transaction stays open. `forAll()` with such a context is refused when
you write it.

`with()` puts back what there was before, also after an exception, so give each request or job its own. `QueryContext::set()`
sets a context for the whole process: in a worker the user of one request would still be there in the next, unless
`QueryContext::clear()` is called. Where requests run at the same time in one process, in fibers or coroutines, pass the node
itself instead of a context.

A property of a context can be compared with and selected, once it is known what the context is:
`QueryContext::get('customer', Customer::class)->name`. A property further on, like the name of a friend of it, cannot. A data
server does not know the contexts of who asks, so `RemoteDataset` refuses such a query: read the value first, with a query of
its own, and use it.

## Literals of other datatypes, and extensions

A literal of a datatype that PHP has no value for is a `TypedLiteral`: its text and the datatype. The property names it:

```php
// examples/bookshop/src/Shapes/Review.php
    /** A literal that PHP has no value for: the shape names its datatype. */
    #[LiteralProperty(path: Shop::edition, datatype: Shop::EditionCode)]
    public ?TypedLiteral $edition;

    /** The pages it is about. The class says which datatype that is. */
    #[LiteralProperty(path: Shop::about)]
    public ?PageRange $about;

    /**
     * An array does not say of what it is, so the datatype has to be named.
     *
     * @var list<PageRange>
     */
    #[LiteralProperty(path: Shop::skipped, datatype: Shop::PageRange)]
    public array $skipped;
```

```php
use Linked\TypedLiteral;

$reviews = Review::select(fn($r) => [$r->stars, $r->edition]);
$reviews->where(fn($r) => $r->edition->equals(new TypedLiteral('2nd', Shop::EditionCode)));
Review::create(['book' => $book, 'stars' => 4, 'edition' => new TypedLiteral('2nd', Shop::EditionCode)]);
```

Such a property takes no plain text and no other datatype. `equals()`, `oneOf()` and `isDefined()` work on it. **`notEquals()`,
`notOneOf()`, `gt()` and the like find nobody**: in SPARQL, a store that does not know the datatype has no answer to them. Negate
the equality instead:

```php
$second = new TypedLiteral('2nd', Shop::EditionCode);
$reviews->where(fn($r) => $r->edition->equals($second)->not());                                        // others, and those without one
$reviews->where(fn($r) => $r->edition->equals($second)->not()->and($r->edition->isDefined()));         // others
```

An **extension** does. It gives a datatype a class, and the query language functions that a store has for it. The value is a class
that reads the text:

```php
// examples/bookshop/src/PageRange.php
/** Pages from one to another, `12-40`. */
final class PageRange extends TypedLiteral implements ParsedLiteral
{
    public function __construct(public readonly int $from, public readonly int $to)
    {
        parent::__construct("$from-$to", Shop::PageRange);
    }
```

The functions are methods of another, with types like all others. `LiteralSet` is the class to extend for the aggregates over
many values:

```php
// examples/bookshop/src/PageRangeExpression.php
/** What a query can ask of a property that is a {@see PageRange}. */
final class PageRangeExpression extends TypedExpression
{
    public function overlaps(PageRange|Operand $other): BooleanExpression
    {
        return $this->call(BooleanExpression::class, 'pages.overlaps', $other);
    }
```

It is registered before the shapes that use it. A package does so in a file that Composer loads, `autoload.files`:

```php
// examples/bookshop/bootstrap.php
// What the shop adds to the query language: a value type, and functions that its store has.
QueryExtensions::register(new QueryExtension(
    'pages',
    functions: ['overlaps' => Shop::pagesOverlap, 'length' => Shop::pagesLength],
    datatypes: [new ExtensionDatatype(Shop::PageRange, PageRange::class, PageRangeExpression::class)],
));
```

Then a query uses it like what is built in, and says that it needs it:

```php
use Bookshop\PageRange;

echo Review::select(fn($r) => ['stars' => $r->stars, 'pages' => $r->about->length()])
    ->where(fn($r) => $r->about->overlaps(new PageRange(12, 40)))
    ->toJson();
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/bookshop/Review",
  "op": "select",
  "requires": ["pages"],
  "fields": [
    {"stars": {"customKey": "stars"}},
    {"value": ["pages.length", {"@path": "about"}], "customKey": "pages"}
  ],
  "where": ["pages.overlaps", {"@path": "about"}, {"@value": "12-40", "@type": "https://bookshop.example/ont/PageRange"}]
}
```

- A query with a function of an extension goes only to a dataset that has the name of the extension in `supports()`. A
  `RemoteDataset` has none yet, so it refuses the query. A value alone needs nothing, and goes to every store.
- A create cannot call a function: create the node, then update it.
- In an answer the property is a `PageRange`. A text that `parse()` throws on is a plain `TypedLiteral`, so that one wrong value in
  the store does not fail the rest.
- PHPStan reads the extension from the same file, so `$r->about->overlaps(5)` is an error before the program runs.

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
{"v": "1.11", "shape": "https://acme.example/shape/Task", "fields": ["title"]}
```

A query stays with the catalog of its shape: relations, superclasses and data are looked up there, and what the catalog
lacks is unknown, also when a class is registered for it. In core a catalog is made active for a function
(`withShapeCatalog`); here it is a value, so it cannot show up in another request that runs at the same time.
`$catalog->get(Book::class)` is the catalog's version of a shape that has a class. A query goes to the store that was named for
its IRI, `LinkedStorage::setDatasetForShapes($store, ['https://acme.example/shape/Task'])`, or for the nearest shape that it
extends, and else to the default store.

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
AudioBook: minutes, tracks, title, isbn, price, published, author, genre, chapters, label, type
Author: name, website, label, type
Book: title, isbn, price, published, author, genre, chapters, label, type
Chapter: title, pages, label, type
Customer: name, email, wishes, label, type
Review: book, stars, edition, about, skipped, recommended, label, type
```

A shape is known to the program once it is used. To list or sync them, all have to be registered at start-up:
`Shapes::discover()` takes a directory, `Shapes::register()` names. `discover()` fails when a shape in the directory cannot
be loaded, so that a sync never takes it for one that is gone.

A sync writes them to a store as SHACL, so that other programs can read them there. Each package has a graph of its own,
with a hash, and only those that changed are written. Run it when you deploy, as
[`sync.php`](examples/bookshop/sync.php) of the bookshop does, which writes the [ontologies](#ontologies-in-the-store) too:

```php
// examples/bookshop/sync.php
// Run it at every deployment: it writes what changed to each store that needs it.
$syncs = [
    'ontologies' => OntologyGraphs::syncRouted(),
    'shapes' => ShapeGraphs::syncRouted(appGraph: 'https://bookshop.example/graph/shapes', appPackage: 'bookshop'),
];

foreach ($syncs as $what => $sync) {
    foreach ($sync->targets as ['dataset' => $store, 'result' => $result]) {
        echo "$store: $what of ", implode(', ', $result->written) ?: 'nothing', "\n";
    }
    foreach ($sync->failed as ['dataset' => $store, 'error' => $error]) {
        fwrite(STDERR, "$store: {$error->getMessage()}\n");
        $status = 1;
    }
}
exit($status ?? 0);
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

## Ontologies in the store

A query for books finds audio books only when the store knows that `shop:AudioBook` is a class under `shop:Book`. That is in
the Turtle file of the ontology, which the enum names: `data: ['../data/shop.ttl']`, relative to the file of the enum.

```turtle
shop:AudioBook a owl:Class ;
    rdfs:label "audio book"@en ;
    rdfs:subClassOf shop:Book .
```

A sync writes the files of every registered ontology to the store, each package as one graph, when they have changed:

```php
use Linked\Ontology\OntologyGraphs;

$result = OntologyGraphs::sync($dataset);
echo implode(', ', $result->written);
```

```text
@_linked/core, bookshop
```

It needs a parser for Turtle that this library does not bring: `composer require pietercolpaert/hardf`. The first package is
that of Linked itself.

- `syncRouted()` writes to every store that needs an ontology: where the nodes of the package's shapes are, and those of its
  classes. As with shapes, look at `failed` of the result.
- `LINKED_ONTOLOGY_GRAPH` in the environment, or `GraphTargets::set()`, takes `package`, which is what it is when it says
  nothing, or the IRI of one graph for all of them. The default graph is not possible here.
- A file that cannot be read gives a warning. That ontology stays in the store as it was, and its package is in `skipped`.
- Before it writes to a store for the first time, it tries whether the store infers from these graphs, with two small graphs
  that it removes again. When the store does not, there is a warning, and queries miss the nodes of the classes below.
- `dropOrphans: true` drops the graphs of all packages that are not registered, so it is only for the one program that
  registers every package.
- A dataset of your own has to be a `GraphDataset`. When its data has another root than `https://linked.cm/`, let it be a
  `DatasetWithRoot`, for the two graphs.

## PHPStan and editors

The [PHPStan](https://phpstan.org) extension knows what everything in a closure and in a row is: `$b->titel`,
`$b->published->ucase()` and `$row->price->format('Y')` are errors, and so is a query that is
written down and never sent. It does not know the values: a name in a string, as in `FieldSet::for(Book::class, ['titel'])`, is
found when the program runs. With `phpstan/extension-installer` it works at once; without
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

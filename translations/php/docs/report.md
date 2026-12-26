---
summary: Core's query DSL, shapes, ontologies, syncs, routing, data server client, configuration file and shape catalogs for PHP, with output that is byte-identical to the wire contract 1.11.0.
packages: [core]
---

# The PHP library

## PR

### Summary

`translations/php` holds a Composer package, `linked-fw/core`: core's shapes and query DSL for PHP, with ontologies, stores and typed answers. This is the bookshop of [`examples/bookshop`](../examples/bookshop), which the tests run against two data servers. It brings two of its own: `php examples/bookshop/server.php`, and in another terminal `php examples/bookshop/run.php`.

An ontology is an enum, and its terms go wherever a node goes:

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

A shape is a class. Its types and attributes say what its nodes look like and what is allowed:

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

At start-up the application says what there is, and where it is kept. Here customers have a store of their own:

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

A query is a chain of closures. Its answer has the fields that were selected, with their types:

```php
// examples/bookshop/run.php
// A read. Each row has the fields that were selected, with their types.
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

foreach ($rows as $row) {
    printf("%s by %s, %s, %.2f, %d chapters\n", $row->title, $row->author?->name, $row->published?->format('Y'), $row->price, \count($row->chapters));
}
```

```text
North by Ferry by Moa Berg, 2024, 14.50, 2 chapters
```

This is what the server of the books gets:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/bookshop/Book",
  "fields": ["title", "price", "published", "author.name", {"chapters": ["title"]}],
  "limit": 10,
  "where": {
    "genre": {"@id": "https://bookshop.example/ont/Travel"},
    "price": {"<=": 20}
  },
  "sortBy": [{"title": "ASC"}]
}
```

Changes are computed, checked and sent the same way. The second one goes to the store of the customers:

```php
// examples/bookshop/run.php
// Changes: a value computed from the old one, and one node added to a set.
Book::update(fn($b) => ['price' => $b->price->times(0.9)])->where(fn($b) => $b->published->lt(new DateTimeImmutable('2020-01-01')))->exec();
Customer::update(['wishes' => ['add' => new Node($book->id)]])->for('https://bookshop.example/customer/7')->exec();
```

And who has the book on the list:

```php
// examples/bookshop/run.php
// Customers are in a store of their own; which one is not said here.
$fans = Customer::select(fn($c) => $c->name)->where(fn($c) => $c->wishes->some(fn($w) => $w->equals(new Node($book->id))))->exec();
echo \count($fans), ' on the list: ', implode(', ', array_map(fn($fan) => $fan->name, $fans)), "\n";
```

```text
2 on the list: Quinn, Jinx
```

A script for the deployment writes the ontologies and the shapes to every store that needs them, each package as a graph of its own, when they have changed:

```php
// examples/bookshop/sync.php
// Run it at every deployment: it writes what changed to each store that needs it.
$syncs = [
    'ontologies' => OntologyGraphs::syncRouted(),
    'shapes' => ShapeGraphs::syncRouted(appGraph: 'https://bookshop.example/graph/shapes', appPackage: 'bookshop'),
];
```

What a shape does not allow is refused before anything is sent:

```php
// examples/bookshop/run.php
// What the shape does not allow is refused before anything is sent.
try {
    Book::create(['title' => 'Untitled', 'isbn' => '12-34', 'price' => -1.0, 'author' => ['name' => 'Nobody'], 'genre' => Shop::Book])->exec();
} catch (ValidationException $error) {
    echo $error->getMessage(), "\n";
}
```

```text
Book.isbn must match /^97[89][0-9]{10}$/; "12-34" does not.
Book.price must be greater than 0, not -1.
Book.genre must be one of <https://bookshop.example/ont/Fiction>, <https://bookshop.example/ont/Poetry>, <https://bookshop.example/ont/Travel>.
```

What it writes is the same as what core writes, byte for byte:

- **Queries:** 1226 of the 1227 queries of the wire contract, version 1.11.0; the last one has no counterpart in PHP. Of the 233 queries that core refuses, 231 are refused here too, and 2 are written in the form that the contract asks for.
- **Shapes:** all 182 cases about the registry, Turtle, hashes and syncs.
- **The rest:** all cases about answers, the data server, routing, the configuration file, prefixes, catalogs, Turtle files and the syncs of ontologies and shapes as whole graphs, but for the few that PHP cannot express. In four of them this library does something else than core, which the contract allows; they are listed under "Where cases differ".

Nothing outside the folder changes, except for one new workflow.

### Changes

- **Shapes and the DSL**: `#[LiteralProperty]` and `#[ObjectProperty]` with core's options, and every query of core's DSL.
- **Ontologies**: enums of terms, those that core has, `Package::registerOntologies()`, the prefix map, and the sync of their Turtle files to every store that needs them.
- **Stores**: `LinkedStorage` routes each query by its shape, with transactions over several stores. `RemoteDataset` speaks to a data server, over curl or an HTTP client of yours (PSR-18). `DatasetsConfig` reads the stores from the file that core uses too.
- **Answers**: rows with the types of the shape. A field that was not selected is an error, not `null`.
- **Conditions across nodes**: the closure around a condition gives the outer node, `$b->chapters->some(fn($c) => $c->title->equals($b->title))`. `Review::match(…)` asks about nodes that no relation leads to, and `sharedAs()` makes paths end at the same node.
- **Literals of any datatype**: `TypedLiteral`. A package can give a datatype a class and add functions to the query language, with `QueryExtensions::register()`; `examples/bookshop` does so for ranges of pages.
- **Shape catalogs**: shapes as data, several with one IRI, and queries on them.
- **The shapes themselves**: list, print as Turtle, hash, and sync to every store that has nodes of them, as whole graphs, which works through a data server.
- **Tooling**: a PHPStan extension, so `$b->titel`, a text method on a date or a wrong field of a row is an error before the program runs. `bin/linked-ide-helper` writes a file that lets editors complete the properties.
- `FEATURES.md` lists each feature and how it reads in PHP; `README.md` is the guide. The code of both the guide and this text is run by the tests.
- `.github/workflows/translations-php.yml`: tests and PHPStan on PHP 8.2 to 8.5. All actions are pinned to commits.

Three things to know when you use it:

- `forAll([])` is nobody: it sends nothing. Only `forAll()` without a list is every node, and an update or a delete of everyone takes no list at all.
- A value that an update computes and that has no result leaves the old one in place.
- Upgrade a server before its clients. One from before this contract refuses most of what is new, but it reads a typed literal in a condition as another value, and then finds nothing, or with `notEquals()` everything.

PHP 8.2 or later; no dependencies. Only the sync of ontologies needs one, the Turtle parser [`pietercolpaert/hardf`](https://packagist.org/packages/pietercolpaert/hardf), and says so when it is not there.

### Where it differs from core

- **It refuses where core loses something without a word**: a node in a place where core writes `{}`, two fields with one name, a text compared with a number. All of them are listed under "Refused here only".
- **It writes a few queries that core's builder cannot.** They are listed under "Beyond core"; core reads each of them and writes the same JSON again.
- **`exec()` waits for the answer**, as PHP does. There are no live queries.
- **A shape catalog is a value**, where core makes one active for as long as a function runs. So one cannot leak into another request of the same process.

### Not in this package yet

- The package is not published.

### Verification

`composer check`:

- PHP-CS-Fixer: nothing to fix. PHPStan at level max, on source, tests and example, for PHP 8.2 to 8.5: no errors.
- PHPUnit: `OK (2978 tests, 10542 assertions)`, with `1226 cases produce the same JSON, 231 are refused, 2 refusals are met by taking either order, 1 not expressible` and, for the shapes, `182 cases give the same`. No test is skipped.

Against the contract's reference server, which runs core's SPARQL store:

- Of the 163 cases about answers that it can answer, 158 give the values of the contract. The other five differ on purpose: an update of all nodes gives `null`; a delete without a shape and three queries with `sharedAs()` are refused before they are sent, because a data server does not list those features.
- `sync.php` of the bookshop, with a server for each store: the first run writes the graphs of ontologies and shapes, the second writes nothing, and a query for books then finds the audio book as well. With the same calls, a changed ontology rewrote only its own graphs, a package that was gone was dropped with `dropOrphans`, and one that goes to the other store now was dropped in the default store. All of it was read back with queries.

The five queries of the example were read by core, which wrote the same JSON again.

Cases that are not in the contract were written in TypeScript and in PHP and compared. The last two were compared with core as it was at contract 1.10.5 and as it is at 1.11.0, all others with an earlier one:

- 307 queries and shapes made for a review, with shapes that no fixture has: 226 give the same, 51 are refused by both, 23 are beyond core and 6 are refused here only. One differs, because core then kept only the last of two `where()`.
- 128 queries on contexts, casts, filters and the arguments of every kind of method: nothing but equal results, queries beyond core and refusals from the list below.
- 114 more queries that combine features, and 5 difficult shapes with their hashes, Turtle and syncs: the same, but for the order of the built-in shapes, which in core follows the order in which its modules load; PHP has that of the contract.
- 96 more on boolean properties alone, casts and counts in computed values, filters before a count and steps in a transaction: equal results, refusals, or queries from the list beyond core.
- 106 more on contexts that change while a query is written, on properties of which only the node kind is known, on `having()` and on casts before an empty selection: the same.
- 12,000 generated Turtle files, right and wrong ones, against N3.js, the parser that core uses: the same N-Triples, in the same order, or refused by both, but for names without a base and graphs in braces, which are refused here only.
- 410,000 generated patterns, half of the later 200,000 with the flag `u`, each against texts, in Node and in PHP: what is stored is always the same, and what matches is the same but for the differences under "Limits".
- About 100 with core as it was at contract 1.10.5, on counts, casts, filters, contexts, boolean properties and steps in a transaction: equal results, refusals of both, or queries from the lists below.
- 349 with core at contract 1.11.0, on paths of an outer node, `match`, shared ends, quantifiers without a condition, typed literals and extensions, among them a path as the argument of each function: equal results, refusals of both, or queries from the lists below. What is beyond core was read by core, which wrote the same JSON again.

### What a data server does not take

The README says it where one reads how to write: a create with an IRI of one's own is answered with 403, an update of a node that is not there gives a row all the same, a change of many nodes does not say how many, and a write or a commit without an answer has an unknown outcome.

## Details

### Structure

Shape metadata (`Meta`) feeds the typed DSL (`Query`, `Graph`). The DSL builds a query model without behaviour (`Model`), and `Encoding` turns that into JSON objects that `Json\JsonWriter` writes. Each rule of the wire format has one place. The oddities of the contract's section 19 have a comment where they are reproduced.

For the shapes layer, `Shacl\ShapeData` turns metadata into the data of a create. The sync gives that to the DSL as an ordinary `NodeShape::create()`, the hash is taken over it, and `Text\TurtleWriter` writes it as Turtle after the same validation. The shapes that describe shapes (`Shacl\NodeShape`, `Shacl\PropertyShape`, …) are declared like any other.

`JsonWriter` exists because `json_encode` cannot give the same bytes: it writes `1.0e+21` where JavaScript has `1e+21`. It also refuses what would change on the way: invalid UTF-8, `NAN`, and integers that no double holds.

`Dispatch` sends a query to the datasets that `LinkedStorage` names for it. `Result\RowShape` is made from the query and says how to read each field of the answer, so what does not fit is refused with the name of the field. `Meta\WireReader` checks the shapes of a catalog before anything is made of them.

`Ontology\OntologyGraphs` and `Shacl\ShapeGraphs` are the two syncs of whole graphs. They share `Graph\Records`, which reads what a store has and writes one graph, and `Graph\Routed`, which runs a sync for each store and then cleans up. `Text\Turtle` is the only class that knows the Turtle parser. `Ontology\InferenceProbe` tries what a store infers from.

An answer, a configuration file and a catalog are input from outside: their depth and size are limited, nothing in them is loaded as a class, and no token is in a message or a dump.

### Not expressible

`select.size/label`. Core has a second way to name a count, `.as('name')`, whose name does not reach the JSON. In PHP a name is the key of the array, and does.

Of the other layers: the names that core's generator gives to terms (nothing here generates an enum), registering an ontology without a name or a namespace, a catalog that is made active, and reading the JSON of a query.

### Where cases differ

The tests name each of these, and check what PHP says instead.

| Case | Core | Here | Why |
| --- | --- | --- | --- |
| `turtle.other/graph` | the triples outside the braces | the file is refused | Triples would be lost without a word; the contract allows it |
| `routing.transactions/block-outside-unknown` | no warning | the same steps, and a warning that a query ran outside the transaction | PHP sees it, and it is nearly always forgotten |
| `store.contexts/unset-where`, `store.contexts/unset-grouped` | `null` | an empty list | The type of the answer is a list; the contract allows it |

### Beyond core

Core's builder fails on these or has no way to say them. Core's own reader takes what PHP writes and gives the same bytes again, checked for a query of every row (`fromJSON`, and `parseGraphQuery` and `parseTriplesQuery` for the last two).

| Query | What core's builder does |
| --- | --- |
| A path that is filtered, then goes through a cast; casts one after the other | fails, or writes no field |
| A relation, or the node itself, compared with another path of the same node or with a relation of a context: `bestFriend.equals(firstPet)` | fails, "circular structure" |
| A property as it is as an argument of a computed value, or of `Expr`: `Expr.concat(p.name, 'x')`; the same with a property of a context | fails, "Invalid expression input" |
| Methods on the literal in its own filter: `name.where(n => n.strlen()…)`, and comparing it with another property there | has no such method, or fails |
| `Expr.not` of `some`, `every` and `none`; a condition on related nodes as the second in `and()` or `or()` | fails |
| A count in arithmetic (`friends.size() + 1`), and `isDefined()` on it | has no such method |
| `having()` with every method and operator, also on a minimum, and on keys that are relations or many literals | has `equals` and the like only |
| `equals()` with a literal on a relation that may hold literals (`IriOrLiteral`), one or many | refuses it |
| Field sets nested in nested field sets, as arrays; paths as names with dots, `$type` among them; a component of fields that is a function | refuses it |
| A `Node` as the name of a graph, also in `from()` | refuses it |
| A boolean property joined with a condition on related nodes after it: `isRealPerson.and(friends.some())` | fails, "Invalid expression input" |
| A count of an outer node in arithmetic; `type()` of nodes that were filtered, matched or given a shared name | has no such method |
| A shared name for a path nested in a field set, `['friends' => ['hobby as h']]` | fails, "path.split is not a function" |
| `isDefined()` in `having()`, on a key or on an aggregate of an extension | has no such method |
| A graph update for a context; triples of a node by its prefixed name | fails |

### Refused here only

Core writes something for each of these, but not what was asked, or something that finds nothing. The message says what to write instead. What core refuses as well is not listed.

| Query | What core writes |
| --- | --- |
| A filter, a name, a count, a computed value or a selection in fields nested under a relation | the path, or a filter on the wrong step |
| Two computed fields, or one path with and without a filter, put together with `add()` or `merge()` | the first |
| A relation or a node as the argument of a computed value, `Expr.concat(p.bestFriend, 'x')` | `{}` |
| An empty name for a field | the field without a name |
| `oneOf(['x'])` on a relation, and `having()` with a literal on a key that is one | a literal, which no node is; core's `equals('x')` is refused too |
| Two different fields with one name, of which one was given it | both |
| A field that is called `id` | it; its value takes the place of the IRI of the row |
| A row or a context of a shape that has nothing to do with that of the relation it is given to | the node |
| A second `for()` or `forAll()` on one update, upsert or delete | only the last |
| A literal of another kind than the property it is compared with, or a count compared with a node | it, and nothing is found |
| In a sub-select: a path of an outer node that has several values | it, though section 8 of the contract says that it is refused |
| A shared name on a count, on a path of an outer node, on a set before `min()`, or an empty one in a list of labels | the query without the name |
| A property as the argument of `Expr.not()` that is no condition | it |
| A text, or a literal of another datatype, for a property that has a datatype of its own; a typed literal for a property that is a `string` | it, unchecked |
| A function of an extension in a create | it, without saying that it needs the extension, so any store takes it |
| `null` as the list of `forAll()` | every node |
| A Turtle file with a name without a base, `<bird>`; one that is not UTF-8 | the name as it is, which no store takes; other characters |
| The time of change of a graph record | it, although its own check refuses it when it is sent |

### Findings about core and the contract

- **Case `fixtures.counts/count-by-context-subject`**: its JSON has the id of a context that core's fixture file sets. Neither `ts` nor a note says so; the PHP case sets it.
- **`FieldSet.merge` and `add` lose fields.** All computed fields count as the same path, so `merge([{a: strlen(name)}, {b: strlen(hobby)}])` keeps `a` only. No case shows it.
- **A node in a computed value** (`Expr.concat(p.bestFriend, 'x')`) is written as `{}`.
- **An outer path with several values in a sub-select** is written, `p.friends.select(f => ({x: p.friends.name}))` gives `{"@path":"^.friends.name"}`, though section 8 says that it is refused.
- **A shared name is lost without a word** in `p.friends.select(f => [p.name.as('x')])`, `p.friends.size().as('x')`, `p.nickNames.as('x').min()` and `{path: 'hobby', as: ''}`. A nested one, `{friends: [{path: 'hobby', as: 'h'}]}`, fails with "path.split is not a function".
- **The order of `requires`**: section 7 puts extensions after the names of core, and core writes `["min","span","sharedNodes"]`. This library does what core does. No case has both.
- **`minus(p => Article.match())`** writes the id `…/Shape.$match/<shape>`, which the contract does not mention.
- **A create that calls an extension**, `Booking.create(b => ({during: b.during.widen(1)}))`, is written without `requires`; the contract says that it cannot call one.
- **`select.preload/field-min`** answers with a bare number under the name of the relation.
- **A blank node in an answer is a bare text.** Core's SPARQL store answers `["b71835c1…"]` for a relation to one, where a node is `{"id": …}`, so it cannot be told from a literal. A select of `rdfs:subClassOf` on classes with OWL restrictions is refused here for that, as the contract asks.
- **An update of all nodes** answers with a node without an IRI. Here it is `null`.
- **Shapes registered at run time** (`registerRuntimeShapes`) do not work in nested data or in paths through relations; in a catalog they do.

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | Shapes | How to declare | Typed properties with attributes, on a class that is never instantiated | Docblocks, a configuration array | Refactoring, completion and reflection work on it |
| 2 | Shapes | What the type means | Not nullable is required; `array` is many, and has to say of what | Every option written out | The declaration reads as PHP; an override is always possible |
| 3 | Shapes | Where a shape's IRI comes from | A package registered for a namespace, or named on the shape | Always written out | Matches core's packages |
| 4 | Select | List and map are one type | A list has no names, string keys are names, a mix is refused | Name the rest `0`, `1` | A field called `0` is never meant |
| 5 | Select | Closure or strings | Closures only. Names from outside go through `FieldSet` and `$node->{$name}` | Also `where('age', '>=', 18)` | One form, that of core; PHPStan and editors know what is in it |
| 6 | Conditions | `where()` twice | Adds; there is no `andWhere()`, and no `orWhere()` | Replace the first | The rule for every translation. After two conditions, an `orWhere()` could mean two things; `->or(…)` inside the closure means one |
| 7 | Conditions | Quantifiers come first on the wire | Written in either order, in `and()`, `or()` and a second `where()` | Refuse the other order | The rule for every translation; the meaning is the same |
| 8 | Conditions | A string where a node is meant | A string is a literal, a node is `Node`; `for()` and `delete()` take both | Guess from the prefix | A guess would write another query without a word |
| 9 | Ids | Prefixed names | Expanded where core expands them. A new node, a graph or a term of a triple is written as given; `Node::of('ex:moa')` expands | Expand everywhere | The same bytes as core for the same text |
| 10 | Naming | Core has two names for many methods | One name each, always one of core's | Aliases | One way to read a query |
| 11 | Naming | `strlen`, `ucase`, `size`, `$type()` | Core's names; `type()` for `$type()` | `length`, `upper`, `count` | Who knows one language can read the other |
| 12 | Mutations | Clearing a required property | `null` is refused, `Clear::EvenIfRequired` does it | Only `null` | Core has the difference between `null` and `undefined` |
| 13 | Mutations | When data is checked | When it is given, with all violations at once | When it is serialized | The stack trace points at the mistake |
| 14 | Numbers | Integers above 2^53 | Refused when no double is equal | Written with other digits | Data would change without a word |
| 15 | Dates | Finer than milliseconds | Cut off, in UTC | Refused | What every JavaScript client does |
| 16 | Reads | No subject | `null`, `0` or `false` without sending, as in core | Send it | There is nothing to ask |
| 17 | Graphs | `update(iri).set(…)` | `update([…])->for($graph)` | Core's order | The same order as every other update |
| 18 | Tooling | Properties exist in closures only | A PHPStan extension and a helper file | Annotations on each shape | Nothing is written twice |
| 19 | Registry | PHP loads a class when it is used, so an app does not know its shapes | `Shapes::discover($directory, $namespace)`, or a list of classes; using a shape registers it too | Read Composer's class map | No dependency on how the app is installed, and no surprise loading |
| 20 | Registry | Two classes with one IRI | Refused; only a built-in shape can be replaced | Replace, as core does | In PHP it is a copied class or a wrong package, not a module that is loaded twice |
| 21 | Registry | A sync of some shapes, tests | `Shapes::with([…], fn)` | A registry object to pass along | `Person::select()` needs none anywhere |
| 22 | Sync | What a plan is | A list of `SyncTask`, run one by one; `ShapeSync::one()` runs at once and says whether it wrote | Run everything | Progress and errors per shape stay with the app |
| 23 | Sync | The answers to writes | Not read | Decode them like others | A store may answer a write with anything |
| 24 | Sync | Shapes of one's own as data | `Shacl\NodeShape::node([…])`, with the labels of the metamodel | A second form with the names of the metadata | One vocabulary for what is stored |
| 25 | Contexts | When a context is read | As the contract has it: in `for()` and `forAll()` at the call, where `for()` keeps the name when there is no value; in `remove` when the query is written as JSON | All at the call | The same bytes as core, also when the context changes in between |
| 26 | Contexts | They are static, and a worker lives long | `QueryContext::with('user', $user, Person::class, fn)`, and `clear()` | A context object to pass along | A query needs none anywhere; the README warns of workers and coroutines |
| 27 | Mutations | A second target: `for(a)->for(b)`, `for(a)->forAll()`, `delete(a)->all()` | Refused, as in the other translations. The cases `update/last-target-wins`, `update.bulk/one-after-one`, `/all-after-one` and `/one-after-where` are met by the query that results | The last one counts, as in core | Forgetting a target can change every node |
| 28 | Fields | Names that are whole numbers | Written first, in ascending order, as JavaScript does | Refuse | The same bytes for the same names |
| 29 | Shapes | What a `pattern` means | What it means in JavaScript, translated for PCRE | PCRE's own meaning | Data that core takes must not be refused here |
| 30 | Shapes | How a `pattern` is written | Plainly; stored as `RegExp.source` gives it | As it is stored | A developer need not know the stored form, and hashes agree |
| 31 | Shapes | A redeclared property with an enum, or with a type of one value | The type counts again, for `in` and for `#[DisallowProperty]` | Only what the attribute says | It is written there |
| 32 | Queries | `foreach` over a property or a query | Throws, with what to write instead | PHP loops over nothing | A mistake that nobody sees |
| 33 | Shapes | Two properties with one name on the wire, also one of a parent | Refused when the shape is read | The last one wins | One of them could never be read |
| 34 | Conditions | A boolean property alone | Written where core writes it: first, or joined to another one. Refused after a computed condition, beside a quantifier, in `Expr::not()` and `Expr::ifThen()` | Write `{"@path":…}` there too | Core refuses it there and cannot read it; `->equals(true)` says the same |
| 35 | Queries | A step after `inTransaction()` | Refused; it comes last. The same id again changes nothing | Keep the transaction | Core loses it there; the order is easy to follow |
| 36 | Graphs | The order in a patch | `patchContent(['insert' => …, 'delete' => …])`, written in the order given; an empty one is refused | Named arguments, which have no order | The same bytes as core |
| 37 | Registry | Two shapes with one IRI, given to `ShapeTurtle` | Refused, naming both, as when registering | Write both | They would become one shape in the store |
| 38 | Sync | Only the shapes of the library itself are registered | With `OrphanScope::All`, `ShapeSync::all()` throws and names `Shapes::discover()`. Otherwise it does what core does, and deletes nothing | Always refuse | Only `All` would delete every other shape; the README says how to see what a sync covers |
| 39 | Queries | Generators | Read once, where many values are compared with; refused as the value of a property | Read them there too | A value of a property is an array, as in the declaration |
| 40 | Shapes | The default package | There is none: a shape names its package, or its namespace is registered with one | Derive it from the file or the script | It cannot depend on how the program is started |
| 41 | Shapes | The flags of a `pattern` | `i`, `m`, `s` and `u`, stored in JavaScript's order. With `u` what JavaScript refuses is refused | Also `g`, `y`, `d` and `v` | The first three change nothing about whether a text matches, and `v` is another syntax |
| 42 | Queries | Very deep nesting | Refused with a `QueryException` above 20,000 levels, wherever it is built | Leave it to PHP | PHP frees nested objects on the stack of the process, and crashes without a message somewhere above 40,000 |
| 43 | Shapes | `Shapes::discover()` | Reads from each file which classes it declares, and fails when one cannot be loaded, is in another namespace or lacks `#[LinkedShape]` | Pass over what does not load | A sync with a shorter list would delete live shapes |
| 44 | Shapes | A relation known by a class that no shape has | `some()` on it is written `.as(Shape)`, as core does | Leave the cast out | The bytes may not depend on whether the shape of that class is registered |
| 45 | Conditions | Order and arithmetic on a backed enum | Allowed: they work on its value, which is what is sent | Refuse | PHP enums have no order or arithmetic of their own that could be meant |
| 46 | Shapes | The datatype of a PHP `string` | None in the shape, as in core and the other translations; `datatype: Xsd::string` gives it one. Data still has to be a string | `xsd:string` | The same shape would have another hash, and two apps would overwrite each other's at every sync |
| 47 | Contexts | A property of a context without a value | Refused when it is read, as in core. Once read, the query keeps it, also when the context is cleared | Write it | Core has no JSON for it |
| 48 | Graphs | The key order of a content | `Content::turtle()` and `nTriples()` write `mediaType` first; `Content::of([…])` keeps the order of the array | One order only | The contract keeps the order of the caller |
| 49 | Ontologies | What a vocabulary is | A backed enum with the trait `Terms` | A final class with constants | A term is a value of its own type, so a text cannot be taken for a node; constants of classes would be texts. Attributes and queries take both |
| 50 | Ontologies | A term with a name that PHP cannot have | Only `class` is reserved for an enum case: `class_` | A prefix for all | The others read as in the vocabulary |
| 51 | Ontologies | Making the enum from Turtle | No generator | One like core's | A vocabulary is short to write, and a generator needs a Turtle reader |
| 52 | Shapes | One attribute or two | `#[LiteralProperty]`, `#[ObjectProperty]`, and `#[LinkedProperty]` for both | One `#[Property]` | Core's names; an option that does not fit is an error of PHP itself |
| 53 | Answers | Rows or shapes | Read-only `Row` objects with the selected fields; any other field throws | Objects of the shape's own class | A shape object would have properties that were never read, and nothing tells them from empty ones |
| 54 | Answers | A date without a zone | UTC, as `DateTimeImmutable` | The zone of the process | The same answer everywhere |
| 55 | Answers | An update of many nodes | `null` | A row without an IRI, as in core | There is no node to speak of |
| 56 | Answers | `null` where a list belongs | Refused | An empty list | No answer would pass for no data |
| 57 | Answers | A value that does not fit the shape | `ResultException` with the name of the field | Convert it | A wrong value would go on as a right one |
| 58 | Routing | Routing is the state of the process | `LinkedStorage` is static, with `reset()` | An object to pass along | As in core, and as with the shapes. A dataset can be given to `exec()` |
| 59 | Routing | When a store is first contacted | At the first query or transaction | When it is set | Setting up an application sends nothing |
| 60 | Routing | Notices about a store | `E_USER_WARNING` | A logger | Every framework shows it, and it adds no dependency |
| 61 | Data server | HTTP | curl, or a PSR-18 client of the application | Streams too | curl has what is needed, and is almost everywhere |
| 62 | Data server | Limits | TLS verified, no redirects, nothing sent twice, 5 seconds to connect, 64 MiB an answer | Leave them to curl | An answer is input from outside |
| 63 | Data server | Its address | Only `http` and `https`, without a user or a query | Take any | A token belongs in the header |
| 64 | Data server | Grouping, `min` and `max` | Always sent; what the server says is shown | Refuse unless `ping` lists them | The server knows what its store can do |
| 65 | Configuration | Names of stores | Looked up among those that the application gives; never loaded as a class | Load the class of that name | A file must not choose what code runs |
| 66 | Configuration | The settings for graphs | A warning that nothing reads them there | Pass over them | As in core: where shapes go is said for the process, not for a store |
| 67 | Catalogs | How a query gets its catalog | From the shape: `Select::of($catalog->get($iri))` | `withShapeCatalog()`, active for a function | Nothing can leak between requests or fibers |
| 68 | Catalogs | Two catalogs in one query | Refused | The first one counts | Two versions of a shape would be mixed |
| 69 | Catalogs | Shapes registered at run time | A catalog | `registerRuntimeShape()` | One way, and one that also works in nested data |
| 70 | Catalogs | A wrong shape in the data | Refused when the catalog is made; a pattern that cannot be used, when it is used | Everything when it is used | One pattern should not make a whole project unreadable |
| 71 | Tests | The code in the documentation | Run, or compared with the file it is from | Copied by hand | It cannot get out of date |
| 72 | Syncs | The call | `ShapeGraphs::sync()` for one dataset, `syncRouted()` for all | Functions named as in core | PHP has no modules to put a function in |
| 73 | Syncs | Where the setting for graphs is read | From the environment when it is first needed; `GraphTargets::set()` goes before it | Only when the application sets it, as in core | In PHP the application is the host that core leaves this to |
| 74 | Syncs | A package without shapes in `packages` | Refused | Pass over it, as in core | In one graph for all packages, a wrong name drops the shapes of the right one |
| 75 | Syncs | `dropOrphans` with only the built-in shapes registered | Refused | Drop all | The same rule as for `ShapeSync` |
| 76 | Syncs | Text of a package from a file it was built with (`turtleFor`) | Always made from the shapes | Take it from the caller | No PHP package is built with one, and the text is the same |
| 77 | Syncs | A data server that refuses a shape by itself | A `ShapeException` that names the sync to use, with the error of the server | The error of the server alone | "keepIncoming" says nothing to who did not write it |
| 78 | Dates | The day of an `xsd:date` | The day and the time on the clock of the value's own zone, written as if in UTC; read back as that day | Convert to UTC; cut off the time | A day must not move with the zone of the server. The contract asks for the day in the zone of the value |
| 79 | Data server | Connections | A new one for each request | Keep them open | curl sends a request again when an open one turns out to be closed, and a write would be done twice |
| 80 | Data server | A write or a commit without an answer | `outcomeUnknown` on the exception, `TransactionState::Unknown` | Call it failed, or rolled back | Nobody knows it, and who repeats it may do it twice |
| 81 | Queries | A query that was never sent | Reading a field, `json_encode()` and a loop throw; PHPStan reports a query that is a statement of its own | Send it when it is read | Sending has to be visible |
| 82 | Queries | What the JSON cannot say but a case of the contract has | `toJson()` writes it, `exec()` refuses it | Refuse both, or send it | The bytes stay those of core, and nobody gets a wrong answer |
| 83 | Answers | Another node than the one asked for | An error, but not for a create with a chosen IRI | Check that too | The contract has cases where a server answers a create with an IRI of its own |
| 84 | Answers | `$count` of a change of many nodes that the server does not count | 0, and the README says so | `null` | The contract has it so |
| 85 | Transactions | Warnings where a framework makes exceptions of them | Shown once, never thrown out of a transaction; `warnings()` has them each time | Let them be thrown | Half of the work would be done, and only the first time |
| 86 | Example | Its servers | `server.php` in its folder, with fixed answers | Docker and a real store | One command, and nothing to install |
| 87 | Answers | A property after `add` and `remove`, which core answers with what was added and removed | `$row->change('friends')->added`; reading `$row->friends` throws and says to read the node again | The two lists as the value | It would be a value of another type than the property has |
| 88 | Fields | A field that is called `id` | Refused, unless it is the node itself | Overwrite the IRI of the row | The row stands for its node, and the next query would change another one |
| 89 | Conditions | A literal of another kind than the property, `$m->count->equals('7')` | Refused, also in data | Send it | A store finds nothing then, and says nothing |
| 90 | Transactions | The state after a rollback, when a store without transactions kept a write | `Failed`; `RolledBack` only when nothing was written there | `RolledBack`, as in core | It would say that the write is gone |
| 91 | Data server | An empty body | An error for every request; after a write the outcome is unknown | No value | It would pass for "committed" and for "no such node" |
| 92 | Transactions | A query without the transaction, inside the function of `transaction()` | Sent, with a warning once; not when it names a dataset | Refuse it, or take it in | It may be meant, for a log that has to stay; PHP can tell where it runs, also in a fiber |
| 93 | Data server | Redirects of a client of the application | Turned off in that of Symfony; for others the README says so | Refuse unknown clients | PSR-18 has no way to ask |
| 94 | Conditions | An empty text as an IRI | Refused, also to delete or change | Send it | It is a value that is missing |
| 95 | Contexts | Where the node of a context comes from with a data server | `RemoteDataset` puts it in when it sends; `toJson()` and other datasets keep the name | Send the name | The server does not know the contexts of who asks, and refuses the name |
| 96 | Contexts | A select with a context without a value in a condition | Nothing is sent; `null` for one node, and an empty list for several, where core gives `null` for both. Counts, questions and writes throw, as in core, and an open transaction stays open | `null` for a list | The type of the answer is a list, and an empty one says as much |
| 97 | Transactions | A fiber that is dropped, or a commit while a query has no answer | Dropped in a query: rolled back. Dropped in the commit: unknown; so is a commit that an HTTP client gave up with any exception. The commit is refused until every query has its answer | Leave it to who writes the fibers | The rest would be committed without that query, and nobody told |
| 98 | Transactions | A rollback that does not arrive | The state is `RolledBack`, and every message says which store did not confirm it | A state of its own | The states are those of the contract |
| 99 | Shapes | A pattern from data | At most 5000 characters, and groups 100 deep | No limit | PCRE reads no more than about that, and a shape can come from a store |
| 100 | Transactions | A step after `inTransaction()` | Keeps the id, also `groupBy()`, `toCount()` and `toAsk()` | Refuse it | Core keeps it since contract 1.10.5 |
| 101 | Changes | `forAll()` or `all()`, and then `where()` | The filter: those of all nodes that meet it. The other order is refused | Refuse both | It says one thing only |
| 102 | Routing | What a store is named for | The IRI of a shape, given as a class or as the IRI | The class | A shape of a catalog has no class, and goes to the same store |
| 103 | Contexts | Properties of a context | Compared, counted and selected, one step far; a data server refuses them | Only with a value, as before | The JSON names the shape they are read as |
| 104 | Data server | The headers of the user | Asked for each request, in the fiber that runs the query; tested with two users at once | Kept with the dataset | A worker has one dataset for all users |
| 105 | Data server | A header value with letters outside ASCII, control characters or spaces around it | Refused, and nothing is sent | Encode or trim it | The server would read another value |
| 106 | Data server | A commit that is answered with something else than `null` | The outcome is unknown | Take it for done | Something else than the data server may have said it |
| 107 | Data server | A create with an id, answered with another id | A `ResultException`, whatever the dataset | Let it through | The answer is about another node, as for an update |
| 108 | Transactions | One inside the function of another | Independent, with a warning on the outer one | Refuse it | A library that is called may need its own, and nothing is lost |
| 109 | Data | A row of a shape that is neither above nor below that of the relation | Refused; `new Node($row->iri())` is let through | Send it | It is nearly always the wrong variable |
| 110 | Ontologies | What reads the Turtle files | `pietercolpaert/hardf`, suggested and not required | A reader of our own | From version 0.6 on it passes all cases of the contract, is a port of the parser that core uses, and gives the triples in the same order |
| 111 | Ontologies | What the parser lets pass and Turtle does not: a short text over two lines, half a character, statements about triples | Refused here, before or after it | Leave it | A quote that is forgotten would swallow what follows |
| 112 | Ontologies | The parser is not installed | A `LogicException` that names the package, before anything is sent, also when nothing changed | A warning, and the packages are skipped | It is a mistake in the set-up, and would else show at the first change only |
| 113 | Ontologies | The ontology of Linked itself | Its file comes with the package and is synced like any other, as in core | Leave it out | Stores need it to find graph records by their superclass |
| 114 | Syncs | The names | `OntologyGraphs::sync()` and `syncRouted()`, as for shapes | One class for both | They take different options |
| 115 | Syncs | The default graph for ontologies | A `ShapeException`, also from `syncRouted()` | One failure for each store | The setting is wrong for all of them |
| 116 | Syncs | The root of a store's data | An interface, `DatasetWithRoot` | A method in `Dataset` | Only the two graphs of the trial need it |
| 117 | Syncs | The trial of what a store infers from | Always done, once for each dataset object | An option to leave it out | The contract does not want it left out by default, and it takes six small queries |
| 118 | Syncs | `dropOrphans` without an ontology of one's own | Refused, as for shapes | Drop them all | Nearly always the registration was forgotten |
| 119 | Syncs | The class hierarchy in memory | None | Fill one, as core does | Nothing here would read it |
| 120 | Data | When wrong data is refused | When the query is sent or written, with the line where it was given | At `create()` | As in core; a transaction can only end by a query that reaches it |
| 121 | Data server | How to tell that a write may have been carried out | `$outcomeUnknown` on `QueryException`, the base of what a store, a commit and a transaction throw | A type of its own | It goes along when one exception wraps another, and the type can still say what went wrong |
| 122 | Queries | A path of a node further out | The argument of the closure around it | A method that names the scope | It is how core reads, and nobody has to count |
| 123 | Queries | A shape in place of a relation | `Article::match(fn($a) => …)`, only inside a closure of a query | A function of its own | It reads as in core; outside of a query it would mean nothing |
| 124 | Queries | Core's `as('name')` for paths that end at one node | `sharedAs('name')` | `as()` | In PHP `as()` is the cast, and a name of a field is a key; the three would be mixed up |
| 125 | Queries | Core's `matches(path)` | `sharedWith($path)`; by name, `sharedAs('name')` again | `matches()` | `matches()` is the regular expression of a text |
| 126 | Queries | A shared name in a list of labels | `'bestFriend.hobby as hobby'` | An array with `path` and `as` | Short, and no label has a space |
| 127 | Queries | `forAll(null)` on a read | Refused | Every node, as in core | It is nearly always a list that is missing |
| 128 | Data | `TypedLiteral` as the type of a property | It has to name its datatype, unless the class belongs to an extension | Leave it open | A literal without one could not be written |
| 129 | Data | What such a property takes | That datatype only, no text | As core, everything | The shape says what it is |
| 130 | Data | A property `mixed` with a datatype of its own | Takes texts and typed literals; its answers are typed literals | Texts | The datatype is known, and would be lost |
| 131 | Extensions | How functions get into the query language | Methods of a class below `TypedExpression`, chosen by the datatype of the property | Functions, or magic methods | Typed, and completed by editors |
| 132 | Extensions | Functions that no registered extension has | Refused when they are called | Written | A misspelt name would reach the store |
| 133 | Extensions | A value that the class cannot read | A plain `TypedLiteral`, also where PHPStan says otherwise | An exception | One wrong value must not fail a read; as in core |
| 134 | Extensions | `RecordingDataset` | Supports what is registered | Nothing | Tests of an extension can use it |

### Limits

- `notEquals()`, `notOneOf()` and `gt()` with a literal of a datatype that a SPARQL store does not know find nobody, in core too: such a comparison is an error in SPARQL. `equals($x)->not()` finds the others. Checked against the reference server; the README says it.
- An upsert that computes a value is written and sent, as in core, and refused by the data server.
- The timeout of a request does not cover the function for its headers, which PHP cannot interrupt.
- A query can be nested 20,000 deep; what is deeper is refused.
- The helper file was checked for valid PHP and for its content, not in PhpStorm or Intelephense.
- PHPStan does not know the type of the field that `having()` gives its closure; write it: `fn(NumberExpression $n) => …`.
- The syncs were compared with core's by their queries. Those of whole graphs ran against the contract's reference server only, and not against a Fuseki, which may infer in another way. Shape by shape, a data server refuses it.
- After a sync shape by shape, shapes are left in the default graph. `ShapeGraphs` removes them, but a data server does not take that: the graphs are written, and then it fails, saying so. A program with direct access to the store has to run it once.
- Programs with different versions of this library or of core have different texts for `@_linked/core`. When they share a store, each writes its own again at its next sync.
- PHPStan does not know the properties of a shape from a catalog or of one that is looked up by its IRI.
- A relation to a shape that is kept in another store gives the IRIs of its nodes only; no query goes to two stores for one row. A property of those nodes is `null` then, also one that is required; the README shows the second query.
- `exit()` inside the function of a transaction sends no rollback: PHP runs no `finally` then. The transaction expires in the store.
- Patterns still differ from JavaScript in this: what a group matched in an earlier round of a repetition stays known; a value is not checked when the pattern has a lookbehind whose length varies, which PCRE cannot run; more steps than `pcre.backtrack_limit` are an error; letters that are newer than the Unicode version of PCRE have no upper case for the flag `i`. With the flag `u`, Node also finds an empty match inside an emoji, and `\p{…}` takes general categories, scripts and ten other properties; any other is refused when the shape is read, and so is the flag `v`.
- PHP's `count()` and string interpolation of a property give PHP's own `TypeError` and `Error`, without advice.

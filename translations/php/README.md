# linked-fw/core for PHP

Declare the shapes of your RDF data as PHP classes, and write typed queries over them. A query becomes
DSL-JSON, the format that [`@_linked/core`](https://github.com/linked-fw/core) uses between client, server and
store: the same bytes, from every language.

```php
$json = Person::select(fn($p) => [
        $p->name,
        $p->friends->where(fn($f) => $f->city->equals('Oslo'))->name,
    ])
    ->where(fn($p) => $p->age->gte(18))
    ->orderBy(fn($p) => $p->name)
    ->limit(10)
    ->toJson();
```

- [Install](#install)
- [Shapes](#shapes)
- [Selecting](#selecting)
- [Conditions](#conditions)
- [Expressions](#expressions)
- [Grouping](#grouping)
- [Creating, updating, deleting](#creating-updating-deleting)
- [Contexts, dynamic queries, field sets](#contexts-dynamic-queries-field-sets)
- [Graphs and triples](#graphs-and-triples)
- [Sending queries, and testing](#sending-queries-and-testing)
- [The shapes themselves: list, print, sync](#the-shapes-themselves-list-print-sync)
- [PHPStan and editors](#phpstan-and-editors)

[FEATURES.md](FEATURES.md) lists every feature of the format and how it reads here.

## Install

PHP 8.2 or later; nothing else is needed at run time. The package is not on Packagist yet. Until it is, use a
[path repository](https://getcomposer.org/doc/05-repositories.md#path) that points to this folder:

```bash
composer config repositories.linked path ../core/translations/php
composer require linked-fw/core:@dev
```

## Shapes

A shape is a class that extends `Shape`. Its typed properties are the properties of its nodes: the PHP type says the
datatype, how many values there can be, and which shape they have. The class is never instantiated.

```php
namespace Acme\Shapes;

use Linked\Ontology\Xsd;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Attribute\DisallowProperty;

use Linked\Attribute\LinkedShape;
use Linked\Package;
use Linked\Prefix;
use Linked\Shape;

// Once, at start-up.
Prefix::add('ex', 'https://example.org/');
Package::register('acme', namespace: 'Acme\Shapes');

const EX = 'https://example.org/';

#[LinkedShape(targetClass: 'ex:Person')]
class Person extends Shape
{
    #[LiteralProperty(path: EX . 'name', maxLength: 80)]
    public string $name;                        // required, one value

    #[LiteralProperty(path: EX . 'age')]
    public ?int $age;                           // optional

    #[LiteralProperty(path: EX . 'birthDate')]
    public ?\DateTimeImmutable $birthDate;

    #[LiteralProperty(path: EX . 'city')]
    public ?string $city;

    #[LiteralProperty(path: EX . 'nickname', datatype: Xsd::string)]
    public array $nicknames;                    // any number: say of what

    #[ObjectProperty(path: EX . 'employer')]
    public ?Company $employer;                  // one node

    #[ObjectProperty(path: EX . 'knows', shape: Person::class)]
    public array $friends;                      // any number of nodes
}

#[LinkedShape(targetClass: 'ex:Company')]
class Company extends Shape
{
    #[LiteralProperty(path: EX . 'name')]
    public string $name;

    #[ObjectProperty(path: '^<' . EX . 'employer>', shape: Person::class)]
    public array $staff;                        // a property path: the other way around
}

#[LinkedShape(targetClass: 'ex:Employee')]
class Employee extends Person
{
    #[LiteralProperty(path: EX . 'salary', datatype: Xsd::decimal, minExclusive: 0)]
    public ?float $salary;
}
```

An `int`, `float`, `bool` or date has the datatype of its type. A `string` gives the shape no datatype, as in TypeScript
core, so that both store the same shape; for `xsd:string`, write `datatype: Xsd::string`.

What the attribute says wins over the type. The other options are those of SHACL: `in`, `pattern`, `minCount`,
`hasValue`, `lessThan`, … A backed enum as the type is an `in`. `list: ListOf::Literals` makes the value one ordered
`rdf:List`, and `contains: true` makes the values part of the node. Every shape also has `label` and `type`.

Paths are full IRIs here, because a path is stored as it stands when you [sync](#the-shapes-themselves-list-print-sync)
the shape. Everywhere else `ex:name` does.

A subclass may redeclare a property with narrower constraints. The path, the cardinality, `shape`, `class`,
`datatype`, `nodeKind`, `list` and `contains` are inherited; everything else, like `pattern`, `maxLength`, `in` and the
ranges, holds only where it is written, so repeat it. `#[DisallowProperty]` forbids an
inherited property, if the nearest declaration of it says how many values there may be at most.

A `pattern` is a regular expression with the meaning it has in JavaScript, because every program that uses the shape has
to agree on it: `\s` includes the no-break space, `$` is only the very end, `\d` and `\w` are ASCII, and an emoji counts as
two characters unless there is `patternFlags: 'u'`. Write it plainly, without delimiters: `'^a/b$'`. PHP and JavaScript
still differ in this: what a group matched in an earlier round of a repetition stays known; a value is not checked when
the pattern has a lookbehind whose length varies, which PCRE cannot run; and a pattern that takes more steps than
`pcre.backtrack_limit` is an error.

## Selecting

The closure gets one node of the shape. Return a property, a list of them, or an array with names:

```php
Person::select(fn($p) => [$p->name, $p->employer->name]);                          // names, when that is all
Person::select(fn($p) => [$p->name, $p->employer->name]);         // the same
Person::select(fn($p) => ['title' => $p->name, 'friendCount' => $p->friends->size()]);
Person::selectAll();

// Related nodes: filtered, and with a selection, an order and a limit of their own.
Person::select(fn($p) => $p->friends
    ->where(fn($f) => $f->age->gte(18))
    ->select(fn($f) => [$f->name, $f->city])
    ->orderBy(fn($p) => $p->name)
    ->limit(3));

// A value that is of a more specific shape.
Person::select(fn($p) => $p->friends->as(Employee::class)->salary);

Person::select(fn($p) => $p->name)->for('ex:moa');                            // one node
Person::select(fn($p) => $p->name)->forAll(['ex:moa', 'ex:jinx']);            // these
Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->age, 'DESC')->limit(10)->offset(20);
Person::select(fn($p) => $p->name)->minus(Employee::class);                   // but not those
```

**An empty list of nodes reads all of them.** `forAll([])` is the same as `forAll()`, as in TypeScript core. When the list
comes from elsewhere, look first whether there is anything in it.

Every step gives a new query. The one it was called on stays what it was, so a query can be kept and built on.

## Conditions

```php
Person::select(fn($p) => $p->name)->where(fn($p) => $p->city->equals('Oslo'));
Person::select(fn($p) => $p->name)->where(fn($p) => $p->age->gte(18))->where(fn($p) => $p->city->oneOf(['Oslo', 'Bergen']));
Person::select(fn($p) => $p->name)->where(fn($p) => $p->city->equals('Oslo')->or($p->city->isNotDefined()));
Person::select(fn($p) => $p->name)->where(fn($p) => $p->employer->name->equals('Acme')->not());

// some, every, none: a condition on related nodes.
Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->city->equals('Oslo')));
Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends
    ->every(fn($f) => $f->age->gt(18))
    ->and($p->age->gt(18)));
```

Every `where()` adds a condition, and a node has to meet them all; so it is on updates and deletes. (In TypeScript core a
second `where()` replaces the first.) An "or" is written inside one: `->or(…)`. A condition with `some`, `every` or `none`
may be joined to others in either order; in the JSON it comes first. A boolean property is compared like any other:
`$p->active->equals(true)`.

A common mistake is a property of the outer node inside such a condition. The JSON has no way to say it, and every
property in there is read as one of the related node:

```php
Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->city->equals($p->city)));
// friends whose city is *their own* city, not that of $p
```

A select writes this as TypeScript core does. An update or a delete refuses it, since it would change other nodes; and the
outer node itself, `$f->equals($p)`, is refused everywhere.

A query of a transaction that is open in your store ends with `->inTransaction($id)`; no step can follow it.

## Expressions

Each datatype has its own methods, and the result of one can go on in the next. They work in a selection, a condition, an order and an
update.

```php
use Linked\Query\Expr;

Person::select(fn($p) => [
    'shout' => $p->name->ucase()->concat('!'),
    'year' => $p->birthDate->year(),
    'from' => $p->city->defaultTo('nowhere'),
    'adult' => $p->age->gte(18),
    'group' => Expr::ifThen($p->age->lt(18), 'child', 'adult'),
]);
Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name->strlen());
```

## Grouping

```php
Person::select(fn($p) => ['city' => $p->city, 'people' => Expr::count(), 'oldest' => $p->age->max()])
    ->groupBy('city')
    ->having('people', fn($people) => $people->gt(1))
    ->orderBy('people', 'DESC');
```

## Creating, updating, deleting

```php
use Linked\Node;

Person::create([
    'name' => 'Moa',
    'birthDate' => new \DateTimeImmutable('1990-05-01'),
    'nicknames' => ['Mo', 'M'],
    'employer' => ['name' => 'Acme'],                             // a new node of its own
    'friends' => [
        new Node('https://example.org/jinx'),                     // a node that is there
        Employee::node(['name' => 'Quinn', 'salary' => 1000.5]),  // a new one of a more specific shape
    ],
])->withId(Node::of('ex:moa'));

Person::update(['city' => 'Oslo', 'age' => null])->for('ex:moa'); // null clears
Person::update(['friends' => ['add' => Node::of('ex:quinn'), 'remove' => [Node::of('ex:jinx')]]])->for('ex:moa');
Person::update(fn($p) => ['age' => $p->age->plus(1)])->where(fn($p) => $p->city->equals('Oslo'));
Person::upsert(['name' => 'Moa'])->for('ex:moa');

Person::delete('ex:moa', 'ex:jinx');
Person::deleteWhere(fn($p) => $p->city->equals('Atlantis'));
Person::deleteAll();
```

An update, an upsert and a delete are told once which nodes they are for: a second `for()` or `forAll()`, or a `where()`
beside one, is an error, since forgetting either could change far more than was meant.

Data is checked against the shape when it is given. A `ValidationException` has everything that is wrong with it in
`$violations`.

A plain string is a literal, also where a node is meant: in data and conditions a node is a `Node`. Where only a node
can stand, as in `for()` and `delete()`, a string is its IRI or prefixed name. The IRI that you give a new node, a graph
or a term of a triple is written exactly as it is: `Node::of('ex:moa')` expands the prefix there.

## Contexts, dynamic queries, field sets

```php
use Linked\Query\FieldSet;
use Linked\Query\QueryContext;
use Linked\Query\Select;
use Linked\Shapes;

// A node that the place where the query runs knows by name.
Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->equals(QueryContext::get('user'))));

// What it is here, for as long as a function runs.
$json = QueryContext::with(
    ['user' => ['https://example.org/moa', Person::class]],
    fn() => Person::select(fn($p) => $p->name)->for(QueryContext::get('user'))->toJson(),
);

// A shape and properties that are not known until run time.
Shapes::register(Person::class, Company::class, Employee::class);
$query = Select::from(Shapes::byIri('https://linked.cm/shape/acme/Person'))->select(fn($p) => $p->name);
foreach (['city' => 'Oslo', 'age' => 30] as $property => $value) {
    $query = $query->where($property, $value);
}

// Fields to share between queries.
$card = FieldSet::for(Person::class, ['name', ['employer' => ['name']]]);
Person::select($card->add(['city']));
Person::select(fn($p) => [$p->name, $p->friends->select($card)]);
```

In conditions and data a query holds the name of a context, and whoever runs it fills in the node. `for()` and `forAll()`
take the node that the context has when you write the query; `for()` holds the name when there is none yet. `remove`
takes the node that the context has when the query is sent.

`with()` puts back what there was before, also after an exception, so give each request or job its own. `QueryContext::set()`
sets a context for the whole PHP process. With PHP-FPM that is one request, but a worker (FrankenPHP, RoadRunner, a queue)
serves many, and there the user of one request would still be there in the next, unless `QueryContext::clear()` is called.
Where requests run at the same time in one process, in coroutines, pass the node itself instead of a context.

A property of a context can be compared with once the context has a value and a shape:

```php
QueryContext::with(['user' => ['https://example.org/moa', Person::class]], fn() => Person::select(fn($p) => $p->name)
    ->where(fn($p) => $p->city->equals(QueryContext::get('user')->city))->toJson());
```

Do this only when the query is for the same shape as the context, as here. The JSON does not say what shape the context
has, and TypeScript core, which reads it, looks the property up on the shape that is queried. In a query for `Company`,
`QueryContext::get('user')->name` would be read as the name of a company, or refused if that has none. There, compare the
nodes themselves: `$c->staff->equals(QueryContext::get('user'))`.

## Graphs and triples

```php
use Linked\Graph\Content;
use Linked\Graph\OntologyGraph;
use Linked\Ontology\Graphs;
use Linked\Query\Triples;

Person::select(fn($p) => $p->name)->from('https://example.org/graph/people', Graphs::default);

OntologyGraph::update(['version' => '1.1.0'])
    ->for('https://example.org/graph/ontology')
    ->replaceContent(Content::turtle('<urn:a> <urn:b> <urn:c> .'));

Triples::toNode(Node::of('ex:moa'))->limit(100);
```

Content that is an array already goes in with `Content::of(['mediaType' => …, 'text' => …])`, and keeps the order of its keys.

## Sending queries, and testing

A `Dataset` takes a query as JSON and gives the answer as JSON. This library brings the interface, not a store or a
client:

```php
final class HttpDataset implements \Linked\Dataset
{
    public function send(string $query): string
    {
        // POST $query, return the body.
    }
}

\Linked\Datasets::setDefault(new HttpDataset());

$rows = Person::select(fn($p) => $p->name)->exec();
$howMany = Person::select(fn($p) => $p->name)->where(fn($p) => $p->city->equals('Oslo'))->count();
$isThere = Person::exists('ex:moa');
```

`exec()`, `count()` and `exists()` send the query. To have the query itself, for its JSON or to send it later, use
`toCount()` and `toAsk()`: `Person::select(fn($p) => $p->name)->where(fn($p) => $p->city->equals('Oslo'))->toCount()->toJson()`.

For tests there is one that keeps what it is sent and gives the answers you hand it:

```php
$dataset = new \Linked\Testing\RecordingDataset('[{"name": "Moa"}]');
$rows = Person::select(fn($p) => $p->name)->exec($dataset);   // [['name' => 'Moa']]
$dataset->sent[0];                                // {"v":"1.10","shape":…}
```

## The shapes themselves: list, print, sync

A shape is known to the program once it is used. To list or sync your shapes, register them all at start-up: a directory
of them, or by name.

```php
use Linked\Shapes;

Shapes::discover(__DIR__ . '/Shapes', namespace: 'Acme\Shapes');
Shapes::register(Person::class, Company::class, Employee::class);

foreach (Shapes::ofPackage('acme') as $shape) {
    echo $shape->name, ': ', implode(', ', $shape->labels()), "\n";
}
Shapes::describing('ex:Person');       // the shapes for a class
Shapes::extending(Person::class);      // Employee
Shapes::all();                         // also those that Linked brings itself
```

`discover()` fails when a shape in the directory cannot be loaded, so that a sync never takes it for one that is gone.

A sync writes them to a store as SHACL, so that other programs can read them there. It stores a hash with each shape and
writes only those that changed. `ShapeSync::all()` reads the store and gives you the work as tasks; nothing is written
before you run them.

```php
use Linked\Shacl\OrphanScope;
use Linked\Shacl\ShapeSync;
use Linked\Shacl\ShapeTurtle;

ShapeSync::one(Person::class);         // true when it was written, false when nothing had changed

foreach (ShapeSync::all() as $task) {
    echo $task->isDelete ? 'delete ' : 'write ', $task->shape, "\n";
    $task->run();
}

// Also delete what is in the store in the namespaces of your packages, and no longer in the program.
// Only do this where every shape of those packages is registered.
ShapeSync::all(orphans: OrphanScope::OwnedNamespaces);

// The same shapes always give the same text, so it can be kept in version control.
file_put_contents('shapes.ttl', ShapeTurtle::ofPackage('acme', ['ex' => 'https://example.org/']));
```

A sync covers what is registered at that moment, and nothing says so when something is missing. To see it,
print `Shapes::all()`, or look at the tasks before you run any: `ShapeSync::all(force: true)` has one for every shape. A shape
that is not registered counts as an orphan. `OrphanScope::All` deletes all of those, so it is only for the one program that
writes to a store and registers every shape in it; it is refused while only the shapes that Linked brings itself are
registered. `OrphanScope::OwnedNamespaces` leaves the shapes of other packages alone.

A sync sends its queries to the default `Dataset`, or to the one you give it. The dataset has to return the rows of the
reads as a JSON list of `{"id": …, "shapeHash": …}`; what it answers to writes is ignored. When it throws, the exception
reaches you and nothing more is sent for that shape.

**Write the paths of shapes that you sync as full IRIs.** A path is stored as it stands in the attribute, so `'ex:name'`
becomes the IRI `<ex:name>` in the store and in Turtle, as in core. The constant in [Shapes](#shapes) keeps it short.
(`targetClass` and the other options are expanded.)

Stored shapes are nodes like any other: `Linked\Shacl\NodeShape::select(fn($p) => [$p->name, $p->properties->path])` reads them. In tests,
`Shapes::with([Person::class], fn() => …)` runs something with only those shapes registered.

## PHPStan and editors

The [PHPStan](https://phpstan.org) extension knows what everything in a closure is: `$p->nmae`, `$p->birthDate->ucase()`
and `$p->friends->some(fn($f) => $f->salary)` are errors. With `phpstan/extension-installer` it works at once; without it, add
this to `phpstan.neon`:

```yaml
includes:
    - vendor/linked-fw/core/extension.neon
```

Editors complete the methods by themselves. For the properties, let them read a file that lists yours. It takes the file
that loads your prefixes, packages and shapes:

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

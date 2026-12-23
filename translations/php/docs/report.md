---
summary: Core's query DSL and shapes layer for PHP, with shapes as attributed classes and output that is byte-identical to the wire contract 1.10.1.
packages: [core]
---

# The PHP library

## PR

### Summary

`translations/php` holds a Composer package, `linked-fw/core`, that lets PHP developers declare shapes, write every query of core's DSL, and list, print and sync those shapes. What it writes is the same as what core writes, byte for byte:

- **Queries:** 922 of the 923 queries of the wire contract; the last one has no counterpart in PHP. Of the 152 queries that core refuses, 150 are refused here too, and 2 are written in the form that the contract asks for.
- **Shapes:** all 164 cases about the registry, Turtle, hashes and syncs.

Nothing outside the folder changes, except for one new workflow.

A shape is a class with typed properties and attributes. A query is a chain that starts at the class:

```php
#[LinkedShape(targetClass: 'ex:Person')]
class Person extends Shape
{
    #[Property(path: 'ex:name')]
    public string $name;

    #[Property(path: 'ex:knows', shape: Person::class)]
    public array $friends;
}

Person::select(fn($p) => ['title' => $p->name, 'friendCount' => $p->friends->count()])
    ->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa')))
    ->orderBy('name')
    ->limit(10);

Shapes::discover(__DIR__ . '/Shapes', namespace: 'Acme\Shapes');
foreach (ShapeSync::all() as $task) {
    $task->run();
}
```

### Changes

- `src/`: shapes, the DSL, one query model and one encoder. `src/Shacl`: shapes as data, Turtle, hash and sync. PHP 8.2 or later, no runtime dependencies.
- `extension.neon`: a PHPStan extension, so `$p->nmae` or a text method on a date is an error before the program runs. `bin/linked-ide-helper` writes a file that lets editors complete the properties of your shapes.
- `tests/`: every case of the contract in PHP, the metadata of its shapes, the lock on its version, PHPStan's inferred types, and what is specific to PHP.
- `FEATURES.md`: each feature of the contract and how it reads in PHP. `README.md`: the guide.
- `.github/workflows/translations-php.yml`: tests and PHPStan on PHP 8.2 to 8.5. The one third-party action is pinned to a commit.

### Where it differs from core

- **It brings no store or client.** A `Dataset` interface with one method takes the JSON and returns the answer; the only implementation is a recording for tests.
- **It refuses where core loses something without a word.** A filtered path in a condition, whose filter core drops; `forAll()` with a context that has no value, for which core writes `null`; field sets with computed fields put together, of which core keeps the first; integers that JSON numbers cannot hold.
- **It writes a few queries that core's builder cannot.** They are listed under "Beyond core"; core reads each of them and writes the same JSON again.

### Not in this package yet

The package is not published.

### Verification

`composer check`:

- PHP-CS-Fixer: nothing to fix. PHPStan at level max, on source and tests, for PHP 8.2 to 8.5: no errors.
- PHPUnit: `OK (1393 tests, 2313 assertions)`, with `922 cases produce the same JSON, 150 are refused, 2 refusals are met by taking either order, 1 not expressible` and, for the shapes, `164 cases give the same`.

The workflow passes on PHP 8.2, 8.3, 8.4 and 8.5.

Cases that are not in the contract were written in TypeScript and in PHP and compared:

- 114 queries that combine features: 94 give the same JSON, 11 are refused by both, 8 are beyond core and 1 is refused here only.
- 4 new shapes and one given as data, made to be difficult (numbers at the edge, characters outside the basic plane, nested paths, names Turtle cannot shorten): hashes, Turtle, constraints, and the syncs of one shape and of all with both kinds of orphans. All 25 results are the same, but for the order of the built-in shapes, which in core follows the order in which its modules load; PHP has that of the contract.

The examples of the README were run.

## Details

### Structure

Shape metadata (`Meta`) feeds the typed DSL (`Query`, `Graph`). The DSL builds a query model without behaviour (`Model`), and `Encoding` turns that into JSON objects that `Json\JsonWriter` writes. Each rule of the wire format has one place. The oddities of the contract's section 19 have a comment where they are reproduced.

For the shapes layer, `Shacl\ShapeData` turns metadata into the data of a create. The sync gives that to the DSL as an ordinary `NodeShape::create()`, the hash is taken over it, and `Text\TurtleWriter` writes it as Turtle after the same validation. The shapes that describe shapes (`Shacl\NodeShape`, `Shacl\PropertyShape`, …) are declared like any other.

`JsonWriter` exists because `json_encode` cannot give the same bytes: it writes `1.0e+21` where JavaScript has `1e+21`. It also refuses what would change on the way: invalid UTF-8, `NAN`, and integers that no double holds.

### Not expressible

`select.size/label`. Core has a second way to name a count, `.as('name')`, whose name does not reach the JSON. In PHP a name is the key of the array, and does.

### Beyond core

Core's builder fails on these or has no way to say them. Core's `fromJSON` reads what PHP writes and gives the same bytes again, checked for each of them and for 5 variations.

| Query | What core's builder does |
| --- | --- |
| A path that is filtered, then goes through a cast: `friends.where(…).pets.as(Dog).guardDogLevel`, selected, through `firstPet`, and as sort key (3 queries) | fails with a `TypeError` |
| A relation compared with another path: `bestFriend.equals(firstPet)`, also inside `some` (2) | fails, "circular structure" |
| Methods on the literal in its own filter: `name.where(n => n.strlen()…)`, also on a date (2) | has no such method |
| A count compared with a count (1) | refuses it |
| Field sets nested in nested field sets, as arrays | refuses it |

One more query differs: `forAll([context without a value])` is refused, where core writes `null`.

### Findings about core and the contract

- **`@disallowProperty` has no effect on a property without a `maxCount`.** The copy keeps the mark that says "no `maxCount` was given", so the inherited one, which is none, replaces the 0. The contract's section 2 says 0 is written, and PHP does that. The contract's fixture has a `maxCount: 1` and does not show it.
- **Prefixed paths are stored as they are written.** `path: 'ex:name'` becomes `sh:path <ex:name>` in the store and in Turtle, and `sh:targetObjectsOf <ex:name>` in a constraint, which match no data. PHP writes the same; the README tells people to write full IRIs in shapes that they sync.
- **Case `fixtures.counts/count-by-context-subject`**: its JSON has the id of a context that core's fixture file sets. Neither `ts` nor a note says so; the PHP case sets it.
- **SPEC section 15** says that `.from()` takes "a string or {id}". Core takes strings only.
- **`FieldSet.merge` and `add` lose fields.** All computed fields count as the same path, so `merge([{a: strlen(name)}, {b: strlen(hobby)}])` keeps `a` only. No case shows it.
- **A filter disappears without a word** when the filtered path is used in a condition: `friends.where(…).some(…)` writes only the `some`.
- **A filter followed by a cast** fails with "Cannot read properties of null (reading 'getLeastSpecificShape')".
- **`limit(-1)`** is written as it is by core. PHP does the same.

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | Shapes | How to declare | Typed properties with attributes, on a class that is never instantiated | Docblocks, a configuration array | Refactoring, completion and reflection work on it |
| 2 | Shapes | What the type means | Not nullable is required; `array` is many, and has to say of what | Every option written out | The declaration reads as PHP; an override is always possible |
| 3 | Shapes | Where a shape's IRI comes from | A package registered for a namespace, or named on the shape | Always written out | Matches core's packages |
| 4 | Select | List and map are one type | A list has no names, string keys are names, a mix is refused | Name the rest `0`, `1` | A field called `0` is never meant |
| 5 | Select | Closure or strings | Both; `where('age', '>=', 18)` too | Closures only | Eloquent users expect the short form, and dynamic queries need it |
| 6 | Conditions | `where()` twice | Replaces, as in core; `andWhere()` and `orWhere()` add | `where()` adds, as in Eloquent | The same words as core and Doctrine; documented |
| 7 | Conditions | Quantifiers come first on the wire | Written in either order, in `and()`, `or()` and `andWhere()` | Refuse the other order | The rule for every translation; the meaning is the same |
| 8 | Conditions | A string where a node is meant | A string is a literal, a node is `Node`; `for()` and `delete()` take both | Guess from the prefix | A guess would write another query without a word |
| 9 | Ids | Prefixed names | Expanded where core expands them. A new node, a graph or a term of a triple is written as given; `Node::of('ex:moa')` expands | Expand everywhere | The same bytes as core for the same text |
| 10 | Naming | Core has two names for many methods | One name each | Aliases | One way to read a query |
| 11 | Naming | `strlen`, `ucase`, `size`, `$type()` | `length`, `upper`, `count`, `types` | Core's names | What PHP developers look for |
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

### Limits

- The helper file was checked for valid PHP and for its content, not in PhpStorm or Intelephense.
- PHPStan does not know the type of the field that `having()` gives its closure; write it: `fn(NumberExpression $n) => …`.
- The sync was compared with core's by its queries, not run against a live store.
- `pattern` is stored as it is written. JavaScript stores `/` as `\/`, so a pattern has to have it that way for both to give the same hash.

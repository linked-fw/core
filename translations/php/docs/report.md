---
summary: The query DSL of core for PHP, with shapes as attributed classes and JSON that is byte-identical to the wire contract 1.10.0.
packages: [core]
---

# The PHP library: DSL to JSON

## PR

### Summary

`translations/php` holds a Composer package, `linked-fw/core`, that lets PHP developers declare shapes and write every query of core's DSL. The JSON is the same as core's, byte for byte, for 922 of the 923 queries of the wire contract; the last one has no counterpart in PHP. The 152 queries that core refuses are refused here too. Nothing outside the folder changes, except for one new workflow.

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
```

### Changes

- `src/`: shapes, the DSL, one query model and one encoder. PHP 8.2 or later, no runtime dependencies.
- `extension.neon`: a PHPStan extension, so `$p->nmae` or a text method on a date is an error before the program runs. `bin/linked-ide-helper` writes a file that lets editors complete the properties of your shapes.
- `tests/`: every case of the contract as a PHP query, the metadata of its shapes, the lock on its version, PHPStan's inferred types, and what is specific to PHP.
- `FEATURES.md`: each feature of the contract and how it reads in PHP. `README.md`: the guide.
- `.github/workflows/translations-php.yml`: tests and PHPStan on PHP 8.2 to 8.5.

### Where it differs from core

- **It sends nothing itself.** A small `Dataset` interface takes the JSON; the only implementation is a recording for tests.
- **It refuses what core changes without a word.** A filtered path in a condition, whose filter core drops; `forAll()` with a context that has no value, for which core writes `null`; integers that JSON numbers cannot hold.
- **Prefixed names are expanded for new nodes.** `withId('ex:moa')` and `['id' => 'ex:moa']` give the full IRI, as `for()` does. Core writes `ex:moa` as it stands.
- **Field sets keep every computed field.** `FieldSet::merge()` and `add()` in core lose the second one.

### Not in this package yet

Listing and syncing shapes, and Turtle. The registry that they need is there. The package is not published.

### Verification

`composer check`:

- PHP-CS-Fixer: nothing to fix. PHPStan at level max, on source and tests, for PHP 8.2 to 8.5: no errors.
- PHPUnit: `OK (1209 tests, 1480 assertions)`, with `922 cases produce the same JSON, 152 are refused, 1 not expressible`.

The workflow passes on PHP 8.2, 8.3, 8.4 and 8.5.

114 more queries, which combine features that the contract has apart, were written in TypeScript and in PHP and compared. In 93 the JSON is identical and 11 are refused by both. The other 10 are listed under Details, and each is a choice. The examples of the README were run.

## Details

### Structure

Shape metadata (`Meta`) feeds the typed DSL (`Query`, `Graph`). The DSL builds a query model without behaviour (`Model`), and `Encoding` turns that into JSON objects that `Json\JsonWriter` writes. Each rule of the wire format has one place. The oddities of the contract's section 19 have a comment where they are reproduced.

`JsonWriter` exists because `json_encode` cannot give the same bytes: it writes `1.0e+21` where JavaScript has `1e+21`. It also refuses what would change on the way: invalid UTF-8, `NAN`, and integers that no double holds.

### Not expressible

`select.size/label`. Core has a second way to name a count, `.as('name')`, whose name does not reach the JSON. In PHP a name is the key of the array, and does.

### The 10 held-out queries that differ

| Query | Core | PHP | Why |
| --- | --- | --- | --- |
| A path that is filtered, then goes through a cast: `friends.where(…).pets.as(Dog).guardDogLevel` (3 queries: selected, through `firstPet`, as sort key) | fails with a `TypeError` | writes it | A bug in core; see below |
| A relation compared with another path: `bestFriend.equals(firstPet)` (2) | fails, "circular structure" | writes `{"@path":…}` | The format has it: `oneOf([path])` gives it in core |
| Methods on the literal in a filter: `name.where(n => n.strlen()…)` (2) | the method is missing | writes it | The same expression is allowed elsewhere |
| A count compared with a count (1) | refused | writes it | The same |
| `forAll([context without a value])` (1) | writes `null` | refuses | A `null` subject reads as nothing |
| `{id: 'ex:foo', …}` for a new node (1) | writes `ex:foo` | writes the IRI | A prefixed name is no IRI on the wire |

### Findings about core and the contract

- **Case `fixtures.counts/count-by-context-subject`**: its JSON has the id of a context that core's fixture file sets. Neither `ts` nor a note says so; the PHP case sets it.
- **SPEC section 15** says that `.from()` takes "a string or {id}". Core takes strings only.
- **SPEC section 13** does not say that an `id` in data and `withId` are written as given, without expanding prefixes.
- **`FieldSet.merge` and `add` lose fields.** All computed fields count as the same path, so `merge([{a: strlen(name)}, {b: strlen(hobby)}])` keeps `a` only. No case shows it.
- **A filter disappears without a word** when the filtered path is used in a condition: `friends.where(…).some(…)` writes only the `some`. PHP refuses it and says to put both in one condition.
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
| 7 | Conditions | Quantifiers must come first | Refused in `and()` with the fix in the message; `andWhere()` reorders | Always reorder | An explicit expression is written as it stands |
| 8 | Conditions | A string where a node is meant | A string is a literal, a node is `Node`; `for()` and `delete()` take both | Guess from the prefix | A guess would write another query without a word |
| 9 | Naming | Core has two names for many methods | One name each | Aliases | One way to read a query |
| 10 | Naming | `strlen`, `ucase`, `size`, `$type()` | `length`, `upper`, `count`, `types` | Core's names | What PHP developers look for |
| 11 | Mutations | Clearing a required property | `null` is refused, `Clear::EvenIfRequired` does it | Only `null` | Core has the difference between `null` and `undefined` |
| 12 | Mutations | When data is checked | When it is given, with all violations at once | When it is serialized | The stack trace points at the mistake |
| 13 | Numbers | Integers above 2^53 | Refused when no double is equal | Written with other digits | Data would change without a word |
| 14 | Dates | Finer than milliseconds | Cut off, in UTC | Refused | What every JavaScript client does |
| 15 | Reads | No subject | `null`, `0` or `false` without sending, as in core | Send it | There is nothing to ask |
| 16 | Graphs | `update(iri).set(…)` | `update([…])->for($graph)` | Core's order | The same order as every other update |
| 17 | Tooling | Properties exist in closures only | A PHPStan extension and a helper file | Annotations on each shape | Nothing is written twice |

### Limits

- The helper file was checked for valid PHP and for its content, not in PhpStorm or Intelephense.
- PHPStan does not know the type of the field that `having()` gives its closure; write it: `fn(NumberExpression $n) => …`.

### For the next layer

`Shapes::all()` lists the shapes, `NodeShape::toArray()` gives the metadata of the contract, and `Package` has the IRIs of the two graphs of a package. `Dataset` is one method, so syncing needs no change to it.

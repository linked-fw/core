---
summary: Core's query DSL and shapes layer for PHP, with shapes as attributed classes and output that is byte-identical to the wire contract 1.10.4.
packages: [core]
---

# The PHP library

## PR

### Summary

`translations/php` holds a Composer package, `linked-fw/core`, that lets PHP developers declare shapes, write every query of core's DSL, and list, print and sync those shapes. What it writes is the same as what core writes, byte for byte:

- **Queries:** 1006 of the 1007 queries of the wire contract; the last one has no counterpart in PHP. Of the 167 queries that core refuses, 165 are refused here too, and 2 are written in the form that the contract asks for.
- **Shapes:** all 175 cases about the registry, Turtle, hashes and syncs.

Nothing outside the folder changes, except for one new workflow.

A shape is a class with typed properties and attributes. A query is a chain that starts at the class:

```php
#[LinkedShape(targetClass: 'ex:Person')]
class Person extends Shape
{
    #[Property(path: EX . 'name')]
    public string $name;

    #[Property(path: EX . 'knows', shape: Person::class)]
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
- `.github/workflows/translations-php.yml`: tests and PHPStan on PHP 8.2 to 8.5. All actions are pinned to commits.

### Where it differs from core

- **It brings no store or client.** A `Dataset` interface with one method takes the JSON and returns the answer; the only implementation is a recording for tests.
- **A second `where()` adds a condition**, on selects, updates and deletes. In core it replaces the first.
- **It refuses where core loses something without a word**: a target and a filter on one update or delete, a filter that core drops, a node or a count in a place where core writes `{}` or only its path, a step after `inTransaction()`. All of them are listed under "Refused here only".
- **It writes a few queries that core's builder cannot.** They are listed under "Beyond core"; core reads each of them and writes the same JSON again.

### Not in this package yet

The package is not published.

### Verification

`composer check`:

- PHP-CS-Fixer: nothing to fix. PHPStan at level max, on source and tests, for PHP 8.2 to 8.5: no errors.
- PHPUnit: `OK (1709 tests, 2810 assertions)`, with `1006 cases produce the same JSON, 165 are refused, 2 refusals are met by taking either order, 1 not expressible` and, for the shapes, `175 cases give the same`.

The workflow passes on PHP 8.2, 8.3, 8.4 and 8.5.

Cases that are not in the contract were written in TypeScript and in PHP and compared:

- 307 queries and shapes made for a review, with shapes that no fixture has: 226 give the same, 51 are refused by both, 23 are beyond core and 6 are refused here only. One differs, because it has two `where()`.
- 128 queries on contexts, casts, filters and the arguments of every kind of method: nothing but equal results, queries beyond core and refusals from the list below.
- 114 more queries that combine features, and 5 difficult shapes with their hashes, Turtle and syncs: the same, but for the order of the built-in shapes, which in core follows the order in which its modules load; PHP has that of the contract.
- 96 more on boolean properties alone, casts and counts in computed values, filters before a count and steps in a transaction: equal results, refusals, or queries from the list beyond core.
- 106 more on contexts that change while a query is written, on properties of which only the node kind is known, on `having()` and on casts before an empty selection: the same.
- 410,000 generated patterns, half of the later 200,000 with the flag `u`, each against texts, in Node and in PHP: what is stored is always the same, and what matches is the same but for the differences under "Limits".

The examples of the README were run.

## Details

### Structure

Shape metadata (`Meta`) feeds the typed DSL (`Query`, `Graph`). The DSL builds a query model without behaviour (`Model`), and `Encoding` turns that into JSON objects that `Json\JsonWriter` writes. Each rule of the wire format has one place. The oddities of the contract's section 19 have a comment where they are reproduced.

For the shapes layer, `Shacl\ShapeData` turns metadata into the data of a create. The sync gives that to the DSL as an ordinary `NodeShape::create()`, the hash is taken over it, and `Text\TurtleWriter` writes it as Turtle after the same validation. The shapes that describe shapes (`Shacl\NodeShape`, `Shacl\PropertyShape`, …) are declared like any other.

`JsonWriter` exists because `json_encode` cannot give the same bytes: it writes `1.0e+21` where JavaScript has `1e+21`. It also refuses what would change on the way: invalid UTF-8, `NAN`, and integers that no double holds.

### Not expressible

`select.size/label`. Core has a second way to name a count, `.as('name')`, whose name does not reach the JSON. In PHP a name is the key of the array, and does.

### Beyond core

Core's builder fails on these or has no way to say them. Core's own reader takes what PHP writes and gives the same bytes again, checked for a query of every row (`fromJSON`, and `parseGraphQuery` and `parseTriplesQuery` for the last two).

| Query | What core's builder does |
| --- | --- |
| A path that is filtered, then goes through a cast; casts one after the other | fails with a `TypeError` |
| A relation, or the node itself, compared with another path of the same node or with a relation of a context: `bestFriend.equals(firstPet)` | fails, "circular structure" |
| A property as it is as an argument of a computed value, of `Expr`, or of a comparison with many literals: `Expr.concat(p.name, 'x')`, `nickNames.equals(p.name)`; the same with a property of a context | fails, "Invalid expression input" |
| Methods on the literal in its own filter: `name.where(n => n.strlen()…)`, and comparing it with another property there | has no such method, or fails |
| `Expr.not` and `.not()` of `some`, `every` and `none`; a condition on related nodes inside another one, in either order | fails, or has no such method |
| A count in arithmetic, a count compared with a count (`friends.count() > pets.count()`), and `isDefined()` on it | has no such method |
| `having()` with every method and operator, also on a minimum, and on keys that are relations or many literals | has `equals` and the like only |
| `equals()` with a literal on a relation that may hold literals (`IriOrLiteral`), one or many | refuses it |
| Field sets nested in nested field sets, as arrays; paths as names with dots, `$type` among them; a component of fields that is a function | refuses it |
| A `Node` as the name of a graph, also in `from()` | refuses it |
| A graph update for a context; triples of a node by its prefixed name | fails |

### Refused here only

Core writes something for each of these, but not what was asked. The message says what to write instead.

| Query | What core writes |
| --- | --- |
| `for()`, `forAll()` or nodes to delete together with `where()`, in either order; two of them, on an update, upsert or delete | only the last |
| A filtered path in a condition, or before `preloadFor()` | the path without its filter |
| A filter, a name, a count, a computed value or a selection in fields nested under a relation | the path, or a filter on the wrong step |
| Two computed fields, or one path with and without a filter, put together with `add()` or `merge()` | the first |
| A relation or a node as the argument of a computed value, `Expr.concat(p.bestFriend, 'x')` | `{}` |
| A count as an argument, `m.count.gt(p.scores.size())` | the path, which compares with the values |
| A count further on than a filter, `friends.where(…).friends.size()`; a filter right before the count is written, as the contract has it | the count without the filter |
| Arithmetic with a count that goes through a cast, `pets.as(Dog).size().plus(1)` | the path without its cast |
| A step after `inTransaction()`, or `toCount()` and the like | the query without its transaction (only `groupBy()` keeps it) |
| An empty name for a field | the field without a name |
| `oneOf()` and `notOneOf()` on a count | the same on the related nodes |
| A property of a context as a field or a sort key | the property of the nodes that are selected |
| Methods on a relation of a context, and the number of its values | the same on the nodes that are selected |
| `orderBy()` on a sub-select by a property further on, or by a filtered one | the last name of the path |
| `oneOf(['x'])` on a relation, and `having()` with a literal on a key that is one | a literal, which no node is; core's `equals('x')` is refused too |
| A context without a value in `forAll()`, or in `remove` when the query is written as JSON | `null`; in `forAll()` its id, when it has a value by then |
| A property of the outer node in `some`, `every` or `none`, in the condition of an update or a delete (a select writes it, as `where.quantifiers/outer-path` has it) | the property of the related node, which changes other nodes |
| The outer node in `oneOf()` inside such a condition | the related node itself |
| Two different fields with one name, of which one was given it | both |
| A negative `limit` or `offset` | the number, which a store refuses |
| The time of change of a graph record | it, although its own check refuses it when it is sent |

### Findings about core and the contract

- **`@disallowProperty` has no effect on a property whose nearest declaration states no `maxCount`.** The contract settles it so since 1.10.2, and PHP does the same. A PHP type of one value states a `maxCount` of 1.
- **Prefixed paths are stored as they are written.** `path: 'ex:name'` becomes `sh:path <ex:name>` in the store and in Turtle, and `sh:targetObjectsOf <ex:name>` in a constraint, which match no data. PHP writes the same; the README tells people to write full IRIs in shapes that they sync.
- **Case `fixtures.counts/count-by-context-subject`**: its JSON has the id of a context that core's fixture file sets. Neither `ts` nor a note says so; the PHP case sets it.
- **SPEC section 15** says that `.from()` takes "a string or {id}". Core takes strings only.
- **`FieldSet.merge` and `add` lose fields.** All computed fields count as the same path, so `merge([{a: strlen(name)}, {b: strlen(hobby)}])` keeps `a` only. No case shows it.
- **A filter disappears without a word** when the filtered path is used in a condition: `friends.where(…).some(…)` writes only the `some`.
- **A count in `oneOf`** loses the count, and a filter in a nested field set gets the wrong `whereIndex`.
- **A node in a computed value** (`Expr.concat(p.bestFriend, 'x')`) is written as `{}`.
- **A filter followed by a cast** fails with "Cannot read properties of null (reading 'getLeastSpecificShape')".

### Decisions

| # | Where | Problem | Choice | Alternative | Rationale |
| --- | --- | --- | --- | --- | --- |
| 1 | Shapes | How to declare | Typed properties with attributes, on a class that is never instantiated | Docblocks, a configuration array | Refactoring, completion and reflection work on it |
| 2 | Shapes | What the type means | Not nullable is required; `array` is many, and has to say of what | Every option written out | The declaration reads as PHP; an override is always possible |
| 3 | Shapes | Where a shape's IRI comes from | A package registered for a namespace, or named on the shape | Always written out | Matches core's packages |
| 4 | Select | List and map are one type | A list has no names, string keys are names, a mix is refused | Name the rest `0`, `1` | A field called `0` is never meant |
| 5 | Select | Closure or strings | Both; `where('age', '>=', 18)` too | Closures only | Eloquent users expect the short form, and dynamic queries need it |
| 6 | Conditions | `where()` twice | Adds; there is no `andWhere()`, and no `orWhere()` | Replace, as in core | The rule for every translation. After two conditions, an `orWhere()` could mean two things; `->or(…)` inside the closure means one |
| 7 | Conditions | Quantifiers come first on the wire | Written in either order, in `and()`, `or()` and a second `where()` | Refuse the other order | The rule for every translation; the meaning is the same |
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
| 25 | Contexts | When a context is read | As the contract has it: in `for()` and `forAll()` at the call, where `for()` keeps the name when there is no value; in `remove` when the query is written as JSON | All at the call | The same bytes as core, also when the context changes in between |
| 26 | Contexts | They are static, and a worker lives long | `QueryContext::with([…], fn)`, and `clear()` | A context object to pass along | A query needs none anywhere; the README warns of workers and coroutines |
| 27 | Mutations | A second target: `for(a)->for(b)`, `for(a)->forAll()`, `delete(a)->all()` | Refused, as in the other translations. The cases `update/last-target-wins`, `update.bulk/one-after-one`, `/all-after-one` and `/one-after-where` are met by the query that results | The last one counts, as in core | Forgetting a target can change every node |
| 28 | Fields | Names that are whole numbers | Written first, in ascending order, as JavaScript does | Refuse | The same bytes for the same names |
| 29 | Shapes | What a `pattern` means | What it means in JavaScript, translated for PCRE | PCRE's own meaning | Data that core takes must not be refused here |
| 30 | Shapes | How a `pattern` is written | Plainly; stored as `RegExp.source` gives it | As it is stored | A developer need not know the stored form, and hashes agree |
| 31 | Shapes | A redeclared property with an enum, or with a type of one value | The type counts again, for `in` and for `#[Disallow]` | Only what the attribute says | It is written there |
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
| 46 | Shapes | The datatype of a PHP `string` | None in the shape, as in core and the other translations; `datatype: Datatype::String` gives it one. Data still has to be a string | `xsd:string` | The same shape would have another hash, and two apps would overwrite each other's at every sync |
| 47 | Contexts | A property of a context without a value | Refused when it is read, as in core. Once read, the query keeps it, also when the context is cleared | Write it | Core has no JSON for it |
| 48 | Graphs | The key order of a content | `Content::turtle()` and `nTriples()` write `mediaType` first; `Content::of([…])` keeps the order of the array | One order only | The contract keeps the order of the caller |

### Limits

- A query can be nested 20,000 deep; what is deeper is refused.
- The helper file was checked for valid PHP and for its content, not in PhpStorm or Intelephense.
- PHPStan does not know the type of the field that `having()` gives its closure; write it: `fn(NumberExpression $n) => …`.
- The sync was compared with core's by its queries, not run against a live store.
- Patterns still differ from JavaScript in this: what a group matched in an earlier round of a repetition stays known; a value is not checked when the pattern has a lookbehind whose length varies, which PCRE cannot run; more steps than `pcre.backtrack_limit` are an error; letters that are newer than the Unicode version of PCRE have no upper case for the flag `i`. With the flag `u`, Node also finds an empty match inside an emoji, and `\p{…}` takes general categories, scripts and ten other properties; any other is refused when the shape is read.
- PHP's `count()` and string interpolation of a property give PHP's own `TypeError` and `Error`, without advice.

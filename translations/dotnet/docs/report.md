---
summary: The .NET library `Linked.Core` - shapes as attributed classes, ontologies as constants, typed queries that write the wire JSON of contract 1.11.0, routing over several stores, the remote store, configuration, shape catalogs, and the sync of shapes and ontologies. What it covers, how it was checked, and the decisions behind it.
packages: [core]
---

# .NET library: shapes, queries and stores in C#

## PR

Adds `translations/dotnet`: `Linked.Core`, a library for .NET 8 and .NET 10 without dependencies. It reads like core, in the way of C#. All code below is from [`examples/People`](../examples/People), which runs as a test; `dotnet run --project examples/People -f net10.0` runs it without a server.

An ontology is a class of constants:

```csharp
// examples/People/Ontologies/Schema.cs
[Ontology("schema", SuggestedPrefix = "schema")]
public static class Schema
{
    public const string Namespace = "https://schema.org/";

    public const string Person = Namespace + "Person";

    public const string name = Namespace + "name";
    public const string alternateName = Namespace + "alternateName";
    public const string email = Namespace + "email";
```

A shape is a class. Its types and `[Property]` say what a node must look like:

```csharp
// examples/People/Shapes/Person.cs
[Shape(Schema.Person)]
public class Person : Shape
{
    // A string that cannot be null: every person has exactly one name.
    [Property(Schema.name, MinLength = 1, MaxLength = 80)]
    public string Name { get; set; } = "";

    [Property(Schema.alternateName, MaxLength = 40)]
    public IReadOnlyList<string> NickNames { get; set; } = [];

    // At most one, as it can be null.
    [Property(Schema.email, Pattern = @"^[^@\s]+@[^@\s]+$")]
    public string? Email { get; set; }

    [Property(Schema.birthDate)]
    public DateOnly? BirthDate { get; set; }

    // A node that has no shape here, but is no text either.
    [Property(Schema.url, NodeKind = NodeKind.Iri)]
    public Shape? Homepage { get; set; }

    [Property(Schema.knows)]
    public IReadOnlyList<Person> Knows { get; set; } = [];

    // Owned: the address is deleted with the person.
    [Property(Schema.address, Contains = true)]
    public PostalAddress? Address { get; set; }
}

[Shape(Schema.PostalAddress)]
public class PostalAddress : Shape
{
    [Property(Schema.streetAddress)]
    public string Street { get; set; } = "";

    [Property(Schema.postalCode, Pattern = @"^[0-9]{4} ?[A-Z]{2}$")]
    public string? PostalCode { get; set; }

    [Property(Schema.addressCountry, In = ["BE", "DE", "NL"])]
    public string Country { get; set; } = "NL";
}
```

```csharp
// examples/People/Shapes/Invoice.cs
[Shape(Billing.InvoiceLine)]
public class InvoiceLine : Shape
{
    [Property(Billing.product, MaxLength = 120)]
    public string Product { get; set; } = "";

    [Property(Billing.quantity, MinInclusive = 1, MaxInclusive = 1000)]
    public int Quantity { get; set; } = 1;

    [Property(Billing.unitPrice, MinExclusive = 0)]
    public decimal UnitPrice { get; set; }
}
```

The stores are named in `linked.datasets.json`:

```json
{
  "datasets": {
    "people": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${PEOPLE_URL:-http://localhost:4000}", "token": "${PEOPLE_TOKEN:-}"}
    },
    "billing": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${BILLING_URL:-http://localhost:4001}", "token": "${BILLING_TOKEN:-}"}
    }
  }
}
```

Code says which shapes go where. A query starts at the shape, and its rows have the type of the lambda:

```csharp
// examples/People/Program.cs
var config = Path.Combine(AppContext.BaseDirectory, "linked.datasets.json");
var stores = DatasetsConfig.Load(config).LoadStores();
LinkedStorage.SetDefaultDataset(stores["people"]);
LinkedStorage.SetDatasetForShapes(stores["billing"], typeof(Invoice), typeof(InvoiceLine));

// A query is checked by the compiler, and so is its result. Select the person itself to go on with it later.
var people = await Person
    .Select(p => new { Person = p, p.Name, p.BirthDate, Friends = p.Knows.Select(f => f.Name) })
    .Where(p => p.Name == "Semmy");
```

`people[0].Name` is a `string`, and `people[0].BirthDate` a `DateOnly?`. `people[0].Person` can be used in the next query as it is. This is what was sent, byte for byte what the TypeScript core writes:

```text
{"v":"1.11","shape":"https://linked.cm/shape/people/Person","fields":[{"":{"customKey":"person"}},{"name":{"customKey":"name"}},{"birthDate":{"customKey":"birthDate"}},{"knows":{"customKey":"friends","fields":["name"]}}],"where":{"name":"Semmy"}}
```

What does not fit the shape is refused before anything is sent: `Property 'name' must be at least 1 character(s), but was given 0.`

- **What is in it:** the DSL, ontologies and prefixes, typed results, `LinkedStorage` with routing and transactions, `RemoteDataset`, stores from a file, shape catalogs, the list, Turtle and hash of shapes, and the sync of shapes and ontologies, each package as a graph in the stores it belongs to. [`FEATURES.md`](../FEATURES.md) has the table.
- **Coverage of the JSON:** contract 1.11.0. All 1460 `dsl` cases: 1430 are written in C#, 28 are refusals of core that do not compile in C#, and two are accepted here (a condition before a quantifier). All 182 `shapes` cases: 181, and one that does not compile. No case with a JSON form is missing.
- **Coverage of the rest:** the 660 cases for stores, results, routing, ontologies, configuration, catalogs, Turtle and the syncs: 634 pass. 4 are calls C# cannot write, and 22 read a query back from JSON, which the library does not do. One of the 634, a graph in braces in a Turtle file, is refused, as the contract allows.
- **New in 1.11:** a lambda can use the nodes around it, `Match` for nodes no relation reaches, literals of any datatype, paths that end at the same node, and query extensions. "New in contract 1.11" below shows each, and says what breaks.
- **A query context without a value:** a select sends nothing and gives an empty list, or `null` for one node, as in core and the other languages. `QueryContext.HasValue("user")` tells "not ready" from "no match".
- **Checks:** the suite compares bytes, runs the store against a real HTTP server, runs the example as a program, and compiles and runs the README.
- **Not in this PR:** the package is not published.

To review, start with the example and the [README](../README.md), then `Translation/Translator.cs` (C# to terms), `Encoding/` (terms to JSON), `Results/` (answers to rows) and `Storage/`.

## Details

### How it is built

| Folder of `src/Linked.Core` | What it does |
| --- | --- |
| `Shapes/` | attributes, metadata read from C# types and their nullability, the registry, shapes as data (`ShapeData`), Turtle, hash and sync |
| `Translation/` | expression trees to terms; the only place that knows what the compiler makes of C# |
| `Model/` | the terms: immutable records, no JSON |
| `Encoding/` | terms to JSON, with the oddities of the wire (SPEC section 19) |
| `Queries/`, `Mutations/`, `Graphs/` | the public builders, and validation of data; in `Graphs/` also what the two syncs share, and the reader of Turtle |
| `Results/` | the JSON of an answer to rows; a server is not trusted |
| `Storage/` | the interface of a store, routing, transactions, `RemoteDataset`, the configuration file |
| `Ontologies/` | the vocabularies core ships, the list of ontologies, their data files, and their sync |

### Decisions where C# or this library differs from core

| Core | Here | Why |
| --- | --- | --- |
| `Person.select(…)` | `Person.Select(…)`, a static extension member of C# 14. `Linked<Person>.Select(…)` underneath | No generator and no generic base, and it works for a shape that inherits from another. Older C# and generic code use the form underneath |
| `.where`, `.some`, `.every`, `.size()`, `.limit`, `.offset` | `Where`, `Any`, `All`, `Count`, `Take`, `Skip`; core's names for the rest: `One`, `For`, `ForAll`, `SelectAll`, `Minus`, `DeleteWhere`, `From` | C# users expect the names of LINQ. Nothing has two names |
| `literalProperty`, `objectProperty`, `linkedShape` | `[Property]`, `[Shape]` | The C# type tells a literal from a relation |
| `required`, `maxCount` | `string` and `string?`, or `Required`, `MinCount`, `MaxCount` | The nullability of the type already says it |
| `schema.Person` is `{id}` | `Schema.Person` is a `const string`, and a node where a node is expected | Only a constant can stand in an attribute |
| `registerOntologies(…)` | `[Ontology]` and `Ontology.Register(assembly)` | The names and terms are read from the class |
| rows without types | the anonymous type, record or value of the lambda. A missing value without room for `null` is an `AnswerException` | A wrong `0` or `""` would go unnoticed |
| what is created comes back as an object | the same, as a reference with the values the store gave | |
| `setDefaultDataset` calls `init` | it does not; call `InitAsync` | A setter cannot be awaited, and a failure would be lost |
| `console.warn` | the standard error stream, or `LinkedStorage.OnWarning` | The library has no dependency for logging, and `Trace` shows nothing in a console program |
| `syncShapeGraphs({graphTargets, appShapes, prune, …})` | `ShapeGraphSyncOptions` with `Targets`, `AppGraph`, `DropOrphans`, `DropMoved`; the environment unless given | The names say what happens |
| `registerOntologies(…, {data: […]})` loads files relative to a module | `Data = ["data/billing.ttl"]`, an embedded resource of the assembly, else a file beside the program; `ReadData` for anything else | An assembly has no folder of its own, and an embedded file cannot be forgotten |
| `syncOntologies({packages, orphanScope, …})`, with `skipped` in the result | `OntologyGraphSyncOptions`; `Unchanged` and `Unreadable` in the result | A package that cannot be read is no package without changes |
| a parser from npm, `n3` | a reader of Turtle in the library, some 500 lines | See "Reading Turtle" |
| a routed sync gives the failures back | the same, and `ThrowIfFailed()` | It is one word to not overlook them |
| old shapes in the default graph that a data server will not remove stop the sync | a warning, and the sync goes on | The graphs are written already, and no client can do more |
| a commit is what the server answers with 2xx | only the answer `null` is one; anything else leaves `Unknown` | A proxy or a login page answers with 2xx too |
| the client's `fetch` | `Handler`, an `HttpMessageHandler` that does not follow redirects | An `HttpClient` hides whether it follows them, and has a timeout of its own |
| a shape without types for its fields is taken as it is | a class compiled without `<Nullable>enable</Nullable>` is refused, unless each text says `Required` or `MinCount` | Every `string` would be required by accident |
| a store of the file is imported by its name | own kinds are given in code, by name; an unknown name is refused | A name in a file must not load code |
| `"config": null` is read as nothing | refused | It is a mistake in the file |
| `ShapeCatalog.with` is synchronous | `ShapeCatalog.With` holds through `await`; `catalog.Open(iri)` needs no scope | A request in .NET is an async flow |
| after a rollback the state is `rolledBack`, also when a store without transactions keeps a write | `Failed` when a write was kept, `Unknown` when one may have been, as when it was cancelled or its answer cannot be read, as in core since 1.11 | A program must not believe that nothing was written |
| `{added, removed}` in the answer of an update | `ChangedSet`, from `row.Get<ChangedSet>("friends")` or `row["friends"]` | The values have the type of the property |
| in a catalog, a class reads the shape of its IRI from the catalog | refused | The properties of the class would not be those of the shape |
| a broken shape in a catalog fails when it is used | the catalog is refused when it is read: no label, two of one label, a cycle | The mistake is in the data, not in the query |
| a local midnight in an `xsd:date` is stored as the day before, east of Greenwich | refused, with `DateOnly` as the way | Nobody means it |
| a commit without an answer leaves the transaction rolled back | `State` is `Unknown`, and the message says so; also after any 5xx that is not the JSON of the server | The store may have done it |
| nothing says whether a failed write may be stored | `DatasetException.MayHaveRun`, also when the error of a commit or of `TransactionAsync` wraps another. A dataset of your own can set it | A program can test it, and need not read a message |
| a commit | cannot be cancelled once it has begun | Whether it lasted would not be known |
| `null` for a list is passed on | an `AnswerException`; so is another id than the one asked for | A failure would look like no rows |

### More decisions

- **LINQ's meaning wins where it differs from TypeScript's.** Two `Where` calls must both hold. `Take` never widens an earlier `Take`, and `Skip` after `Take` stays within the page.
- **Inference.** `string` is one value, `string?` at most one, a list any number. Attributes override.
- **A number in C# has a size, a shape has none.** Every whole number type is `xsd:integer`, `float` and `double` are `xsd:double`, so that the shape has the same hash as in the other languages; `Datatype` says otherwise. An answer with a number too big for its property is refused, and the error names both.
- **A delete without a node is refused when it is sent**, not when it is written: only then does the transaction know, and it is rolled back, as for any other query that is not valid.
- **Data in two forms.** `Create(() => new Person { … })` sends what is written, in that order, with `null` as "clear". `Create(person)` reads an object: nulls and empty lists are left out, in the order of the properties. An update takes only the first form, or `NodeData`: an object cannot tell a `false` that was set from the one C# gave it, and would overwrite what is stored. The same goes for an object with an id among the values of an update.
- **Ids.** A prefix is expanded only in the id a query is about, given as a string (`For`, `ForAll`, `Exists`, `Delete`), as in core. Everywhere else an id is written as given.
- **The nodes around** a condition or a sub-select are the parameters of the lambdas around it, and the library counts the scopes. As a field of a sub-select, a single value of an outer node or a computation with it will do; the node itself, a relation, a set or a size of it is refused, as an answer has no place for it.
- **`Match` belongs in a lambda.** `Article.Match(…)` outside one, or in the data of an update, is refused. The condition is its argument, and `Where` after it does the same.
- **`SharedAs` and `SharedWith`** are core's `as('x')` and `matches`: `As` is a cast in C#, and `Matches` a regular expression. A lambda has no variable for a named path, so both paths say the name. A name core would drop in silence is refused: on a size, on an outer path, on a computed value.
- **Field sets have no text with a name in it**, core's `{path, as}`: `AddShared("hobby", "bestFriend.hobby", "hobby")` names the ends of these labels.
- **`!=` is the negation of `==`**, core's `.equals(…).not()`, and not its `neq`. C# takes `p.Active != true` and `!(p.Active == true)` for the same, and its tools write one as the other; with `neq` only the second would find the nodes without a value. `Expr.HasOther(p.Active, true)` is `neq`: there is a value, and it is another. The order operators need no such care, as a missing value makes them false in C# too. One difference is left: two values that are both missing are not equal in a store.
- **`==` of a type with an equality function** is that function. Core writes `equals` as the function and `neq` as a plain `!=`, which would make both true, or both false, of one literal in two notations. `Contains` compares the literals as they are, as in core.
- **An extension needs no registration to be called**: the method says what it is. Registering it gives a store its IRIs, and literals that are read without a type their class.
- **A literal that does not fit its class** does not fail the read. Core gives a plain `TypedLiteral` there; a property of a C# type holds nothing else, so it is an instance of that type with `IsMalformed`, with the text and the datatype of the store, and never `null`. Its constructor has not run, as that is what refuses the text, so what it works out is not there: a number is 0. For that reason `LinkedStorage.OnWarning` says where it was, once for a read. A property declared as `TypedLiteral` gives the plain literal, as in core.
- **An override cannot change the type.** The rule of the inherited property stays, so `decimal?` over `int?`, a list over one value, a text over a relation, or another enum would promise what the values are not. A type of the same datatype (`long` over `int`), a narrower one (an enum over `string`, a subclass) and a wider one that holds all of it (`object`, `Shape`) are fine. Core has no types to compare here.
- **`Delete(ids)` takes a `string[]`**, as `ForAll` does.
- **An error of the function of `TransactionAsync`** cannot carry a mark, so when a write may last it is the inner one of a `TransactionEndedException` with `MayHaveRun`. A cancellation stays an `OperationCanceledException`.
- **The order of `requires`** is core's: `min`, `max`, extensions, `sharedNodes`, and with groups `sharedNodes`, `groupBy`, the rest. SPEC section 7 has the extensions last.
- **Refused when the query is built:** conditions, fields and sort keys are written once at that moment. Data is checked against the shape by `ToJson()`.
- **Of a context, a query reads its own properties and their sizes.** `Min`, `Max`, conditions and longer paths are refused, as in core.
- **A method of the program in a query runs once** for each query.
- **`Take(5).Count()` counts everything**, as core does (`count/projection-dropped`); the README says so. `Take` after `One` writes its number, as core does; the answer is one node anyway. A `Skip` that leaves nothing of the page, `One().Skip(1)`, is refused.
- **Refused as only C# knows it:** order and arithmetic on an enum, a set with a comparer of its own, two fields that get one name.
- **Refused in a shape:** `[Property]` on a property that is not public or is static, `[Shape]` on a generic class, and an assembly that loads only in part: without its other shapes, a sync that removes orphans would delete them from the store.
- **Refused, with the fix in the message:** a property without a datatype alone as a condition, a computed value looked for in a list with a size, a set inside text, an empty field name, a target and a filter on one update, expressions too deep for the stack, whole-number division and casts that cut off a fraction, a `long` a double cannot hold, `NaN` and infinity (core writes `null`), a filter in a condition anywhere but right before `Any`, `All` or `Contains`.
- **Time.** `DateTime.UtcNow` is read when the query is built; `Expr.Now()` is the store's clock. A `DateTime` without a kind is UTC.
- **A sub-select sorts by one property of its own members**; the wire has no other form.
- **Trimming and native AOT are not claimed**: shapes and expressions are read by reflection.
- **An assembly with several packages** names the package on each shape.
- **A context has a value within a scope**, `using (QueryContext.Set("user", id))`, that travels with the async flow. There is no value for the whole process. `RemoteDataset` fills it in when it sends. Without a value core's answer to a select is `null`, "not ready". Here it is an empty list where the type is a list, grouped or not, and `null` for one node. That looks like "no match"; `QueryContext.HasValue("user")` tells them apart. `me.Id` of a context is the context in a query, and an error anywhere else.
- **Missing values.** `null` as the text to search for is refused, as core's JSON would find everything; so is a comparison of the node itself with `null`. A missing value for a column of a value type, or for a required property of an object, is an error.
- **The text of an enum or a boolean** is refused in `ToString()` and `$"…"`, as a store writes it otherwise than C#; `Expr.Str` gives the stored text.
- **A plain `await` inside `TransactionAsync`** runs outside the transaction, as C# cannot see what was meant. A warning says so, once for each transaction.
- **What a server says is cleaned** before it is in a message: tokens in any encoding, control characters, and all but the first 1000 characters. An answer is limited in size and depth.
- **Patterns from a catalog** have at most 10,000 characters, as they come from data.
- **What is built on a query in a transaction stays in it**, a count and an ask too, as in core.
- **A transaction inside another** is independent, with a warning. The README says how to make them one.
- **The token of the user** is asked for in the async flow of the caller, for each request; two users at the same time get their own.
- **The answer to a write is checked** against the id of an update, the ids of a delete and, from a `RemoteDataset`, the id of a create. Other stores may choose the id of a new node.
- **A relation takes no node that is known to be of another shape.** One without a shape, or of a base or a derived shape, is taken.
- **A shape given as data** loses what says nothing (empty texts and lists, false marks) before it is hashed or written, as in core. An empty `defaultValue` or `hasValue` is a value and stays.
- **A set as the key of groups** is written `p.NickNames.Each()`; the set itself is refused, as each group has one member of it.
- **`p => p.Id`** may be selected: the id is in every row, so no field is written.
- **Graph content** has `TextFirst`, to write the text before the notation as a TypeScript caller can. It exists for the same bytes only; the meaning does not change.
- **A graph patch** is `Graph.PatchContent<DraftGraph>(iri).Delete(…).Insert(…)`, written in that order.
- **Two shapes with one IRI are refused** when registered, by the names of both classes. `ShapeRegistry.Replace<T>()` is the deliberate way.
- **Reading Turtle.** Two packages of NuGet were tried first. `dotNetRdf.Core` 3.5.2 passes the cases for Turtle, but it passes every IRI through `Uri`: `https://example.org` gets a `/`, `é` is escaped, a port 80 and `..` go. In a graph these are other nodes, and no option stops it. It also brings about twelve packages, one with a known vulnerability. `RDFSharp` 4.3.0 rewrites languages and numbers. So the library has a small reader of its own, and stays without dependencies. It refuses what it does not know: RDF-star, graphs in braces, a relative IRI without `@base`, or against a base such as `urn:a:b`.
- **The trial before the first write** is always made, once for each dataset object, and again after it failed. Its answer changes no write. What it adds is removed also when the sync is cancelled, and when the store refuses the update of `ClassAxioms`, where core leaves two graphs behind. The graphs of a trial are named after `IDataset.DataRoot`, else `DATA_ROOT`.
- **Ontologies are not dropped as orphans when only the library's own is registered**: it would remove those of every other program.
- **A sync runs one step after the other** and stops at the first failure. `PlanShapeSyncAsync` gives the steps to an app that wants to go on. Cancelling between the delete and the create of a shape has no effect until the shape is written.
- **A sync that removes every other shape is refused without registered shapes**, as it would empty the store of shapes. The other two scopes do what core does: they write the shapes of the library, and remove nothing.
- **Patterns run as in JavaScript.** `JavaScriptPattern` rewrites them for .NET's engine, with JavaScript's flags but `v`. `g`, `y` and `d` change nothing for a check, and SHACL gets only `i`, `m` and `s`. Of `\p{…}` only general categories are supported, by their short names; .NET has no table of scripts. Others, as `\p{Script=Greek}`, are refused when the shape is read. One difference is left: a group in a repetition keeps what it matched in an earlier round, where JavaScript forgets it, so `/^(?:(a)|b)*\1$/` can answer differently. A pattern on which .NET's engine fails, or takes more than a second, gives a `ShapeException`; one of the random patterns made the engine fail.
- **A property cannot be called `Id`** in C#, as that is the node. Its label can be `id`.
- **A set without an order** (`ImmutableHashSet`, `FrozenSet`) is written sorted, as its own order changes from run to run.
- **A prefix in a path** is written out when the shape is stored, written or hashed. One that is not loaded is refused then, with the property in the message.
- **`[Disallowed]`** is `MaxCount = 0`, whatever else is given, and stays so in a subclass.

### Beyond core

Core's builder cannot write these, but its `fromJSON` reads the JSON and encodes the same bytes again:

- a condition before a quantifier, `p.Name == "a" && p.Friends.Any(…)`; the quantifier is written first
- `OrderBy(…).ThenByDescending(…)`: a direction per key, also in sub-selects
- a text compared with a property that takes nodes and literals, `a.Sources.Contains("Archive")`
- a property of a context compared with a value, `user.Name == "Moa"`, and the size of its sets as a field or a new value
- filters on sets of values, `p.NickNames.Where(n => n.Contains("a"))`
- `Expr.HasOther` of each value of a set, `Expr.HasOther(p.NickNames.Each(), "Sem")`
- `?:` with a bare property as a result, `p.Active == true ? p.Name : "guest"`; `??` over three values or more; text that begins with a constant, `$"Hi {p.Name}"`
- a function or a comparison of each value of a set: `p.NickNames.Each().ToUpper()`, `p.Scores.Each() > 3`, `list.Contains(p.NickNames.Each())`
- a condition on a property of a subclass, `p.Pets.OfType<Dog>().Each().Height > 1`
- sizes calculated with, `p.Friends.Count + 1`, and `p.Friends.Any()` as a part of a computed value
- an update value read from a path, `Hobby = p.BestFriend.Name`
- an extension called on a value of the program, `january.Overlaps(i.Period)`
- in groups: functions of a key in the condition, aggregates of computed values, a field compared with a field

### Not expressible

Each is a query core refuses as well. `NotExpressible.cs` has the C# and the compiler's error for each.

| Cases | Reason |
| --- | --- |
| `create/into`, `create/into-empty`, `update/into`, `delete/into`, `delete.shapeless/into` | the wire has no graph for writes, so there is no method |
| `where.outer/other-query` | the parameter of a lambda is unknown outside it |
| `where.logic/node` | a node is no `bool` |
| `delete/all-list`, `delete/all-builder-list`, `update.bulk/all-list`, `update.bulk/all-empty-list` | a write to every instance has no parameter for a list |
| `create/no-data`, `update/no-data`, `group-by.refusals/no-keys` | the argument is required |
| `upsert/for-all`, `upsert/where` | an upsert has one target |
| `delete/where-after-ids`, `delete/all-after-where`, `update.bulk/where-after-one` | once there is a target, the method is gone |
| `delete.shapeless/where`, `delete.shapeless/all` | deleting without a shape is by id only |
| `select.inline-filter/not-a-condition`, `where.quantifiers/not-a-condition`, `triples/limit-fraction`, `select.paging/limit-fraction` | the types do not fit |
| `triples.terms/two-lists`, `triples.terms/exec`, `triples.terms/one-term` | terms and triples are queries of different types |
| `shape-sync.failures/no-shape` | `SyncShapeAsync<T>` takes shape classes only |
| `where.quantifier-logic/condition-first`, `where.quantifier-logic/condition-first-or` | accepted here, see above |

### New in contract 1.11

```csharp
// The nodes around a condition: friends with the same hobby.
var alike = Person.Select(p => p.Name).Where(p => p.Knows.Any(f => f.BirthDate == p.BirthDate));

// Nodes that no relation reaches.
var invoiced = Invoice.Select(i => new { i.Number, Same = Invoice.Match(o => o.Currency == i.Currency).Select(o => o.Number) });

// A datatype with a type of its own, and what a package can do with it.
var january = new Period("2026-01-01/2026-01-31");
var open = Invoice.Select(i => new { i.Number, Days = i.Period.Days() }).Where(i => i.Period.Overlaps(january));

// Two paths that end at the same node.
var neighbours = Person.Select(p => new { Theirs = p.Knows.Each(f => f.Address).SharedAs("home"), Own = p.Address.SharedWith("home") });
```

What breaks for users of an earlier version:

- `ForAll(ids)` with an empty list reads nobody. It read everyone.
- A sub-select and a filtered relation answer under the name the query gives them, `Friends = p.Knows.Select(…)`, no longer under the label of the property. This is only seen in a `Row`, or in a dataset of your own.
- Refused in a shape: disallowing a property that is required above, a `MinCount` and `MaxCount` that contradict a shape above, and an override of another type.
- `!=` also finds the nodes without a value. `Expr.HasOther` is what it was.
- A malformed literal of a type of your own is an instance with `IsMalformed`. It was an `AnswerException`.
- An update that computes a value without a result keeps the old value. It cleared it.
- A write that got lost inside the transaction of a store has `MayHaveRun` false, as it is taken back; a transaction that ends with an unclear write in a store without transactions is `Unknown`, no longer `Failed`. A 501 is a refusal.
- The JSON says `1.11`, so servers are upgraded before their clients.

### Checks

- The suite passes on .NET 8 and .NET 10. No warnings (they are errors), `dotnet format` clean.
- 113 new queries, written in TypeScript and in C#, compared byte for byte: 104 are the same. The library refuses four that core writes: `d != null` of a member, which always holds (three), and a size as a column of a grouped row. Two are refused by both, and core refuses three that are listed under "Beyond core".
- 12,000 random conditions in three runs, with bare boolean properties, sizes and filtered sets: 9,812 give the same bytes as core, and 1,338 are refused by both. Core's builder refuses the other 850, and they come back unchanged through `fromJSON`.
- 24,000 random patterns, 25 texts each, with every flag: the same answers as Node, but for one on which .NET's engine fails, and the same patterns refused. They have no captures that a later round of a repetition skips, and no `\p{Script=…}`, the two limits above. The tables of upper and lower case agree with Node's but for letters that Unicode 17 added.
- An independent review, against contract 1.10.4, compared 353 more queries and calls: 255 are the same and both refuse 37. The library refuses 16 that core writes, each with the reason. 42 are beyond core: 41 come back unchanged through `fromJSON`, and one was a slip in the script. In three the TypeScript that means the same is written another way: `title.concat(year.str())`, `notOneOf`, and `none` with `!=`.
- Against contract 1.10.4, 490 random shapes in seven runs, with inheritance, long and nested paths, constraints and odd text: the Turtle, the generated constraints, the hash and the envelopes of a sync are the same for 475. One is refused by both. The other 14 have a property that core refuses, or inherit one, and were not compared. This found a limit of ten levels on nested data, which refused long paths; it is gone.
- The reader of Turtle was compared with the one core uses on the 313 files of the W3C suite for Turtle 1.1 and on 120,000 random texts, 41,000 of which core reads. This library refuses a third of those, nearly all for a relative IRI. Where both give triples, the text is the same, down to the order, but for the names of nodes without one. It refuses what is listed under "Reading Turtle", and it reads a few forms that are valid but that core's refuses, such as `ex:p+1`.
- About 200,000 numbers and all 65,536 UTF-16 code units are written as `JSON.stringify` writes them.
- The 163 cases of the results that the contract's reference server answers, a SPARQL engine behind the protocol of a data server, were run against it with `RemoteDataset`: 159 give the same rows. The other four, `Shape.Delete` and three with `SharedAs`, are refused before they are sent, as `RemoteDataset` does not list what they need; through a dataset that does, they give the same rows too. The syncs run against it as well: shapes and ontologies are written, a second run writes nothing, a changed ontology is written alone, one that is gone is dropped when asked, one graph for all works too, and the store finds the instances of subclasses through these graphs. The example ran against it with contract 1.10; against 1.11 it runs with the servers of its test only.

These comparisons were scripts, and are not in the repository.

### Found in the contract

- `fixtures.counts/count-by-context-subject` needs the context `user` to be the entity `p3`; the contract does not say so. The test sets it.

### Open

- Programs with different versions of the library that share a store write the graph of `@_linked/core` in turns, as each has its own `core.ttl`. This is so in core as well.
- Ontologies cannot go to the default graph (`LINKED_ONTOLOGY_GRAPH=default`): no query replaces the terms of a package there. It is refused with that reason, as core does for such a store.
- `RemoteDataset` sends no query with `SharedAs` or an extension: a data server cannot say yet that its store knows them. It is so in core.
- `Shape.Delete(id)`, a delete without a shape, is refused over `RemoteDataset`, as in core. The reference server would answer it.

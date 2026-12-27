# Linked.Core for .NET

Declare the shapes of your linked data as C# classes, and ask for data in C# expressions. The same shapes, queries and stores as `@_linked/core` for TypeScript, in the way of C#: every query is sent as DSL-JSON, byte for byte what the TypeScript library writes for it.

- A query starts at the shape, and its result has a type: `await Person.Select(p => new { p.Name })`.
- LINQ as you know it: `Where`, `Select`, `OrderBy`, `GroupBy`, `Any`, `All`, `Contains`, `??`, `?:`, string interpolation.
- Ontologies as constants, so that no IRI is written twice.
- Several stores, each with its own shapes, named in a file; transactions.
- Data is checked against its shape before anything is sent.
- Targets .NET 8 and .NET 10. No dependencies.

## Install

```bash
dotnet add package Linked.Core
```

The package is not published yet. Until then, reference `src/Linked.Core/Linked.Core.csproj`. The queries use static extension members, so they need C# 14: the .NET 10 SDK, and `<LangVersion>14</LangVersion>` for a project that targets .NET 8. Before C# 14, and in code that is generic over the shape, write `Linked<Person>.Select(…)` for `Person.Select(…)`.

A whole program is a project file and one more file. `Nullable` matters: the library reads from `string` and `string?` what is required, and refuses a shape that does not say.

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="path/to/src/Linked.Core/Linked.Core.csproj" />
  </ItemGroup>
</Project>
```

```csharp
// Program.cs
using Linked;

// The name of your package, once: the IRIs of your shapes start with it.
[assembly: LinkedPackage("people")]

LinkedStorage.SetDefaultDataset(new RemoteDataset("http://localhost:4000", token: null));

foreach (var person in await Person.Select(p => new { p.Name, p.Email }).OrderBy(p => p.Name))
{
    Console.WriteLine($"{person.Name} <{person.Email}>");
}

[Shape("https://schema.org/Person")]
public class Person : Shape
{
    [Property("https://schema.org/name")]
    public string Name { get; set; } = "";

    [Property("https://schema.org/email")]
    public string? Email { get; set; }
}
```

## An application

The code below is that of [`examples/People`](examples/People), which runs as a test. Its project also has `<Using Include="Linked" />`, and copies `linked.datasets.json` to the output. `dotnet run --project examples/People -f net10.0` runs it here, and needs no server.

**The ontology.** A class of constants. A constant has the name of its term, so it can be found; `class` becomes `class_`, `3DModel` becomes `_3DModel`.

```csharp
// examples/People/Ontologies/Schema.cs
namespace People.Ontologies;

[Ontology("schema", SuggestedPrefix = "schema")]
public static class Schema
{
    public const string Namespace = "https://schema.org/";

    public const string Person = Namespace + "Person";
```

**The shapes.** What a node of a class must look like. The type of a property says most of it, and `[Property]` the rest.

```csharp
// examples/People/Shapes/Person.cs
using People.Ontologies;

[assembly: LinkedPackage("people")]

namespace People.Shapes;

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
```

```csharp
// examples/People/Shapes/Invoice.cs
[Shape(Billing.Invoice)]
public class Invoice : Shape
{
    [Property(Billing.number, Pattern = "^[0-9]{4}-[0-9]{3}$")]
    public string Number { get; set; } = "";

    // A person, who is in another store.
    [Property(Billing.customer, Class = Schema.Person)]
    public Shape Customer { get; set; } = null!;

    [Property(Billing.currency, In = ["EUR", "USD"])]
    public string Currency { get; set; } = "EUR";

    // One of "draft", "sent" and "paid".
    [Property(Billing.status)]
    public InvoiceStatus Status { get; set; }

    // A list may be empty unless it is required.
    [Property(Billing.line, Contains = true, Required = true)]
    public IReadOnlyList<InvoiceLine> Lines { get; set; } = [];
}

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

**The stores.** `linked.datasets.json` names them, with what differs per deployment. Which shapes go where is said once, in code.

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

`people` is a list of what the lambda makes: `people[0].Name` is a `string`, `people[0].BirthDate` a `DateOnly?`. A row has an id only when you ask for it, with `p.Id` or the node itself. A node that was read stands wherever a node is wanted:

```csharp
// examples/People/Program.cs
var customer = people[0].Person;

await Person.Update(p => new Person { Knows = p.Knows.Add(jinx) }).For(customer);
```

## Shapes

| C# type | Meaning |
| --- | --- |
| `string`, `int` | exactly one value |
| `string?`, `int?` | at most one |
| `IReadOnlyList<T>`, `List<T>`, `T[]` | any number |
| `int`, `long` and the other whole numbers | `xsd:integer`, the same shape as in every other language |
| `double`, `float` | `xsd:double` |
| `decimal`, `bool`, `DateTime`, `DateOnly`, `TimeOnly` | `xsd:decimal`, `xsd:boolean`, `xsd:dateTime`, `xsd:date`, `xsd:time` |
| an enum | one of its names, in camel case |
| `TypedLiteral`, or a record of yours derived from it | a literal of any other datatype |
| a shape class | a node of that shape |

`Name` is `name` in the JSON. Where the type is not enough, `[Property]` has the options of SHACL: `Required`, `MinCount`, `MaxCount`, `MinLength`, `MaxLength`, `Pattern`, `MinInclusive`, `In`, `Datatype`, `NodeKind`, `Class`, `Contains`, `List`, `LanguageIn`, `UniqueLang` and more. One attribute serves literals and relations, as the C# type tells them apart. `Pattern` is a JavaScript regular expression, as every store reads it that way, with JavaScript's flags but `v`: `\d` is an ASCII digit, and `$` the very end. A property without `[Property]` is yours, and unknown to queries.

A subclass inherits properties and may narrow them, with `new`; the new declaration replaces the old one, so repeat a pattern, a range, a length or a list of allowed values you want to keep.

`[Disallowed]` takes an inherited property away: a node of the subclass has no value for it.

A path can use SPARQL's operators: `[Property("^<" + Schema.knows + ">/<" + Schema.name + ">")]`.

## Ontologies

The vocabularies of the library are in `Linked.Ontologies`: `Rdf`, `Rdfs`, `Xsd`, `Shacl`, `Owl`, `Prov`, `Sd` and `LinkedCore`, and the names of graphs in `Graphs`. A term is a constant, so it can stand in an attribute; compared with a node in a query, or given where a node is expected, the same constant is that node.

```csharp
Ontology.Register(typeof(Schema).Assembly);          // every class with [Ontology]
Prefix.Load(Ontology.SuggestedPrefixes());           // the one map of the program: nothing loads it by itself, and a second Load replaces it

Prefix.Add("ex", "https://example.org/");

string full = Prefix.ToFull("schema:jobTitle");      // https://schema.org/jobTitle
string same = Schema.Ns("jobTitle");
var home = Person.Select(p => p.Name).Where(p => p.Homepage == Schema.Ns("Home"));
```

A prefix that is not loaded is refused, never passed on. The id a query is about can have a prefix, in `For`, `ForAll`, `Exists` and `Delete`; an id in data or in a condition is taken as it is, so write `Prefix.ToFull` there. A prefix in a path of `[Property]` is written out in the Turtle, the hash and a sync, so load it first.

## Queries

A query starts at the shape, and never changes: each method gives a new one. Awaiting it runs it; so does `ExecAsync`, which takes a `CancellationToken`, a store or a transaction. A query that nobody awaits is not sent. In an `async` method the compiler warns of it (CS4014); elsewhere nothing does. `ToJson()` shows what is sent.

```csharp
var adults = Person
    .Select(p => new { p.Name, Street = p.Address!.Street, Friends = p.Knows.Count })
    .Where(p => p.BirthDate < DateOnly.FromDateTime(DateTime.UtcNow).AddYears(-18) && p.Knows.Any(f => f.Name == "Moa"))
    .OrderBy(p => p.Name)
    .Take(20);

using var soon = new CancellationTokenSource(TimeSpan.FromSeconds(5));
var rows = await adults.ExecAsync(soon.Token);
string json = adults.ToJson();
```

The same in query syntax: `from p in Person.Select() where p.Name == "Moa" select p.Name`.

What the lambda gives is the type of a row: one value, an anonymous object, a record of yours, or an array. A value that is absent is `null` or an empty list. Where the C# type has no room for that, an `int` or a required `string`, a missing value is an `AnswerException` that names the field; write `(int?)` when a value can be missing. A text behind a relation, `p.Address!.Street`, can be `null` although its type says `string`, as the compiler cannot tell. An answer is never trusted: what does not fit is refused, not converted.

Variables of your program are evaluated when the query is built. What a condition, a field or a sort key cannot do is refused at that moment, with the part that is wrong: `p.Name.Trim()` *cannot be used in a query: of a string, a query has Length, ToUpper, …*

### Query examples

In the order of the [examples of `@_linked/core`](https://github.com/linked-fw/core#query-examples), to lay side by side.

#### Basic selection

```csharp
IReadOnlyList<string> names = await Person.Select(p => p.Name);
IReadOnlyList<IReadOnlyList<Person>> friends = await Person.Select(p => p.Knows);            // nodes with an Id
var dates = await Person.Select(p => new { p.BirthDate, p.Name });
```

#### Target a specific subject

```csharp
string? one = await Person.Select(p => p.Name).For("https://my.app/node1");                  // null when it does not exist
var two = Person.Select(p => p.Name).ForAll("https://my.app/node1", "https://my.app/node2");
```

#### Multiple paths and nested paths

```csharp
var mixed = Person.Select(p => new { p.Name, p.Knows, City = p.Address!.PostalCode });
var deep = Person.Select(p => p.Knows.Each(f => f.Address!.Street));
```

#### Sub-queries

A sub-select can be filtered, sorted and paged. A page of it needs a query of one node, with `For(id)`: stores refuse `Take` and `Skip` in a sub-select over several nodes. `SelectAll` gives objects of the class. The nodes they lead to have only an id: `Node.IsReference(person.Address!)` tells one from the other. Two objects are equal when they are the same object, so compare nodes by their `Id`.

```csharp
var detailed = Person.Select(p => p.Knows.Select(f => f.Name));
IReadOnlyList<Person> allPeople = await Person.SelectAll();
var detailedAll = Person.Select(p => p.Knows.SelectAll());
var oldest = Person
    .Select(p => p.Knows.Where(f => f.BirthDate != null).OrderBy(f => f.BirthDate).Take(3).Select(f => new { f.Name, f.BirthDate }))
    .For("https://my.app/node1");
```

#### Where and equals

A term of an ontology, or an IRI, is a node where one is expected.

```csharp
var filtered = Person.Select().Where(p => p.Name == "Semmy");
var byRef = Invoice.Select().Where(i => i.Customer == "https://my.app/node3");
```

#### Missing values in a condition

A comparison with a value the node does not have is false, and its negation is true. `!=` is the negation of `==`, as in C#, so it finds the nodes without the value too, and so does an update or a delete. For those that have a value, and another one, there is `Expr.HasOther`, core's `neq`.

```csharp
var notThatOne = Person.Select(p => p.Name).Where(p => p.Email != "a@example.org");                    // also people without an address
var theSame = Person.Select(p => p.Name).Where(p => !(p.Email == "a@example.org"));
var otherAddress = Person.Select(p => p.Name).Where(p => Expr.HasOther(p.Email, "a@example.org"));     // only people with an address
```

`All` fails for a member without the value, and an `||` holds when one of its sides does. Two values that are both missing are not equal, unlike in C#. A comparison over several values holds when one of them fits, and its negation when none does: `p.Knows.Each().Name != "Moa"` finds everybody without a Moa.

A boolean that can be missing is no condition in C#: `Where(p => p.Active)` does not compile for a `bool?`. Write `p.Active == true`. Those that are not active, or do not say, are `p.Active != true`; those that say no are `p.Active == false`. A property of type `bool` stands alone, `p.Active` and `!p.Active`.

A variable that is `null` asks for the absence of a value, as in C#; as the text to search for, or compared with `p` or `p.Id`, it is refused.

#### And, or

```csharp
var and = Person.Select(p => p.Knows.Where(f => f.Name == "Moa" && f.Email != null));
var or = Person.Select(p => p.Knows.Where(f => f.Name == "Jinx" || f.Email == null));
```

#### Set filtering

`Any` is core's `some`, `All` is `every`, and `!…Any` is `none`. `Each` is any member, core's implicit some. A `Where` before `Any`, `All` and `Contains` narrows the set first: every friend *with an address* below.

```csharp
var implicitSome = Person.Select().Where(p => p.Knows.Each().Name == "Moa");
var explicitSome = Person.Select().Where(p => p.Knows.Any(f => f.Name == "Moa"));
var every = Person.Select().Where(p => p.Knows.All(f => f.Name == "Moa" || f.Name == "Jinx"));
var none = Person.Select().Where(p => !p.Knows.Any(f => f.Name == "Moa"));
var narrowed = Person.Select().Where(p => p.Knows.Where(f => f.Email != null).All(f => f.Name == "Moa"));
```

A `Where` can also stand further back: the friends with an address whose own friends include Moa. `Any()` without a condition asks whether there is a member at all.

```csharp
var further = Person.Select().Where(p => p.Knows.Where(f => f.Email != null).Each().Knows.Any(g => g.Name == "Moa"));
var alone = Person.Select().Where(p => !p.Knows.Any());
```

#### The nodes around

A lambda inside another one can use the parameters of both, at any depth: in `Any`, `All`, `Where` and `Select` of a relation.

```csharp
var namesakes = Person.Select().Where(p => p.Knows.Any(f => f.Name == p.Name));
var mutual = Person.Select().Where(p => p.Knows.All(f => f.Knows.Contains(p)));
var younger = Person.Select(p => p.Knows.Where(f => f.BirthDate > p.BirthDate).Select(f => new { f.Name, Of = p.Name }));
```

As a field of a sub-select, a node around gives single values and what is computed from them; its relations and sets are selected next to the sub-select.

#### Nodes no relation reaches

`Match` is every node of a shape that meets a condition, as a set inside the lambda of another query. Without a condition, `Match()`, it is all of them. It does what a filtered relation does: `Select`, `Any`, `All`, `Count`, sorting.

```csharp
var bought = Person.Select(p => new { p.Name, Invoices = Invoice.Match(i => i.Customer == p).Select(i => i.Number) });
var withoutInvoice = Person.Select().Where(p => !Invoice.Match(i => i.Customer == p).Any());
var beside = Person.Select(p => new { p.Name, AllInvoices = Invoice.Match().Count() });
```

#### Paths that end at the same node

`SharedAs` names the end of a path. A row is kept only when all paths of the select with one name have a node or a value in common there: core's `.as('street')`. `SharedWith` says it of the second path, by the name or by the other path with its name.

```csharp
var neighbours = Person.Select(p => new
{
    p.Name,
    Theirs = p.Knows.Each(f => f.Address!.Street).SharedAs("street"),
    Own = p.Address!.Street.SharedWith("street"),
});
var streets = FieldSet.For<Person>("name").AddShared("street", "knows.address.street", "address.street");
```

A store that can do it lists `sharedNodes` in `Supports`; `RemoteDataset` does not yet, so nothing is sent there. A condition can compare the two everywhere: `p.Knows.Any(f => f.Address!.Street == p.Address!.Street)`.

#### Outer where chaining

A second `Where` adds a condition.

```csharp
var outer = Person.Select(p => p.Knows).Where(p => p.Name == "Semmy").Where(p => p.Email != null);
```

#### Counting

`Count()` counts the nodes that match, `Exists()` asks whether there is one, and `.Count` of a set is core's `size()`.

```csharp
long total = await Person.Count();
var matching = Person.Select().Where(p => p.Name == "Semmy").Count();
bool anyone = await Person.Select().Where(p => p.Name == "Moa").Exists();
var known = Person.Exists("https://my.app/node1");
var perPerson = Person.Select(p => new { p.Name, Knows = p.Knows.Count });
```

#### Grouping and aggregates

`Where` before `GroupBy` filters the members, and after it the groups, core's `having`. A set as a key has `Each`, as a node is in the group of each of its members.

```csharp
var perCountry = Person.Select()
    .Where(p => p.Name != null)
    .GroupBy(p => p.Address!.Country)
    .Select(g => new { Country = g.Key, Count = g.Count() });

var latest = Person.Select()
    .GroupBy(p => p.NickNames.Each())
    .Select(g => new { NickName = g.Key, Last = g.Max(p => p.BirthDate) })
    .Where(r => r.Last > new DateOnly(2000, 1, 1))
    .OrderByDescending(r => r.Last)
    .Take(10);
```

#### Node types

```csharp
var types = Person.Select(p => new { p.Name, Types = p.Types() });
var perType = Person.Select().GroupBy(p => p.Types().Each()).Select(g => new { Type = g.Key, Count = g.Count() });
var employees = Person.Select().Where(p => p.Types().Contains(Schema.Employee));
```

#### Triples reads

`RemoteDataset` answers none of these: a data server has no such read.

```csharp
var ofNode = Triples.ForNode("https://my.app/node1").Take(100);
var toNode = Triples.ToNode(Schema.Employee).WithPredicate(Rdf.type).From("https://my.app/graphs/draft");
var draft = Graph.ReadContent<DraftGraph>("https://my.app/graphs/draft");
```

#### Shapeless reads

```csharp
var exists = Shape.Exists("https://my.app/node1");
```

#### Custom result formats

```csharp
var custom = Person.Select(p => new { NameIsMoa = p.Name == "Moa", NumFriends = p.Knows.Count });
```

#### Computed expressions

```csharp
var withLength = Person.Select(p => new { p.Name, Length = p.Name.Length });
var arithmetic = Invoice.Select(i => i.Lines.Select(l => new { l.Product, Total = l.UnitPrice * l.Quantity, More = (l.Quantity + 10) * 2 }));
var upper = Person.Select(p => new { Shout = p.Name.ToUpper(), Greeting = p.Name + " says hello", Label = $"{p.Name} ({p.Email})" });
var birthYear = Person.Select(p => new { Year = (int?)p.BirthDate!.Value.Year });
```

| Type | In a query |
| --- | --- |
| Number | `+ - * /`, `Math.Abs`, `Math.Round`, `Math.Ceiling`, `Math.Floor`, `Math.Pow` |
| Text | `+`, `$"…"`, `Contains`, `StartsWith`, `EndsWith`, `Substring`, `Replace`, `ToUpper`, `ToLower`, `Length`, `Regex.IsMatch`, `Regex.Replace`, `Uri.EscapeDataString`, `Expr.Before`, `Expr.After`, `Expr.Concat` |
| Date | `Year`, `Month`, `Day`, `Hour`, `Minute`, `Second`, `Expr.Timezone`, `Expr.Tz` |
| Boolean | `&&`, `\|\|`, `!` |
| Comparison | `==`, `!=`, `>`, `>=`, `<`, `<=`, `CompareTo` for texts, `list.Contains(p.Name)`, `Expr.HasOther`, `Expr.NotOneOf` |
| Null | `!= null`, `== null`, `??`, `Expr.FirstDefined` |
| Type | `ToString()`, `Expr.Str`, `Expr.Iri`, `Expr.IsIri`, `Expr.IsLiteral`, `Expr.IsBlank`, `Expr.IsNumeric`, `Expr.Lang`, `Expr.Datatype` |
| Hash | `Expr.Md5`, `Expr.Sha256`, `Expr.Sha512` |
| Set | `Any`, `All`, `Contains`, `Count`, `Min`, `Max`, `Select`, `Where`, `OrderBy`, `Take`, `Skip`, `OfType`, `Each`; `Expr.CountDistinct` |

#### Expressions in a condition

```csharp
var longNames = Person.Select(p => p.Name).Where(p => p.Name.Length > 5);
var older = Person.Select(p => p.Name).Where(p => p.BirthDate!.Value.Year + 10 < 2000 && p.Name.ToLower().StartsWith("s"));
var archive = Invoice.Update(i => new Invoice { Status = InvoiceStatus.Paid }).Where(i => i.Number.StartsWith("2020-"));
```

#### `Expr`

What no property says. `?:` is core's `ifThen`.

```csharp
var labeled = Person.Select(p => new { Label = p.BirthDate < new DateOnly(2008, 1, 1) ? "adult" : "minor" });
var display = Person.Select(p => new { Display = Expr.FirstDefined(p.Email, p.Name, "Unknown") });
var hashed = Person.Select(p => new { p.Name, SeenAt = Expr.Now(), Key = Expr.Sha256(p.Name) });
```

#### Literals of other datatypes

A datatype without a C# type is a `TypedLiteral`: a text and an IRI. Or give it a type of its own, a record made of the text; properties of that type need no `Datatype`, and answers have it:

```csharp
// examples/People/Shapes/Period.cs
[Datatype(Billing.Period, Extension = typeof(PeriodQueries))]
public sealed record Period : TypedLiteral
```

```csharp
var january = new Period(new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 31));
await Invoice.Select(i => i.Number).Where(i => i.Period == january);
```

`TypedLiteral` as the type of a property reads any literal of its datatype.

A literal in the store that your type cannot read does not fail the read. It is an instance with `IsMalformed`, never `null`, and a warning says where it was. `Value` and `Datatype` are what the store has; what your constructor works out of the text, here `From` and `Until`, is not there. So ask first:

```csharp
var periods = await Invoice.Select(i => new { i.Number, i.Period });
var readable = periods.Where(i => i.Period is { IsMalformed: false }).Select(i => i.Period!.From);
```

Only what is the same literal is equal to one of a datatype the store does not know, and no store can say that two of them differ. So `Expr.HasOther(i.Period, january)` and `Expr.NotOneOf` find nobody there; `i.Period != january` finds the others. Compare the texts, `Expr.HasOther(i.Period!.Value, "…")`, for those that have another one.

#### Query extensions

A package can add functions of a store. They are extension methods in a static class with a name, which the `Extension` of the datatype points to:

```csharp
// examples/People/Shapes/Period.cs
[QueryExtension("period")]
public static class PeriodQueries
{
    [QueryFunction(Billing.overlaps)]
    public static bool Overlaps(this Period? period, Period? other) => throw QueryExtensions.OnlyInQueries();
```

```csharp
var open = Invoice.Select(i => new { i.Number, Days = i.Period.Days() }).Where(i => i.Period.Overlaps(january));
var perCustomer = Invoice.Select().GroupBy(i => i.Customer)
    .Select(g => new { Customer = g.Key, Whole = g.Select(i => i.Period).Whole() });
```

- `Days` is `["period.days", …]` in the JSON, and the query says that it `requires` `period`. A dataset that does not list the name in `Supports` is not sent it, reads and writes alike.
- `[QueryFunction(iri, trailing)]` has IRIs the store gets after the arguments, such as a unit, and `Name` for another name in the JSON. With `IsEquality = true`, `==` of the type is this function.
- `[QueryAggregate(iri)]` is for a method on `IEnumerable<…>`: a property with many values, or a group.
- `QueryExtensions.Register(typeof(PeriodQueries))` gives a store its functions, their IRIs and datatypes. Do it at the start of a program that reads such values as `object` or `TypedLiteral`: they then have the type of the extension.

#### Casting to a subclass

```csharp
var jobs = Person.Select(p => p.Knows.OfType<Employee>().Select(e => e.JobTitle));
```

#### Minus

```csharp
var nonEmployees = Person.Select(p => p.Name).Minus<Employee>();
var noEmail = Person.Select(p => p.Name).MinusHaving(p => p.Email);
var sparse = Person.Select(p => p.Name).MinusHaving(p => new object?[] { p.Email, p.NickNames });      // both are missing
var notMoa = Person.Select(p => p.Name).Minus(p => p.Name == "Moa");
```

#### Sorting, paging, one

```csharp
var sorted = Person.Select(p => p.Name).OrderBy(p => p.Name).ThenByDescending(p => p.BirthDate);
var single = await Person.Select(p => p.Name).One();
var page3 = Person.Select(p => new { p.Name, p.NickNames }).OrderBy(p => p.Name).Skip(40).Take(20);
```

#### Ordered lists

A property with `List = true` keeps its order, and is read and written whole.

```csharp
var skills = Employee.Select(e => new { e.Name, e.Skills });
var learned = Employee.Update(e => new Employee { Skills = new[] { "C#", "SHACL" } }).For("https://my.app/node1");
```

#### Graphs to read from

```csharp
var fromDraft = Person.SelectAll().From("https://my.app/graphs/draft");
```

#### Query context

A context is a node known by name: the signed-in user, for one. The query can name it before it has a value. A value holds until the scope ends, and only for the code that runs in it, so requests that run at the same time do not see each other's.

```csharp
var mine = Person.Select(p => p.Name).Where(p => p.Knows.Contains(QueryContext.Get<Person>("user")));

using (QueryContext.Set("user", "https://my.app/user1"))
{
    var me = await Person.SelectAll().For(QueryContext.Get("user"));
}

var isSignedIn = QueryContext.HasValue("user");
```

A `RemoteDataset` fills in the value when it sends the query, so send it within the scope. Without a value nothing is sent. A select then gives an empty list, or `null` for one node: **"not ready" looks like "no match"**, and `QueryContext.HasValue("user")` tells them apart. The `Count` and `Exists` of that node itself are 0 and `false`. A count or an ask with it in a condition, and a write, are an `UnresolvedContextException`. `ToJson()` and other stores keep the name. `For` and `ForAll` read a value that is there when they are called. `Remove(…)`, and a `ForAll` that had none, read it when the JSON is written, and `ToJson()` is refused without one.

The properties of a context are values too, and the size of its sets: `p.Name == user.Name`, `p.Knows.Count > user.Knows.Count`, with `var user = QueryContext.Get<Person>("user")`. They need no value yet. Only its own properties: for what is behind them, give that node a context of its own.

`Set` lasts until its result is disposed, and only from there on: set in a helper method that you await, it is gone when that method returns. Call it where the queries are.

#### Preload

A `FieldSet` holds the fields a component asks for; `PreloadFor` reads them with the query around it.

```csharp
var card = FieldSet.For<Person>(p => new { p.Name, p.Email });
var preloaded = Person.Select(p => new object?[] { p.Name, p.Knows.PreloadFor(card) });
var cards = Person.Select(card.Add("address.street"));
```

#### Create

```csharp
Person created = await Person.Create(() => new Person
{
    Name = "Moa",
    Knows = new[] { Node.Ref<Person>("https://my.app/node2") },
    Address = new PostalAddress { Street = "Kerkstraat 1", Country = "NL" },
});
```

Only what is written in the initialiser is sent. A new node can also be an object you have, `Person.Create(person)`: null and empty lists are left out, and a `bool` or `int` nobody set is sent as `false` or `0`. The data is checked against the shape before it is sent; `ShapeValidationException` has every problem it finds.

#### Update

```csharp
var updated = Person.Update(p => new Person { Name = "Alicia", Email = null }).For("https://my.app/node1");
var computed = Person.Update(p => new Person { Name = p.Name.ToUpper() }).For("https://my.app/node1");
var paid = Invoice.Update(i => new Invoice { Status = InvoiceStatus.Paid }).Where(i => i.Status == InvoiceStatus.Sent);
var inEuros = Invoice.Update(i => new Invoice { Currency = "EUR" }).ForAll();

var overwritten = Person.Update(p => new Person { Knows = new[] { Node.Ref<Person>("https://my.app/node2") } }).For("https://my.app/node1");
var addRemove = Person
    .Update(p => new Person { Knows = p.Knows.Add(Node.Ref<Person>("https://my.app/node2")).Remove(Node.Ref<Person>("https://my.app/node3")) })
    .For("https://my.app/node1");

var upsert = Person.Upsert(p => new Person { Name = "Quinn" }).For("https://my.app/node4");
```

An upsert takes values only: a server refuses one that computes, such as `p.Name.ToUpper()`, as the node may not be there yet. Use an update.

The answer echoes what was written; it is not read back from the store. A computed value without a result, as when `p.Name` is missing in `p.Name.ToUpper()`, leaves the stored one as it is. For a set that was added to or removed from it has the change: `row.Get<ChangedSet>("knows").Added`.

`null` clears a property. An update has one target: `For`, `Where` or `ForAll`. It does not take an object, as that would write a `bool` or `int` nobody set over what is stored: name what changes, or use `NodeData`.

#### Delete

```csharp
var deleted = Person.Delete("https://my.app/node1");
var several = Person.Delete(["https://my.app/node1", "https://my.app/node2"]);          // or a string[] you have
var everyone = Person.DeleteAll();
var drafts = Invoice.DeleteWhere(i => i.Status == InvoiceStatus.Draft);     // the same as DeleteAll().Where(…)
var ofAnyShape = Shape.Delete(["https://my.app/node1", "https://my.app/node2"]);
```

#### Transactions

Committed when the function returns, rolled back when it throws. A transaction is of one store: a second store it reaches gets one of its own, with a warning. A store that holds none runs the queries at once, with a warning. A query that fails, is cancelled, takes too long, or is refused as its data does not fit the shape ends the transaction: it is rolled back, also when you catch the exception.

```csharp
await LinkedStorage.TransactionAsync(async tx =>
{
    var added = await Person.Create(() => new Person { Name = "Quinn" }).ExecAsync(tx);
    await Person.Update(p => new Person { Knows = p.Knows.Add(added) }).For("https://my.app/node1").ExecAsync(tx);
});
```

`tx` is a `LinkedTransaction`, for when you hand it to a method of your own. Inside the function, give every query the `tx`. One that is awaited plainly runs outside the transaction, and lasts when it is rolled back; a warning says so.

`await using var tx = LinkedStorage.Begin();` with `CommitAsync` and `RollbackAsync` is the same by hand. `State` says how it ended:

| `State` | What lasts |
| --- | --- |
| `Committed` | everything |
| `RolledBack` | nothing |
| `Failed` | a part: an earlier store has committed, or a store without transactions has kept a write |
| `Unknown` | nothing for certain: a store gave no clear answer to the commit, or a store without transactions to a write. Read it back |

`DatasetException.MayHaveRun` of the error is true when something may last that no store has confirmed. A write that got lost inside the transaction of a store is taken back, so it is false there. When the function of `TransactionAsync` throws an error of its own after such a write, the error is a `TransactionEndedException` with yours as the `InnerException`.

## Stores

`LinkedStorage` knows which store has which shapes: `SetDefaultDataset`, `SetDatasetForShapes`, `UnsetDatasetForShape`. A shape without a store of its own has that of the nearest shape it derives from. A query goes where its *shape* belongs; a relation into another store cannot be followed in one query, as `Customer` of an invoice shows. Such a node has no fields there: select it, and ask its own store for the rest with `ForAll`.

Warnings go to the standard error stream, or to your logger: `LinkedStorage.OnWarning = text => logger.LogWarning(text)`.

`RemoteDataset` talks to a data server, as `RemoteDataset` of `@_linked/server` does. Nothing is sent when it is made; `InitAsync` asks whether the server is there. A request is sent once and never repeated, redirects are not followed, and neither the token nor that of the user is in a message.

```csharp
var remote = new RemoteDataset("https://data.example.org", Environment.GetEnvironmentVariable("DATA_TOKEN"))
{
    Timeout = TimeSpan.FromSeconds(10),
    UserToken = (server, cancellationToken) => Task.FromResult<UserToken?>(null),      // the signed-in user, for each request
};

try
{
    await remote.InitAsync();
}
catch (RemoteDatasetException error)
{
    // Unreachable and Unauthorized have a class of their own. There is a Status, and a Code when the server gives one.
    Console.Error.WriteLine(error.Message);
}
```

`Timeout` covers the token of the user as well. When `UserToken` throws, the request goes without one, with a warning; a token that cannot be sent is an error. An answer longer than `MaxAnswerSize`, 256 MB, is refused. For a proxy, a certificate or a log give it a `Handler`, an `HttpMessageHandler` that does not follow redirects: `new HttpClientHandler { AllowAutoRedirect = false }`, or a `DelegatingHandler` around one. It stays yours to dispose.

Another kind of store implements `IDataset`, four methods that take the JSON and give the answer. `query.ExecAsync(dataset)` goes past the routing.

**From a file.** `DatasetsConfig` reads `linked.datasets.json`: `${VAR}` and `${VAR:-default}` are filled in from the environment, and a key that begins with `_` is a comment. The file is the same for an application in any language: `@_linked/server/shapes/quadstores/RemoteDataset` is the `RemoteDataset` of this library. Name other kinds in code; a name in the file is never loaded as code. Where a sync puts the shapes and ontologies is said by variables too, see [below](#your-shapes-and-ontologies-list-export-sync).

```csharp
var own = DatasetsConfig.Parse("""{"datasets": {"main": {"store": "my-app/MyDataset", "config": {}}}}""")
    .LoadStores(new Dictionary<string, Func<JsonElement, IDataset>> { ["my-app/MyDataset"] = settings => new MyDataset() });
LinkedStorage.SetDefaultDataset(own["main"]);
```

**What differs on a data server.** The store itself is behind it, and has the last word:

- A new node with an id of your choice, `Create(…).WithId(…)`, is refused with 403. `Upsert(…).For(id)` writes one.
- An update of a node that does not exist gives a row all the same, and an update or a delete of many does not say how many there were.
- A write that fails may have been done all the same, when the connection breaks, or when a proxy gives up on the server or answers in its place (408, 502, 504, 524, or any 5xx that is not the JSON of the server). `DatasetException.MayHaveRun` says whether that is possible, also for a commit and for `TransactionAsync`. It is not sent again.
- Reads of triples and terms, a property of a context, and `Shape.Delete` are refused. So is what the store behind it cannot do, such as grouping on some.

## Shapes known only at run time

```csharp
Shapes.Register(typeof(Person).Assembly);
var dynamic = Shapes.Open("https://linked.cm/shape/people/Person");
var byLabel = dynamic.Select(["name", "knows.name"]).Where(p => p.Get<string>("name") == "Moa");
var fromData = dynamic.Create(new NodeData { { "name", "Moa" }, { "email", "moa@example.org" } });

foreach (Row row in await byLabel)
{
    Console.WriteLine(row.Get<string>("name"));
}
```

**Catalogs.** The registry holds one shape for an IRI. A program that serves several projects, or several branches of one, reads the shapes of each into a `ShapeCatalog`: the same IRI can have other properties there. It takes the JSON that `toWire` of `@_linked/core` gives.

```csharp
var branch = ShapeCatalog.FromJson(
    """
    [{"id": "https://example.org/shape/Task", "label": "Task", "propertyShapes": [
      {"id": "https://example.org/shape/Task.title", "label": "title", "path": {"id": "https://example.org/title"}, "maxCount": 1}]}]
    """,
    name: "project-1#main");
var tasks = branch.Open("https://example.org/shape/Task").Select(["title"]);

var alsoTasks = ShapeCatalog.With(branch, () => Shapes.Open("https://example.org/shape/Task").Select(["title"]));
```

A query keeps the catalog it was made in, wherever it is sent. `With` is for code that does not know of catalogs: in the function, and in what it awaits, `Shapes.Open` knows the shapes of the catalog and those of the library, and no others. Requests that run beside it see nothing of it. A shape of a catalog goes to the store of the class with its IRI, or with that of the nearest shape it extends, else to the default store.

## Whole graphs

```csharp
var ontology = Graph
    .Create(() => new OntologyGraph { Id = OntologyGraph.IriFor("people"), Package = "people", Version = "1.0.0" })
    .WithContent(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."));
var patch = Graph.PatchContent<DraftGraph>("https://example.org/graphs/draft")
    .Delete(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."))
    .Insert(GraphContent.Turtle("<urn:a> <urn:b> \"d\" ."));
```

## Your shapes and ontologies: list, export, sync

The shapes of an assembly are known once it is registered, or once one of them is used.

```csharp
Shapes.Register(typeof(Person).Assembly);

IReadOnlyList<ShapeMetadata> all = Shapes.All;                                    // the library's own first
ShapeMetadata person = Shapes.Get<Person>();                                      // or by IRI: Shapes.Get("https://…")
ShapeMetadata? unknown = Shapes.Registry.Find("https://example.org/unknown");     // null
var ofPackage = Shapes.Registry.InPackage("people");
var forClass = Shapes.Registry.ForClass(Schema.Person);
var kinds = Shapes.Registry.SubShapesOf(Shapes.Get<NamedGraph>());
var labels = person.AllProperties.Select(p => p.Label);
```

**Turtle.** SHACL, the same text for the same shapes in any order. `ShapeHash.Of` is the hash that a sync compares.

```csharp
string? package = ShapeTurtle.WritePackage("people");
string turtle = ShapeTurtle.Write(
    [Shapes.Get<Person>(), Shapes.Get<Invoice>()],
    new() { Prefixes = new Dictionary<string, string> { ["schema"] = Schema.Namespace } });
string hash = ShapeHash.Of(Shapes.Get<Person>());
```

**Sync.** Stores the shapes, for tools and validators. Each package is a graph of its own, `https://linked.cm/pkg/people/graph/shapes`. It goes to the store its shapes belong to, and is written only when it changed, whichever language stored it last.

```csharp
RoutedSyncResult<ShapeGraphSyncResult> synced = await LinkedStorage.SyncShapeGraphsAsync();
foreach (var (store, result) in synced.Synced)
{
    Console.WriteLine($"{store}: wrote {string.Join(", ", result.Written)}");
}

synced.ThrowIfFailed();       // a store that fails does not stop the others
```

It covers `Shapes.All`: the shapes of the library, and those that are registered or used so far, so register every assembly first. `ShapeGraphSyncOptions` has the rest: only some `Packages`, `Force`, `DropOrphans` for the graphs of packages this program does not know, and `AppGraph`, a graph for the rule that an owned node has one owner. `remote.SyncShapeGraphsAsync()` is the same for one store.

The environment can choose other graphs, for every program that syncs to the store alike: `LINKED_SHAPE_GRAPH` is `package`, `default` for the default graph, or the IRI of one graph for all. `Targets` in the options says it in code.

**Ontologies.** An ontology of your own can have its data, the classes and what they are called, in Turtle files. Embed them, with `<EmbeddedResource Include="data/*.ttl" />` in the project, and name them:

```csharp
// examples/People/Ontologies/Billing.cs
[Ontology("billing", SuggestedPrefix = "bill", Data = ["data/billing.ttl"])]
public static class Billing
{
    public const string Namespace = "https://example.org/billing#";
```

The sync stores them as graphs too, `https://linked.cm/pkg/people/graph/ontology`, each only when a file changed. From them a store knows that a credit note is an invoice, so that `Invoice.Select()` finds both.

```csharp
Ontology.Register(typeof(Billing).Assembly);
RoutedSyncResult<OntologyGraphSyncResult> stored = await LinkedStorage.SyncOntologiesAsync();
stored.ThrowIfFailed();
```

The ontologies of a package go to the default store, and to each store with shapes of the package or for its classes. `remote.SyncOntologiesAsync()` is for one store, `OntologyGraphSyncOptions` has `Packages`, `Force` and `DropOrphans`, and `LINKED_ONTOLOGY_GRAPH` can name one graph for all. Three things to know:

- Before the first write, the store gets a few triples, to see whether it finds a node by a class above its own. They are removed again. If it does not, a warning says so.
- A file that is missing, or no Turtle, gives a warning, and the graph of its package stays as it is.
- The vocabulary of the library is stored as well. Programs with different versions of the library that share a store write that one graph in turns.

**One by one.** A store without graphs gets each shape as nodes of its default graph. The sync above does so by itself when it must, except over a `RemoteDataset`: a data server lets no client replace a stored shape. Then nothing changes, and the error says so.

```csharp
IDataset dataset = new MyDataset();
using var stop = new CancellationTokenSource(TimeSpan.FromMinutes(1));
var written = await dataset.SyncShapesAsync(cancellationToken: stop.Token);
bool changed = await dataset.SyncShapeAsync<Person>();
```

`SyncShapesAsync` stops at the first failure. To go on, or to show progress, run the steps yourself:

```csharp
foreach (var step in await dataset.PlanShapeSyncAsync(new() { Orphans = OrphanScope.OwnedNamespaces }))
{
    try
    {
        await step.RunAsync();
    }
    catch (DatasetException error)
    {
        Console.Error.WriteLine($"{step} failed: {error.Message}");
    }
}
```

Print the steps (`write https://…`, `remove https://…`) to see what a sync would do. Without shapes of your own, only the library's are written.

`Orphans` says what happens to stored shapes that this process does not know. They stay by default. `OwnedNamespaces` removes those of your packages, so register every assembly of a package first. `All` removes every other shape in the store: only for the one app that writes shapes there, with all of them registered. It is refused when none of yours is.

Two shapes with the same IRI are refused, when they are registered.

## Common mistakes

**An empty list of ids.** `ForAll(ids)` with no ids is nobody: the answer is an empty list, and nothing is sent. `ForAll()`, without a list, reads every node. (Up to version 1.10 of the JSON an empty list read every node too.)

```csharp
var ids = new List<NodeId>();
var nobody = await Person.SelectAll().ForAll(ids);
```

**A property of a context, over a `RemoteDataset`.** `p.Name == QueryContext.Get<Person>("user").Name` is refused there, as a data server has contexts of its own. Compare nodes where you can, `i.Customer == QueryContext.Get("user")`, or read the value first.

**`Take` twice.** A page only gets smaller, as in LINQ: `Take(3).Take(9)` is 3, and `One()` gives one node whatever `Take` follows. In TypeScript the last one wins.

**`Take` before `Count`.** `Person.Select().Take(5).Count()` counts all of them: a count has no page. The same holds for `Exists`. And `Where` after `Take` filters first, whatever the order in C#.

**The order of an enum.** It is stored as text, so `i.Status > InvoiceStatus.Draft`, sorting by it and calculating with it are refused. `i.Get<string>("status")` reads the text, if its order will do.

**Ignoring case.** A query compares exactly. A `HashSet` with a comparer of its own is refused; compare `p.Name.ToLower()` with a list in lower case.

**The text of an enum or a boolean.** `i.Status.ToString()` is `Sent` in C# and `sent` in a store, so it is refused, in `$"…"` too. `Expr.Str(i.Status)` is the text as it is stored.

**Rounding.** `Math.Round` in a query is the one of the store, which rounds a half up: 2.5 is 3. In C# it is 2.

**Days.** Use `DateOnly` for an `xsd:date`. The day is that of UTC, so in a property of another type with `Datatype = Xsd.date` a local midnight is the day before, east of Greenwich. Such a value is refused.

**Dates without a zone.** A `DateTime` whose `Kind` is `Unspecified`, such as `new DateTime(2024, 1, 1)`, is read as UTC, not as local time. Use `DateTimeOffset`, or give the kind.

**Fractions of a millisecond.** The JSON has milliseconds. The rest of a `DateTime` is cut off without an error, so do not look up a time by equality.

**Text your program makes first.** C# joins `1.5 + "x"` before the query sees it, in the culture of the thread: `1,5x` in many. In `p.Name + 1.5` the library writes the number, and it is always `1.5`.

## Good to know

- `!` in `p.Address!.Street` is for the compiler: in a query, reading through a missing node gives nothing, and never throws.
- The size of a set, `p.Knows.Count`, stands wherever a number does, but in a list only when a property or another size is looked for.
- Two calls of `Where` must both hold. `OrderBy` starts a new sort; `ThenBy` adds to it.
- Integer division would cut off the fraction in C# but not in a store, so `l.Quantity / 2` is refused: write `l.Quantity / 2m`.
- `DateTime.UtcNow` is the time at which the query is built, `Expr.Now()` the time at which it runs.
- An answer with a number that its property cannot hold, above 2,147,483,647 for an `int` or 7.9 × 10²⁸ for a `decimal`, is an `AnswerException` as a whole, which names the property and the number. A wrong or missing number would go unnoticed. `xsd:integer` has no limit, so take `long` or `double` where another program may write more.
- Numbers travel as doubles. A `long` that a double cannot hold is refused, not rounded; a `decimal` keeps the 15 to 17 digits of a double.
- A query of thousands of nested conditions is refused, as the stack has an end. Give a list instead: `names.Contains(p.Name)`.
- `Pattern` and `Regex` in a query are JavaScript's syntax, as every store reads them; what only .NET knows is refused.
- Shapes and expressions are read by reflection. The library is not annotated for trimming or native AOT; do not trim it.

## Testing

```bash
dotnet test
```

The suite runs every case of the [wire contract](../contract/README.md) and compares bytes. [`contract.lock.json`](contract.lock.json) pins the version and digest. The contract is read from `../contract`, or from `LINKED_CONTRACT_DIR`. [`FEATURES.md`](FEATURES.md) lists what is covered. The code blocks of this file run as a test too.

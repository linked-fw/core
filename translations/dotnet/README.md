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

## An application

The code below is that of [`examples/People`](examples/People), which runs as a test. `dotnet run --project examples/People -f net10.0` runs it here, and needs no server.

**The ontology.** A class of constants. A constant has the name of its term, so it can be found; `class` becomes `class_`, `3DModel` becomes `_3DModel`.

```csharp
// examples/People/Ontologies/Schema.cs
[Ontology("schema", SuggestedPrefix = "schema")]
public static class Schema
{
    public const string Namespace = "https://schema.org/";

    public const string Person = Namespace + "Person";
```

**The shapes.** What a node of a class must look like. The type of a property says most of it, and `[Property]` the rest.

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

// A query is checked by the compiler, and so is its result.
var people = await Person
    .Select(p => new { p.Id, p.Name, p.BirthDate, Friends = p.Knows.Select(f => f.Name) })
    .Where(p => p.Name == "Semmy");
```

`people` is a list of what the lambda makes: `people[0].Name` is a `string`, `people[0].BirthDate` a `DateOnly?`.

## Shapes

| C# type | Meaning |
| --- | --- |
| `string`, `int` | exactly one value |
| `string?`, `int?` | at most one |
| `IReadOnlyList<T>`, `List<T>`, `T[]` | any number |
| `int`, `decimal`, `bool`, `DateTime`, `DateOnly`, `TimeOnly`, … | the XSD datatype |
| an enum | one of its names, in camel case |
| a shape class | a node of that shape |

`Name` is `name` in the JSON. Where the type is not enough, `[Property]` has the options of SHACL: `Required`, `MinCount`, `MaxCount`, `MinLength`, `MaxLength`, `Pattern`, `MinInclusive`, `In`, `Datatype`, `NodeKind`, `Class`, `Contains`, `List` and more. One attribute serves literals and relations, as the C# type tells them apart. `Pattern` is a JavaScript regular expression, as every store reads it that way, with the flags `i`, `m`, `s` and `u`: `\d` is an ASCII digit, and `$` the very end. A property without `[Property]` is yours, and unknown to queries.

A subclass inherits properties and may narrow them, with `new`; the new declaration replaces the old one, so repeat a pattern, a range, a length or a list of allowed values you want to keep.

`[assembly: LinkedPackage("people")]` names your package; the IRIs of your shapes start with it. A path can use SPARQL's operators: `[Property("^<" + Schema.knows + ">/<" + Schema.name + ">")]`.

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

A prefix that is not loaded is refused, never passed on. The id a query is about can have a prefix, in `For`, `ForAll`, `Exists` and `Delete`; an id in data or in a condition is taken as it is, so write `Prefix.ToFull` there. In a path of `[Property]` write IRIs in full: a prefix is stored as it is written, and a store that gets the shape from a sync finds no data for it.

## Queries

A query starts at the shape, and never changes: each method gives a new one. Awaiting it runs it; so does `ExecAsync`, which takes a `CancellationToken`, a store or a transaction. A query that nobody awaits is not sent, and the compiler warns of it (CS4014). `ToJson()` shows what is sent.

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

What the lambda gives is the type of a row: one value, an anonymous object, a record of yours, or an array. A value that is absent is `null` or an empty list. Where the C# type has no room for that, an `int` or a required `string`, a missing value is an `AnswerException` that names the field; write `(int?)` when a value can be missing. An answer is never trusted: what does not fit is refused, not converted.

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

A sub-select can be filtered, sorted and paged. `SelectAll` gives objects of the class.

```csharp
var detailed = Person.Select(p => p.Knows.Select(f => f.Name));
IReadOnlyList<Person> allPeople = await Person.SelectAll();
var detailedAll = Person.Select(p => p.Knows.SelectAll());
var oldest = Person.Select(p => p.Knows.Where(f => f.BirthDate != null).OrderBy(f => f.BirthDate).Take(3).Select(f => new { f.Name, f.BirthDate }));
```

#### Where and equals

A term of an ontology, or an IRI, is a node where one is expected.

```csharp
var filtered = Person.Select().Where(p => p.Name == "Semmy");
var byRef = Invoice.Select().Where(i => i.Customer == "https://my.app/node3");
```

#### And, or

```csharp
var and = Person.Select(p => p.Knows.Where(f => f.Name == "Moa" && f.Email != null));
var or = Person.Select(p => p.Knows.Where(f => f.Name == "Jinx" || f.Email == null));
```

#### Set filtering

`Any` is core's `some`, `All` is `every`, and `!…Any` is `none`. `Each` is any member, core's implicit some.

```csharp
var implicitSome = Person.Select().Where(p => p.Knows.Each().Name == "Moa");
var explicitSome = Person.Select().Where(p => p.Knows.Any(f => f.Name == "Moa"));
var every = Person.Select().Where(p => p.Knows.All(f => f.Name == "Moa" || f.Name == "Jinx"));
var none = Person.Select().Where(p => !p.Knows.Any(f => f.Name == "Moa"));
```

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
| Comparison | `==`, `!=`, `>`, `>=`, `<`, `<=`, `CompareTo` for texts, `list.Contains(p.Name)`, `Expr.NotOneOf` |
| Null | `!= null`, `== null`, `??`, `Expr.FirstDefined` |
| Type | `ToString()`, `Expr.Iri`, `Expr.IsIri`, `Expr.IsLiteral`, `Expr.IsBlank`, `Expr.IsNumeric`, `Expr.Lang`, `Expr.Datatype` |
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
```

`For` and `ForAll` read the value when they are called, `Remove(…)` when the query is sent, so send it within the scope. Everywhere else the query holds the name, and a data server refuses a name it is sent.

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

`null` clears a property. An update has one target: `For`, `Where` or `ForAll`. It does not take an object, as that would write a `bool` or `int` nobody set over what is stored: name what changes, or use `NodeData`.

#### Delete

```csharp
var deleted = Person.Delete("https://my.app/node1");
var several = Person.Delete(["https://my.app/node1", "https://my.app/node2"]);
var everyone = Person.DeleteAll();
var drafts = Invoice.DeleteWhere(i => i.Status == InvoiceStatus.Draft);
var ofAnyShape = Shape.Delete(["https://my.app/node1", "https://my.app/node2"]);
```

#### Transactions

Committed when the function returns, rolled back when it throws. A transaction is of one store: a second store it reaches gets one of its own, with a warning. A store that holds none runs the queries at once, with a warning. Both go to `System.Diagnostics.Trace`.

```csharp
await LinkedStorage.TransactionAsync(async tx =>
{
    var added = await Person.Create(() => new Person { Name = "Quinn" }).ExecAsync(tx);
    await Person.Update(p => new Person { Knows = p.Knows.Add(added) }).For("https://my.app/node1").ExecAsync(tx);
});
```

`await using var tx = LinkedStorage.Begin();` with `CommitAsync` and `RollbackAsync` is the same by hand. When the store does not answer the commit, `State` is `Unknown`: the writes last or they do not. Read them back.

## Stores

`LinkedStorage` knows which store has which shapes: `SetDefaultDataset`, `SetDatasetForShapes`, `UnsetDatasetForShape`. A shape without a store of its own has that of the nearest shape it derives from. A query goes where its *shape* belongs; a relation into another store cannot be followed in one query, as `Customer` of an invoice shows.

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

Give it an `HttpClient` of your own for a proxy or for logging, with `AllowAutoRedirect = false` on its handler: an answer that comes from elsewhere after a redirect is refused. Another kind of store implements `IDataset`, four methods that take the JSON and give the answer. `query.ExecAsync(dataset)` goes past the routing.

**From a file.** `DatasetsConfig` reads `linked.datasets.json`: `${VAR}` and `${VAR:-default}` are filled in from the environment, and a key that begins with `_` is a comment. The file is the same for an application in any language: `@_linked/server/shapes/quadstores/RemoteDataset` is the `RemoteDataset` of this library. Name other kinds in code; a name in the file is never loaded as code.

```csharp
var own = DatasetsConfig.Parse("""{"datasets": {"main": {"store": "my-app/MyDataset", "config": {}}}}""")
    .LoadStores(new Dictionary<string, Func<JsonElement, IDataset>> { ["my-app/MyDataset"] = settings => new MyDataset() });
LinkedStorage.SetDefaultDataset(own["main"]);
```

**What differs on a data server.** The store itself is behind it, and has the last word:

- A new node with an id of your choice, `Create(…).WithId(…)`, is refused with 403. `Upsert(…).For(id)` writes one.
- An update of a node that does not exist gives a row all the same, and an update or a delete of many does not say how many there were.
- A write that ends as `RemoteDatasetUnreachableException` may have been done: `MayHaveRun` says whether that is possible. It is not sent again.
- Reads of triples and terms, a query that names a context without a value, and `Shape.Delete` are refused. So is what the store behind it cannot do, such as grouping on some.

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

A query keeps the catalog it was made in, wherever it is sent. `With` is for code that does not know of catalogs: in the function, and in what it awaits, `Shapes.Open` knows the shapes of the catalog and those of the library, and no others. Requests that run beside it see nothing of it. A shape of a catalog has no class, so its queries go to the default store.

## Whole graphs

```csharp
var ontology = Graph
    .Create(() => new OntologyGraph { Id = OntologyGraph.IriFor("people"), Package = "people", Version = "1.0.0" })
    .WithContent(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."));
var patch = Graph.PatchContent<DraftGraph>("https://example.org/graphs/draft")
    .Delete(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."))
    .Insert(GraphContent.Turtle("<urn:a> <urn:b> \"d\" ."));
```

## Your shapes: list, export, sync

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

**Sync.** Stores the shapes in a dataset, for tools and validators. Only shapes that changed are written, whichever language stored them last.

```csharp
IDataset dataset = new MyDataset();
using var stop = new CancellationTokenSource(TimeSpan.FromMinutes(1));
var written = await dataset.SyncShapesAsync(cancellationToken: stop.Token);
bool changed = await dataset.SyncShapeAsync<Person>();
```

Not over a `RemoteDataset` yet: a data server lets no client choose the id of a new node, or replace a shape while the links to it stay. Nothing changes then, and the error says so. Use a dataset that talks to the store itself.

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

A sync covers `Shapes.All`: the shapes of the library, and those that are registered or used so far. Print that list, or the steps of `PlanShapeSyncAsync` (`write https://…`, `remove https://…`), to see what a sync would do. Without shapes of your own, only the library's are written.

`Orphans` says what happens to stored shapes that this process does not know. They stay by default. `OwnedNamespaces` removes those of your packages, so register every assembly of a package first. `All` removes every other shape in the store: only for the one app that writes shapes there, with all of them registered. It is refused when none of yours is.

Two shapes with the same IRI are refused, when they are registered.

## Common mistakes

**The node outside a condition on members.** Within `Any`, `All` and the `Where` of a relation, the JSON has only paths of the member. `p.Name` is written as the *member's* name there:

```csharp
// Not "a friend with my name": every friend has its own name, so this finds everyone with a friend that has a name.
var wrong = Person.Select().Where(p => p.Knows.Any(f => f.Name == p.Name));

// Your name is a value of the program.
var myName = "Moa";
var right = Person.Select().Where(p => p.Knows.Any(f => f.Name == myName));
```

The TypeScript library writes the same, so a select is not refused. The condition of an update or a delete is, and so is the outer node itself: `p.Knows.Contains(p)`, `f => f == p`. The fields of a sub-select follow the same rule: select `p.Name` beside it.

**An empty list of ids.** `ForAll(ids)` with no ids reads *every* node, as in TypeScript. If the list can be empty, check it first:

```csharp
var ids = new List<NodeId>();
if (ids.Count > 0)
{
    var found = Person.SelectAll().ForAll(ids);
}
```

**A property of a context.** Avoid `p.Name == QueryContext.Get<Person>("user").Name`. The server looks `name` up on the shape you query, not on the shape of the context. When the two differ, it may refuse the query or read another property. Compare nodes instead where you can, `i.Customer == QueryContext.Get("user")`, or read the value first.

**`Take` twice.** A page only gets smaller, as in LINQ: `Take(3).Take(9)` is 3, and `One()` gives one node whatever `Take` follows. In TypeScript the last one wins.

**`Take` before `Count`.** `Person.Select().Take(5).Count()` counts all of them: a count has no page. The same holds for `Exists`. And `Where` after `Take` filters first, whatever the order in C#.

**The order of an enum.** It is stored as text, so `i.Status > InvoiceStatus.Draft`, sorting by it and calculating with it are refused. `i.Get<string>("status")` reads the text, if its order will do.

**Ignoring case.** A query compares exactly. A `HashSet` with a comparer of its own is refused; compare `p.Name.ToLower()` with a list in lower case.

**Days.** Use `DateOnly` for an `xsd:date`. The day is that of UTC, so in a property of another type with `Datatype = Xsd.date` a local midnight is the day before, east of Greenwich. Such a value is refused.

**Dates without a zone.** A `DateTime` whose `Kind` is `Unspecified`, such as `new DateTime(2024, 1, 1)`, is read as UTC, not as local time. Use `DateTimeOffset`, or give the kind.

**Fractions of a millisecond.** The JSON has milliseconds. The rest of a `DateTime` is cut off without an error, so do not look up a time by equality.

**Text your program makes first.** C# joins `1.5 + "x"` before the query sees it, in the culture of the thread: `1,5x` in many. In `p.Name + 1.5` the library writes the number, and it is always `1.5`.

## Good to know

- `!` in `p.Address!.Street` is for the compiler: in a query, reading through a missing node gives nothing, and never throws.
- A boolean property as a condition is a comparison: `p.Active == true`. Alone it is refused in most places, as the wire has no form for it there.
- The size of a set comes first in a comparison or calculation, `p.Knows.Count > 2`, and two sizes cannot be combined.
- Two calls of `Where` must both hold. `OrderBy` starts a new sort; `ThenBy` adds to it.
- Integer division would cut off the fraction in C# but not in a store, so `l.Quantity / 2` is refused: write `l.Quantity / 2m`.
- `DateTime.UtcNow` is the time at which the query is built, `Expr.Now()` the time at which it runs.
- Numbers travel as doubles. A `long` that a double cannot hold is refused, not rounded; a `decimal` keeps the 15 to 17 digits of a double.
- A property that a subclass hides with `[Disallowed]` keeps its other options in the metadata, with a `MaxCount` of 0.
- A query of thousands of nested conditions is refused, as the stack has an end. Give a list instead: `names.Contains(p.Name)`.
- Shapes and expressions are read by reflection. The library is not annotated for trimming or native AOT; do not trim it.

## Testing

```bash
dotnet test
```

The suite runs every case of the [wire contract](../contract/README.md) and compares bytes. [`contract.lock.json`](contract.lock.json) pins the version and digest. The contract is read from `../contract`, or from `LINKED_CONTRACT_DIR`. [`FEATURES.md`](FEATURES.md) lists what is covered. The code blocks of this file run as a test too.

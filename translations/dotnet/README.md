# Linked.Core for .NET

Declare the shapes of your linked data as C# classes, and write queries as C# expressions. Every query becomes DSL-JSON, the wire format that the stores of `@_linked/core` read: the same bytes the TypeScript library writes for the same query.

- LINQ as you know it: `Where`, `Select`, `OrderBy`, `GroupBy`, `Any`, `All`, `Contains`, `??`, `?:`, string interpolation, query syntax.
- List your shapes, write them as Turtle, and sync them to a store.
- Checked by the compiler: names, types, and what can be null.
- Create, update, upsert and delete with object initialisers, validated against the shape before anything is sent.
- Targets .NET 8 and .NET 10. No dependencies.

## Install

```bash
dotnet add package Linked.Core
```

The package is not published yet. Until then, reference `src/Linked.Core/Linked.Core.csproj`.

## Shapes

A shape is a class that derives from `Shape`. Each property says which RDF property it reads.

```csharp
using Linked;

[assembly: LinkedPackage("my-app")]

[Shape("https://schema.org/Person")]
public class Person : Shape
{
    [Property("https://schema.org/name")]
    public string Name { get; set; } = "";

    [Property("https://schema.org/birthDate")]
    public DateTime? BirthDate { get; set; }

    [Property("https://schema.org/active")]
    public bool Active { get; set; }

    [Property("https://schema.org/award")]
    public IReadOnlyList<string> Awards { get; set; } = [];

    [Property("https://schema.org/spouse")]
    public Person? Spouse { get; set; }

    [Property("https://schema.org/knows")]
    public IReadOnlyList<Person> Friends { get; set; } = [];

    [Property("https://schema.org/owns")]
    public IReadOnlyList<Pet> Pets { get; set; } = [];
}

[Shape("https://schema.org/Pet")]
public class Pet : Shape
{
    [Property("https://schema.org/name")]
    public string? Name { get; set; }
}

[Shape("https://schema.org/Dog")]
public class Dog : Pet
{
    [Property("https://schema.org/height")]
    public decimal? Height { get; set; }
}
```

The C# type says most of the rest:

| C# type | Meaning |
| --- | --- |
| `string`, `int` | exactly one value |
| `string?`, `int?` | at most one |
| `IReadOnlyList<T>`, `List<T>`, `T[]` | any number |
| `int`, `decimal`, `bool`, `DateTime`, `DateOnly`, `TimeOnly`, … | the XSD datatype |
| an enum | one of its names, in camel case |
| a shape class | a node of that shape |

`Name` is `name` in the JSON. Where the type is not enough, `[Property]` has the options of SHACL: `Label`, `MinCount`, `MaxCount`, `Datatype`, `Pattern`, `MinInclusive`, `Class`, `Contains`, `List` and more. A subclass inherits properties and may narrow them, with `new`; the new declaration replaces the old one, so repeat a pattern, a range, a length or a list of allowed values you want to keep. `Pattern` is a JavaScript regular expression, as every store reads it that way, with the flags `i`, `m`, `s` and `u`: `\d` is an ASCII digit, and `$` the very end. A property without `[Property]` is yours, and unknown to queries.

`LinkedPackage` names your package; the IRIs of your shapes start with it. A path can use SPARQL's operators: `[Property("^<https://schema.org/parent>/<https://schema.org/name>")]`. Write IRIs in full there: a prefix is stored as it is written, and a store that gets the shape from a sync finds no data for it.

The id a query is about can have a prefix: after `Prefixes.Add("ex", "https://example.org/")`, `For("ex:moa")` is the full IRI. So do `ForAll`, `Exists` and `Delete`; an id in data or in a condition is taken as it is.

## Queries

A query starts at `Linked<T>`. Queries never change: each method gives a new one.

```csharp
var adults = Linked<Person>
    .Where(p => p.BirthDate < DateTime.UtcNow.AddYears(-18) && p.Friends.Any(f => f.Name == "Moa"))
    .OrderBy(p => p.Name)
    .Take(20)
    .Select(p => new { p.Name, Spouse = p.Spouse!.Name, Friends = p.Friends.Count });

// The same in query syntax.
var same = (from p in Linked<Person>.All
            where p.BirthDate < DateTime.UtcNow.AddYears(-18) && p.Friends.Any(f => f.Name == "Moa")
            orderby p.Name
            select new { p.Name, Spouse = p.Spouse!.Name, Friends = p.Friends.Count }).Take(20);

string json = adults.ToJson();
```

A second `Where` adds a condition, as LINQ does; in TypeScript it replaces the first. Variables of your program are evaluated when the query is built. What a condition, a field or a sort key cannot do is refused at that moment, with the part that is wrong: `p.Name.Trim()` *cannot be used in a query: of a string, a query has Length, ToUpper, …*

**Relations.** `Select` on a relation is a sub-select, which can be filtered, sorted and paged. `Each()` goes on with any member. `OfType` or a cast reads a subclass.

```csharp
var friends = Linked<Person>.Select(p => new
{
    p.Name,
    ActiveFriends = p.Friends.Where(f => f.Active == true).OrderBy(f => f.Name).Take(3).Select(f => new { f.Name, f.BirthDate }),
    FriendsOfFriends = p.Friends.Each().Friends.Each().Name,
    Dogs = p.Pets.OfType<Dog>().Select(d => new { d.Name, d.Height }),
});
```

**Conditions.** Everything you would write in C#; `Expr` has the few functions C# lacks.

```csharp
var names = new[] { "Moa", "Jinx" };
var some = Linked<Person>.Where(p =>
    names.Contains(p.Name)
    && p.Spouse == null
    && !p.Friends.All(f => f.Active == true)
    && (p.Name.ToLower().StartsWith("m") || p.Awards.Contains("Nobel Prize"))
    && Expr.NotOneOf(p.Name, "Quinn"));
```

**Computed fields.**

```csharp
var computed = Linked<Person>.Select(p => new
{
    Label = $"{p.Name} ({p.Spouse!.Name})",
    Born = p.BirthDate!.Value.Year,
    Kind = p.Active == true ? "member" : "guest",
    Id = Expr.Sha256(p.Name),
});
```

**Which nodes, and from where.**

```csharp
var one = Linked<Person>.Select(p => p.Name).For("https://example.org/moa");
var two = Linked<Person>.Select(p => p.Name).ForAll("https://example.org/moa", "https://example.org/jinx");
var draft = Linked<Person>.SelectAll().From("https://example.org/graphs/draft");
var others = Linked<Person>.Select(p => p.Name).Minus(p => p.Name == "Moa");
```

**Groups.**

```csharp
var perYear = Linked<Person>.All
    .GroupBy(p => p.Name)
    .Where(g => g.Count() > 1)
    .Select(g => new { Name = g.Key, Count = g.Count(), Youngest = g.Max(p => p.BirthDate) })
    .OrderByDescending(r => r.Count);
```

**Counting and asking.**

```csharp
var active = Linked<Person>.Where(p => p.Active == true).Count();
var anyone = Linked<Person>.Where(p => p.Name == "Moa").Exists();
var known = Linked<Person>.Exists("https://example.org/moa");
```

**Reusable selections.** A `FieldSet` holds fields; `PreloadFor` selects what a component asks for.

```csharp
var card = FieldSet.For<Person>(p => new { p.Name, p.BirthDate });
var cards = Linked<Person>.Select(card.Add("spouse.name"));
var page = Linked<Person>.Select(p => new object?[] { p.Name, p.Friends.PreloadFor(card) });
```

**The signed-in user, and the like.** A context is a node known by name. The query can name it before it has a value. A value holds until the scope ends, and only for the code that runs in it, so requests that run at the same time do not see each other's. `For` and `ForAll` read the value when they are called, `Remove(…)` when the query is sent, so send it within the scope. Everywhere else the query holds the name.

```csharp
var mine = Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Contains(Node.Context<Person>("user")));

using (LinkedContext.Set("user", "https://example.org/moa"))
{
    var me = Linked<Person>.SelectAll().For(Node.Context("user"));
}
```

## Changes

```csharp
var create = Linked<Person>.Create(() => new Person
{
    Name = "Moa",
    Active = true,
    Spouse = Node.Ref<Person>("https://example.org/jinx"),
    Pets = new Pet[] { new Dog { Name = "Rex", Height = 0.6m } },
});

var update = Linked<Person>
    .Update(p => new Person
    {
        BirthDate = null,
        Name = p.Name + " the Great",
        Friends = p.Friends.Add(Node.Ref<Person>("https://example.org/quinn")),
    })
    .For("https://example.org/moa");

var bulk = Linked<Person>.Update(p => new Person { Active = false }).Where(p => p.BirthDate == null);
var upsert = Linked<Person>.Upsert(p => new Person { Name = "Quinn", Active = true }).For("https://example.org/quinn");
var delete = Linked<Person>.Delete("https://example.org/moa");
var tidy = Linked<Person>.DeleteWhere(p => p.Active == false);
```

Only what is written in the initialiser is sent; `null` clears a property. A new node can also be an object you have, `Linked<Person>.Create(person)`: null and empty lists are left out, and a `bool` or `int` nobody set is sent as `false` or `0`. An update does not take an object, as it would write those over what is stored: name what changes, or use `NodeData`.

An update has one target: `For`, `Where` or `ForAll`. (In TypeScript a second one replaces the first.) `ToJson()` checks the data against the shape and throws `ShapeValidationException` with every problem it finds.

## Shapes known only at run time

```csharp
Shapes.Register(typeof(Person).Assembly);
var people = Shapes.Open("https://linked.cm/shape/my-app/Person");
var byLabel = people.Select("name", "friends.name").Where(p => p.Get<string>("name") == "Moa");
var fromData = people.Create(new NodeData { { "name", "Moa" }, { "active", true } });
```

## Graphs and triples

```csharp
var ontology = Graph
    .Create(() => new OntologyGraph { Id = OntologyGraph.IriFor("my-app"), Package = "my-app", Version = "1.0.0" })
    .WithContent(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."));
var patch = Graph.Patch<DraftGraph>("https://example.org/graphs/draft")
    .Delete(GraphContent.Turtle("<urn:a> <urn:b> \"c\" ."))
    .Insert(GraphContent.Turtle("<urn:a> <urn:b> \"d\" ."));
var triples = Triples.ForNode("https://example.org/moa").Take(100);
```

## Sending

The library writes queries; it does not talk to a store itself. Implement `ILinkedDataset`, one method that takes the JSON and gives the answer, and use `SendAsync`:

```csharp
ILinkedDataset dataset = new MyDataset();
string answer = await adults.SendAsync(dataset);
string inTransaction = await update.InTransaction("t-1").SendAsync(dataset);
```

`InTransaction` comes last: a query in a transaction cannot be built on.

## Your shapes: list, export, sync

The shapes of an assembly are known once it is registered, or once one of them is used.

```csharp
Shapes.Register(typeof(Person).Assembly);

IReadOnlyList<ShapeMetadata> all = Shapes.All;                                    // the library's own first
ShapeMetadata person = Shapes.Get<Person>();                                      // or by IRI: Shapes.Get("https://…")
ShapeMetadata? unknown = Shapes.Registry.Find("https://example.org/unknown");     // null
var ofPackage = Shapes.Registry.InPackage("my-app");
var forClass = Shapes.Registry.ForClass("https://schema.org/Pet");
var kinds = Shapes.Registry.SubShapesOf(Shapes.Get<Pet>());
var labels = person.AllProperties.Select(p => p.Label);
```

**Turtle.** SHACL, the same text for the same shapes in any order. `ShapeHash.Of` is the hash that a sync compares.

```csharp
string? package = ShapeTurtle.WritePackage("my-app");
string turtle = ShapeTurtle.Write(
    [Shapes.Get<Person>(), Shapes.Get<Pet>()],
    new() { Prefixes = new Dictionary<string, string> { ["schema"] = "https://schema.org/" } });
string hash = ShapeHash.Of(Shapes.Get<Person>());
```

**Sync.** Stores the shapes in a dataset, for tools and validators. Only shapes that changed are written, whichever language stored them last.

```csharp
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
    catch (IOException error)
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
var wrong = Linked<Person>.Where(p => p.Friends.Any(f => f.Name == p.Name));

// Your name is a value of the program.
var myName = "Moa";
var right = Linked<Person>.Where(p => p.Friends.Any(f => f.Name == myName));
```

The TypeScript library writes the same, so a select is not refused. The condition of an update or a delete is, and so is the outer node itself: `p.Friends.Contains(p)`, `f => f == p.Spouse`. The fields of a sub-select follow the same rule: select `p.Name` beside it.

**An empty list of ids.** `ForAll(ids)` with no ids reads *every* node, as in TypeScript. If the list can be empty, check it first:

```csharp
var ids = new List<NodeId>();
if (ids.Count > 0)
{
    var found = Linked<Person>.SelectAll().ForAll(ids);
}
```

**A property of a context.** Avoid `p.Name == Node.Context<Person>("user").Name`. The server looks `name` up on the shape you query, not on the shape of the context. When the two differ, it may refuse the query or read another property. Compare nodes instead where you can, `p.Spouse == Node.Context<Person>("user")`, or read the value first.

**`Take` twice.** A page only gets smaller, as in LINQ: `Take(3).Take(9)` is 3, and `One()` gives one node whatever `Take` follows. In TypeScript the last one wins.

**`Take` before `Count`.** `Linked<Person>.All.Take(5).Count()` counts all of them: a count has no page. The same holds for `Exists`. And `Where` after `Take` filters first, whatever the order in C#.

**The order of an enum.** It is stored as text, so `p.Status > Status.Draft`, sorting by it and calculating with it are refused. `p.Get<string>("status")` reads the text, if its order will do.

**Ignoring case.** A query compares exactly. A `HashSet` with a comparer of its own is refused; compare `p.Name.ToLower()` with a list in lower case.

**Dates without a zone.** A `DateTime` whose `Kind` is `Unspecified`, such as `new DateTime(2024, 1, 1)`, is read as UTC, not as local time. Use `DateTimeOffset`, or give the kind.

**Fractions of a millisecond.** The JSON has milliseconds. The rest of a `DateTime` is cut off without an error, so do not look up a time by equality.

**Text your program makes first.** C# joins `1.5 + "x"` before the query sees it, in the culture of the thread: `1,5x` in many. In `p.Name + 1.5` the library writes the number, and it is always `1.5`.

## Good to know

- `!` in `p.Spouse!.Name` is for the compiler: in a query, reading through a missing node gives nothing, and never throws.
- A boolean property as a condition is a comparison: `p.Active == true`. Alone it is refused in most places, as the wire has no form for it there.
- The size of a set comes first in a comparison or calculation, `p.Friends.Count > 2`, and two sizes cannot be combined.
- Two calls of `Where` must both hold. `OrderBy` starts a new sort; `ThenBy` adds to it.
- Integer division would cut off the fraction in C# but not in a store, so `p.Count / 2` is refused: write `p.Count / 2m`.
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

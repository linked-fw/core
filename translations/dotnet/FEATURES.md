# Features

Every feature of the wire contract, how it reads in C#, and the tests that hold it to the contract. `FeaturesTests` checks this table against `features.json`: a feature that is missing here, or a status that the tests do not support, fails the suite.

Statuses: `done` (every case passes), `todo`. A number after `+` counts refusals of core that cannot be shown here, because the C# does not compile; [`NotExpressible.cs`](tests/Linked.Core.Tests/Contract/NotExpressible.cs) gives the reason for each. In the examples, `ex:…` stands for a full IRI. A query of the contract that core refuses must fail here with the message for that mistake ([`Refusals.cs`](tests/Linked.Core.Tests/Contract/Refusals.cs)).

| Feature | Status | In C# | Cases | Tests |
| --- | --- | --- | --- | --- |
| shape.iri | done | `[assembly: LinkedPackage("my-app")] [Shape("ex:Person", Name = "Person")]` | 3 | `ShapeCases` |
| shape.options | done | `[Shape("ex:Section", Dependent = true, Closed = true, Description = "…")]` | 0 | `MetadataTests` |
| shape.cardinality | done | `string Title` · `[Property("ex:tag", Required = true)] string[] Tags` · `string? Name` · `IReadOnlyList<string> Tags` | 0 | `MetadataTests` |
| shape.literal | done | `int? Count` · `DateOnly? Day` · `[Property("ex:code", Datatype = Xsd.token)]` | 0 | `MetadataTests` |
| shape.relation | done | `Person? BestFriend` · `IReadOnlyList<Person> Friends` · `[Property("ex:topic", Class = "ex:Topic")] Shape? Topic` | 0 | `MetadataTests` |
| shape.node-kind | done | `[Property("ex:source", NodeKind = NodeKind.IriOrLiteral)]` | 0 | `MetadataTests` |
| shape.owned | done | `[Property("ex:section", Contains = true, SortBy = "ex:position")]` | 0 | `MetadataTests` |
| shape.constraints | done | `[Property("ex:rating", MinInclusive = 0, MaxInclusive = 5)]` | 0 | `MetadataTests` |
| shape.display | done | `[Property("ex:code", Name = "Code", Order = 1, DisplayRank = 1)]` | 0 | `MetadataTests` |
| shape.lists | done | `[Property("ex:keyword", List = true)] IReadOnlyList<string>? Keywords` | 4 | `ShapeCases` |
| shape.paths | done | `[Property("^ex:parent/ex:name+")]` | 3 | `ShapeCases` |
| shape.inheritance | done | `class Employee : Person { [Property("ex:friend")] public new Employee? BestFriend … }` | 15 | `ShapeCases` |
| shape.labels | done | `[Property("ex:price", Label = "price")]` | 2 | `ShapeCases` |
| shape.owned-refusals | done | `[Property("ex:part", Contains = true)] IReadOnlyList<Part> Parts` | 1 | `ShapeCases` |
| select.fields | done | `Select(p => p.Name)` · `Select(p => new object?[] { p.Name, p.Friends.Each().Name })` | 22 | `SelectCases` |
| select.object | done | `Select(p => new { p.Name, Friend = p.BestFriend!.Name })` | 7 | `SelectCases` |
| select.subselect | done | `p.Friends.Select(f => new { f.Name, f.Hobby })` | 25 | `SelectCases` |
| select.class-relation | done | `a.Topics.OfType<Topic>().Select(t => t.Name)` | 12 | `SelectCases` |
| select.all | done | `SelectAll()` · `p.Friends.SelectAll()` | 9 | `SelectCases` |
| select.inline-filter | done | `p.Friends.Where(f => f.Hobby == "Chess").Each().Name` | 26 + 1 | `SelectCases` |
| select.match | done | `Article.Match(a => a.Author == p).Select(a => a.Title)` · `Article.Match().Count` | 11 | `SelectCases` |
| select.shared-nodes | done | `p.BestFriend!.Hobby.SharedAs("hobby")` · `p.Hobby.SharedWith("hobby")` | 21 | `SelectCases` |
| select.size | done | `p.Friends.Count` | 7 | `SelectCases` |
| select.nested-paging | done | `p.Friends.OrderBy(f => f.Name).Skip(10).Take(5).Select(f => f.Name)` | 14 | `SelectCases` |
| select.cast | done | `p.Pets.OfType<Dog>().Select(d => d.GuardDogLevel)` · `((Dog)p.FirstPet!).GuardDogLevel` | 18 | `SelectCases` |
| select.type | done | `p.Types()` | 13 | `SelectCases` |
| select.preload | done | `p.BestFriend.PreloadFor(card)` · `Preload(p => p.BestFriend, card)` | 8 | `SelectCases` |
| select.target | done | `For("ex:moa")` · `ForAll("ex:moa", "ex:jinx")` · `One()` | 37 | `SelectCases` |
| select.paging | done | `Skip(20).Take(10)` | 7 + 1 | `SelectCases` |
| select.sort | done | `OrderBy(p => p.Name).ThenByDescending(p => p.BirthDate)` | 20 | `SelectCases` |
| select.minus | done | `Minus<Employee>()` · `Minus(p => p.Hobby == "Chess")` · `MinusHaving(p => p.Hobby)` | 14 | `SelectCases` |
| select.graphs | done | `From("urn:graph:a")` · `From(Graphs.Union)` | 9 | `SelectCases` |
| select.builder | done | `Person.Select(["name", "friends.name"])` · `Shapes.Open(iri).Select(["name"])` | 14 | `SelectCases` |
| select.combinations | done | the methods above, in any order | 17 | `SelectCases` |
| select.list-refusals | done | a.Keywords is selected whole · anything else is refused | 6 | `SelectCases` |
| transactions | done | `InTransaction("t-1")` | 12 | `SelectCases` |
| where.equals | done | `p.Name == "Moa"` · `p.BestFriend == Node.Ref("ex:jinx")` | 22 | `WhereCases` |
| where.implicit-some | done | `p.Friends.Each().Name == "Moa"` · `p.NickNames.Contains("Mo")` | 7 | `WhereCases` |
| where.compare | done | `p.BirthDate >= date` · `p.Name.CompareTo("M") > 0` · `Expr.HasOther(p.Name, "Moa")` | 21 | `WhereCases` |
| where.one-of | done | `names.Contains(p.Name)` · `Expr.NotOneOf(p.Name, "Moa", "Jinx")` | 15 | `WhereCases` |
| where.logic | done | `a && b` · `a \|\| b` · `!a` | 43 + 1 | `WhereCases` |
| where.quantifiers | done | `p.Friends.Any(f => …)` · `p.Friends.All(f => …)` · `!p.Friends.Any(f => …)` | 39 + 1 | `WhereCases` |
| where.quantifier-bare | done | `p.Friends.Any()` · `p.Friends.Where(f => f.Hobby == "Chess").Any()` | 11 | `WhereCases` |
| where.outer | done | `p.Friends.Any(f => f.Hobby == p.Hobby)` | 22 + 1 | `WhereCases` |
| where.node-path | done | `p.BestFriend == p` · `p.BestFriend == p.FirstPet` | 3 | `WhereCases` |
| where.match | done | `Article.Match().Any(a => a.Author == p)` | 12 | `WhereCases` |
| where.quantifier-nesting | done | `p.Friends.Any(f => f.Pets.All(d => …))` | 13 | `WhereCases` |
| where.quantifier-logic | done | `p.Friends.Any(f => …) && p.Name == "Moa"` | 20 | `WhereCases` |
| where.cast | done | `p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2)` | 14 | `WhereCases` |
| where.existence | done | `p.Hobby != null` · `p.Hobby == null` | 7 | `WhereCases` |
| where.terms | done | `Expr.IsIri(p)` · `Expr.IsLiteral(p.Name)` | 7 | `WhereCases` |
| where.size | done | `p.Friends.Count > 2` | 27 | `WhereCases` |
| where.special-labels | done | `Select(["name"])` · `p.Get<string>("name")` | 3 | `WhereCases` |
| context | done | `p.BestFriend == QueryContext.Get("user")` · `QueryContext.Set("user", id)` · `QueryContext.HasValue("user")` | 47 | `SelectCases` |
| expr.arithmetic | done | `m.Score * 2 + 1` · `Math.Round(m.Rating.Value)` · `Math.Pow(x, 2)` | 18 | `ExpressionCases` |
| expr.compare | done | `new { IsLong = p.Name.Length > 10 }` | 11 | `ExpressionCases` |
| expr.string | done | `p.Name.ToUpper()` · `p.Name + "!"` · `p.Name.StartsWith("M")` · `Regex.IsMatch(p.Name, "^m", RegexOptions.IgnoreCase)` | 21 | `ExpressionCases` |
| expr.date | done | `p.BirthDate.Value.Year` · `Expr.Timezone(p.BirthDate)` | 10 | `ExpressionCases` |
| expr.null | done | `p.Hobby ?? "none"` · `p.Hobby == null` | 6 | `ExpressionCases` |
| expr.type | done | `p.Count.ToString()` · `Expr.Lang(p.Name)` · `Expr.Datatype(p.Name)` | 10 | `ExpressionCases` |
| expr.hash | done | `Expr.Sha256(p.Name)` | 3 | `ExpressionCases` |
| expr.functions | done | `cond ? a : b` · `$"{p.Name} ({p.Hobby})"` · `Expr.FirstDefined(a, b)` · `Expr.Now()` | 18 | `ExpressionCases` |
| expr.aggregates | done | `Expr.Count()` · `Expr.Max(p.BirthDate)` · `Expr.CountDistinct(p.Name)` | 10 | `ExpressionCases` |
| expr.fields | done | `Select(p => new { Length = p.Name!.Length })` | 11 | `ExpressionCases` |
| expr.where | done | `Where(p => p.Name!.ToLower() == "moa")` | 10 | `ExpressionCases` |
| values.numbers | done | any C# number that a double holds exactly | 12 | `ExpressionCases` |
| values.strings | done | any string | 10 | `ExpressionCases` |
| values.dates | done | `DateTime, DateTimeOffset, DateOnly, TimeOnly` | 8 | `ExpressionCases` |
| values.typed-literals | done | `b.Code == new TypedLiteral("A-1", "ex:code")` · `[Datatype("ex:span")] record Span(string Value) : TypedLiteral(Value)` | 12 | `ExpressionCases` |
| values.booleans | done | `true, false` | 2 | `ExpressionCases` |
| create | done | `Person.Create(() => new Person { Name = "Moa" }).WithId("ex:moa")` | 21 + 3 | `MutationCases` |
| create.nested | done | `new Person { Pets = new Pet[] { new Dog { GuardDogLevel = 3 } } }` | 15 | `MutationCases` |
| mutation.lists | done | `Keywords = new[] { "a", "b" }` · `Node.List(["a", "b"])` | 14 | `MutationCases` |
| update | done | `Person.Update(p => new Person { Hobby = null }).For("ex:moa")` | 24 + 2 | `MutationCases` |
| update.set-change | done | `Friends = p.Friends.Add(jinx).Remove(quinn)` | 10 | `MutationCases` |
| update.expression | done | `WordCount = a.WordCount + 1` | 11 | `MutationCases` |
| update.bulk | done | `Update(…).Where(p => p.Hobby == "Chess")` · `Update(…).ForAll()` | 12 + 3 | `MutationCases` |
| upsert | done | `Person.Upsert(_ => new Person { Name = "Moa" }).For("ex:moa")` | 6 + 2 | `MutationCases` |
| delete | done | `Person.Delete("ex:moa")` · `DeleteWhere(p => …)` · `DeleteAll()` | 16 + 5 | `MutationCases` |
| delete.shapeless | done | `Shape.Delete("ex:moa")` | 4 + 3 | `MutationCases` |
| validation | done | `ToJson() throws ShapeValidationException, with every problem` | 37 | `MutationCases` |
| validation.patterns | done | `[Property("ex:code", Pattern = @"^\w+$", PatternFlags = "iu")]` | 25 | `MutationCases`, `PatternTests` |
| count | done | `Person.Count()` · `Person.Select().Where(p => …).Count()` | 18 | `SelectCases` |
| ask | done | `Person.Exists("ex:moa")` · `Where(p => …).Exists()` · `Shape.Exists("ex:moa")` | 16 | `SelectCases` |
| group-by | done | `Person.Select().GroupBy(p => p.Hobby).Where(g => g.Count() > 1).Select(g => new { Hobby = g.Key, N = g.Count() })` | 45 | `GroupCases` |
| group-by.refusals | done | a row holds keys and aggregates only | 16 + 1 | `GroupCases` |
| triples | done | `Triples.ForNode("ex:moa").WithPredicate("ex:knows")` · `Graph.ReadContent<DraftGraph>(iri)` | 16 + 1 | `GraphCases` |
| triples.terms | done | `Triples.ToNodes(a, b).From(graph)` | 14 + 3 | `GraphCases` |
| graph-queries | done | `Graph.Create(() => new OntologyGraph { … }).WithContent(GraphContent.Turtle(…))` · `Graph.Drop<DraftGraph>(iri)` | 30 | `GraphCases` |
| fieldset | done | `FieldSet.For<Person>("name", "friends.name")` · `FieldSet.For<Person>(p => new { p.Name })` | 16 | `FieldSetCases` |
| fieldset.all | done | `FieldSet.All<Person>(depth: 2)` | 6 | `FieldSetCases` |
| fieldset.compose | done | `fields.Add("hobby").Remove("name").Pick("friends")` · `FieldSet.Merge(a, b)` | 20 | `FieldSetCases` |
| extensions.calls | done | `[QueryExtension("span")] static class SpanQueries` · `b.During.Overlaps(other)` · `b.Breaks.Hull()` | 22 | `ExtensionCases` |
| extensions.register | done | `QueryExtensions.Register(typeof(SpanQueries))` | 7 | `ExtensionCases` |
| fixtures.queries | done | core's own suites, as C# | 136 | `FixtureCases` |
| fixtures.counts | done | core's own suites, as C# | 9 | `FixtureCases` |
| fixtures.asks | done | core's own suites, as C# | 4 | `FixtureCases` |
| registry.lookup | done | `Shapes.All` · `Shapes.Registry.Find(iri)` · `Shapes.Get<Person>()` | 6 | `ShapesLayerCases` |
| registry.inheritance | done | `person.SuperShapes` · `Shapes.Registry.SubShapesOf(pet)` · `dog.IsSubShapeOf(pet)` | 9 | `ShapesLayerCases` |
| registry.target-class | done | `person.TargetClass` · `Shapes.Registry.ForClass("ex:Person")` | 8 | `ShapesLayerCases` |
| registry.properties | done | `person.Properties` · `person.AllProperties` · `person.Find("name")` | 8 | `ShapesLayerCases` |
| registry.packages | done | `Shapes.Registry.Packages` · `Shapes.Registry.InPackage("my-app")` | 6 | `ShapesLayerCases` |
| turtle.shapes | done | `ShapeTurtle.Write([Shapes.Get<Person>()])` | 25 | `ShapesLayerCases` |
| turtle.options | done | `ShapeTurtle.Write(shapes, new() { Prefixes = prefixes, OwnNamespace = "ex:" })` | 18 | `ShapesLayerCases` |
| turtle.single-owner | done | `ShapeTurtle.WriteSingleOwners(shapes)` | 6 | `ShapesLayerCases` |
| turtle.packages | done | `ShapeTurtle.WritePackage("my-app")` | 5 | `ShapesLayerCases` |
| shape-hash.values | done | `ShapeHash.Of(new NodeData("ex:Person") { … })` | 11 | `ShapesLayerCases` |
| shape-hash.shapes | done | `ShapeHash.Of(Shapes.Get<Person>())` | 34 | `ShapesLayerCases` |
| shape-sync.data | done | `person.ToNodeData()` | 11 | `ShapesLayerCases` |
| shape-sync.one | done | `dataset.SyncShapeAsync<Person>()` · `dataset.SyncShapeAsync(iri)` | 8 | `ShapesLayerCases` |
| shape-sync.all | done | `dataset.SyncShapesAsync()` · `dataset.PlanShapeSyncAsync()` | 7 | `ShapesLayerCases` |
| shape-sync.orphans | done | `dataset.SyncShapesAsync(new() { Orphans = OrphanScope.OwnedNamespaces })` | 6 | `ShapesLayerCases` |
| shape-sync.failures | done | a refusal is a `ShapeException`; what the dataset throws passes through | 13 + 1 | `ShapesLayerCases` |

## Beside the JSON

These parts are held to the other layers of the contract. `LINKED_CONTRACT_NEXT` names a folder with cases of a coming version, to run them before it is pinned.

- **Ontologies** (`OntologyTests`): `[Ontology("schema")] static class Schema` · `Schema.name` · `Schema.Ns("jobTitle")` · `Ontology.Register(assembly)` · `Prefix.Load(Ontology.SuggestedPrefixes())`
- **Results** (`ResultTests`): `await query` · `ExecAsync(cancellationToken)`, typed by the lambda of the select
- **Routing** (`RoutingTests`): `LinkedStorage.SetDefaultDataset(store)` · `SetDatasetForShapes(store, typeof(Invoice))` · `TransactionAsync(async tx => …)` · `Begin()` · `tx.State`
- **Remote store** (`StoreTests`, `RemoteDatasetTests`, `RemoteWriteTests`): `new RemoteDataset(url, token)`
- **Configuration** (`ConfigTests`): `DatasetsConfig.Load("linked.datasets.json").LoadStores()` · `GraphTargets.FromVariables()`
- **Catalogs** (`CatalogTests`, `ShapeCatalogTests`): `ShapeCatalog.FromJson(json).Open(iri)` · `ShapeCatalog.With(catalog, …)`
- **Shapes as graphs** (`ShapeGraphTests`, `ShapeGraphSyncTests`): `LinkedStorage.SyncShapeGraphsAsync()` · `dataset.SyncShapeGraphsAsync(new() { Packages = ["people"] })`
- **Ontologies as graphs, and reading Turtle** (`OntologyGraphTests`, `OntologyGraphSyncTests`): `[Ontology("billing", Data = ["data/billing.ttl"])]` · `LinkedStorage.SyncOntologiesAsync()` · `dataset.SyncOntologiesAsync(new() { Packages = ["people"] })`

Not there: reading a query back from JSON, and putting ontologies in the default graph, for which no query exists.

# Features

Every feature of the wire contract, how it reads in C#, and the tests that hold it to the contract. `FeaturesTests` checks this table against `features.json`: a feature that is missing here, or a status that the tests do not support, fails the suite.

Statuses: `done` (every case passes), `todo`. A number after `+` counts refusals of core that cannot be shown here, because the C# does not compile or, for two of `where.quantifier-logic`, because the query is accepted; [`NotExpressible.cs`](tests/Linked.Core.Tests/Contract/NotExpressible.cs) gives the reason for each. In the examples, `ex:…` stands for a full IRI.

| Feature | Status | In C# | Cases | Tests |
| --- | --- | --- | --- | --- |
| shape.iri | done | `[assembly: LinkedPackage("my-app")] [Shape("ex:Person", Name = "Person")]` | 3 | `ShapeCases` |
| shape.options | done | `[Shape("ex:Section", Dependent = true, Closed = true, Description = "…")]` | 0 | `MetadataTests` |
| shape.cardinality | done | `string Title` · `string? Name` · `IReadOnlyList<string> Tags` | 0 | `MetadataTests` |
| shape.literal | done | `int? Count` · `DateOnly? Day` · `[Property("ex:code", Datatype = Xsd.Token)]` | 0 | `MetadataTests` |
| shape.relation | done | `Person? BestFriend` · `IReadOnlyList<Person> Friends` · `[Property("ex:topic", Class = "ex:Topic")] Shape? Topic` | 0 | `MetadataTests` |
| shape.node-kind | done | `[Property("ex:source", NodeKind = NodeKind.IriOrLiteral)]` | 0 | `MetadataTests` |
| shape.owned | done | `[Property("ex:section", Contains = true, SortBy = "ex:position")]` | 0 | `MetadataTests` |
| shape.constraints | done | `[Property("ex:rating", MinInclusive = 0, MaxInclusive = 5)]` | 0 | `MetadataTests` |
| shape.display | done | `[Property("ex:code", Name = "Code", Order = 1, DisplayRank = 1)]` | 0 | `MetadataTests` |
| shape.lists | done | `[Property("ex:keyword", List = true)] IReadOnlyList<string>? Keywords` | 4 | `ShapeCases` |
| shape.paths | done | `[Property("^ex:parent/ex:name+")]` | 3 | `ShapeCases` |
| shape.inheritance | done | `class Employee : Person { [Property("ex:friend")] public new Employee? BestFriend … }` | 10 | `ShapeCases` |
| shape.labels | done | `[Property("ex:price", Label = "price")]` | 2 | `ShapeCases` |
| shape.owned-refusals | done | `[Property("ex:part", Contains = true)] IReadOnlyList<Part> Parts` | 1 | `ShapeCases` |
| select.fields | done | `Select(p => p.Name)` · `Select(p => new object?[] { p.Name, p.Friends.Each().Name })` | 22 | `SelectCases` |
| select.object | done | `Select(p => new { p.Name, Friend = p.BestFriend!.Name })` | 7 | `SelectCases` |
| select.subselect | done | `p.Friends.Select(f => new { f.Name, f.Hobby })` | 14 | `SelectCases` |
| select.class-relation | done | `a.Topics.OfType<Topic>().Select(t => t.Name)` | 12 | `SelectCases` |
| select.all | done | `SelectAll()` · `p.Friends.SelectAll()` | 9 | `SelectCases` |
| select.inline-filter | done | `p.Friends.Where(f => f.Hobby == "Chess").Each().Name` | 16 + 1 | `SelectCases` |
| select.size | done | `p.Friends.Count` | 7 | `SelectCases` |
| select.nested-paging | done | `p.Friends.OrderBy(f => f.Name).Skip(10).Take(5).Select(f => f.Name)` | 10 | `SelectCases` |
| select.cast | done | `p.Pets.OfType<Dog>().Select(d => d.GuardDogLevel)` · `((Dog)p.FirstPet!).GuardDogLevel` | 13 | `SelectCases` |
| select.type | done | `p.Types()` | 13 | `SelectCases` |
| select.preload | done | `p.BestFriend.PreloadFor(card)` · `Preload(p => p.BestFriend, card)` | 6 | `SelectCases` |
| select.target | done | `For("ex:moa")` · `ForAll("ex:moa", "ex:jinx")` · `One()` | 17 | `SelectCases` |
| select.paging | done | `Skip(20).Take(10)` | 5 | `SelectCases` |
| select.sort | done | `OrderBy(p => p.Name).ThenByDescending(p => p.BirthDate)` | 19 | `SelectCases` |
| select.minus | done | `Minus<Employee>()` · `Minus(p => p.Hobby == "Chess")` · `MinusHaving(p => p.Hobby)` | 12 | `SelectCases` |
| select.graphs | done | `From("urn:graph:a")` · `From(Graphs.Union)` | 9 | `SelectCases` |
| select.builder | done | `Linked<Person>.Select("name", "friends.name")` · `Shapes.Open(iri).Select("name")` | 11 | `SelectCases` |
| select.combinations | done | the methods above, in any order | 17 | `SelectCases` |
| select.list-refusals | done | a.Keywords is selected whole · anything else is refused | 6 | `SelectCases` |
| transactions | done | `InTransaction("t-1")` | 8 | `SelectCases` |
| where.equals | done | `p.Name == "Moa"` · `p.BestFriend == Node.Ref("ex:jinx")` | 17 + 1 | `WhereCases` |
| where.implicit-some | done | `p.Friends.Each().Name == "Moa"` · `p.NickNames.Contains("Mo")` | 6 | `WhereCases` |
| where.compare | done | `p.BirthDate >= date` · `p.Name.CompareTo("M") > 0` | 17 | `WhereCases` |
| where.one-of | done | `names.Contains(p.Name)` · `Expr.NotOneOf(p.Name, "Moa", "Jinx")` | 13 | `WhereCases` |
| where.logic | done | `a && b` · `a \|\| b` · `!a` | 21 | `WhereCases` |
| where.quantifiers | done | `p.Friends.Any(f => …)` · `p.Friends.All(f => …)` · `!p.Friends.Any(f => …)` | 21 + 1 | `WhereCases` |
| where.quantifier-nesting | done | `p.Friends.Any(f => f.Pets.All(d => …))` | 13 | `WhereCases` |
| where.quantifier-logic | done | `p.Friends.Any(f => …) && p.Name == "Moa"` | 16 + 2 | `WhereCases` |
| where.cast | done | `p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2)` | 12 | `WhereCases` |
| where.existence | done | `p.Hobby != null` · `p.Hobby == null` | 7 | `WhereCases` |
| where.terms | done | `Expr.IsIri(p)` · `Expr.IsLiteral(p.Name)` | 7 | `WhereCases` |
| where.size | done | `p.Friends.Count > 2` | 16 | `WhereCases` |
| where.special-labels | done | `Select("name")` · `p.Get<string>("name")` | 3 | `WhereCases` |
| context | done | `p.BestFriend == Node.Context("user")` · `LinkedContext.Set("user", id)` | 22 | `SelectCases` |
| expr.arithmetic | done | `m.Score * 2 + 1` · `Math.Round(m.Rating.Value)` · `Math.Pow(x, 2)` | 18 | `ExpressionCases` |
| expr.compare | done | `new { IsLong = p.Name.Length > 10 }` | 11 | `ExpressionCases` |
| expr.string | done | `p.Name.ToUpper()` · `p.Name + "!"` · `p.Name.StartsWith("M")` · `Regex.IsMatch(p.Name, "^m", RegexOptions.IgnoreCase)` | 21 | `ExpressionCases` |
| expr.date | done | `p.BirthDate.Value.Year` · `Expr.Timezone(p.BirthDate)` | 10 | `ExpressionCases` |
| expr.null | done | `p.Hobby ?? "none"` · `p.Hobby == null` | 6 | `ExpressionCases` |
| expr.type | done | `p.Count.ToString()` · `Expr.Lang(p.Name)` · `Expr.Datatype(p.Name)` | 10 | `ExpressionCases` |
| expr.hash | done | `Expr.Sha256(p.Name)` | 3 | `ExpressionCases` |
| expr.functions | done | `cond ? a : b` · `$"{p.Name} ({p.Hobby})"` · `Expr.FirstDefined(a, b)` · `Expr.Now()` | 11 | `ExpressionCases` |
| expr.aggregates | done | `Expr.Count()` · `Expr.Max(p.BirthDate)` · `Expr.CountDistinct(p.Name)` | 10 | `ExpressionCases` |
| expr.fields | done | `Select(p => new { Length = p.Name!.Length })` | 9 | `ExpressionCases` |
| expr.where | done | `Where(p => p.Name!.ToLower() == "moa")` | 10 | `ExpressionCases` |
| values.numbers | done | any C# number that a double holds exactly | 12 | `ExpressionCases` |
| values.strings | done | any string | 10 | `ExpressionCases` |
| values.dates | done | `DateTime, DateTimeOffset, DateOnly, TimeOnly` | 7 | `ExpressionCases` |
| values.booleans | done | `true, false` | 2 | `ExpressionCases` |
| create | done | `Linked<Person>.Create(() => new Person { Name = "Moa" }).WithId("ex:moa")` | 19 + 3 | `MutationCases` |
| create.nested | done | `new Person { Pets = new Pet[] { new Dog { GuardDogLevel = 3 } } }` | 15 | `MutationCases` |
| mutation.lists | done | `Keywords = new[] { "a", "b" }` · `Node.List(["a", "b"])` | 14 | `MutationCases` |
| update | done | `Linked<Person>.Update(p => new Person { Hobby = null }).For("ex:moa")` | 23 + 2 | `MutationCases` |
| update.set-change | done | `Friends = p.Friends.Add(jinx).Remove(quinn)` | 10 | `MutationCases` |
| update.expression | done | `WordCount = a.WordCount + 1` | 10 | `MutationCases` |
| update.bulk | done | `Update(…).Where(p => p.Hobby == "Chess")` · `Update(…).ForAll()` | 7 | `MutationCases` |
| upsert | done | `Linked<Person>.Upsert(_ => new Person { Name = "Moa" }).For("ex:moa")` | 6 + 2 | `MutationCases` |
| delete | done | `Linked<Person>.Delete("ex:moa")` · `DeleteWhere(p => …)` · `DeleteAll()` | 13 + 1 | `MutationCases` |
| delete.shapeless | done | `Node.Delete("ex:moa")` | 4 + 3 | `MutationCases` |
| validation | done | `ToJson() throws ShapeValidationException, with every problem` | 34 | `MutationCases` |
| count | done | `Linked<Person>.Count()` · `Linked<Person>.Where(p => …).Count()` | 15 | `SelectCases` |
| ask | done | `Linked<Person>.Exists("ex:moa")` · `Where(p => …).Exists()` · `Node.Exists("ex:moa")` | 12 | `SelectCases` |
| group-by | done | `All.GroupBy(p => p.Hobby).Where(g => g.Count() > 1).Select(g => new { Hobby = g.Key, N = g.Count() })` | 29 | `GroupCases` |
| group-by.refusals | done | a row holds keys and aggregates only | 16 + 1 | `GroupCases` |
| triples | done | `Triples.ForNode("ex:moa").WithPredicate("ex:knows")` · `Graph.Read<DraftGraph>(iri)` | 16 + 1 | `GraphCases` |
| triples.terms | done | `Triples.ToNodes(a, b).From(graph)` | 8 + 3 | `GraphCases` |
| graph-queries | done | `Graph.Create(() => new OntologyGraph { … }).WithContent(GraphContent.Turtle(…))` · `Graph.Drop<DraftGraph>(iri)` | 23 | `GraphCases` |
| fieldset | done | `FieldSet.For<Person>("name", "friends.name")` · `FieldSet.For<Person>(p => new { p.Name })` | 16 | `FieldSetCases` |
| fieldset.all | done | `FieldSet.All<Person>(depth: 2)` | 6 | `FieldSetCases` |
| fieldset.compose | done | `fields.Add("hobby").Remove("name").Pick("friends")` · `FieldSet.Merge(a, b)` | 12 | `FieldSetCases` |
| fixtures.queries | done | core's own suites, as C# | 136 | `FixtureCases` |
| fixtures.counts | done | core's own suites, as C# | 9 | `FixtureCases` |
| fixtures.asks | done | core's own suites, as C# | 4 | `FixtureCases` |

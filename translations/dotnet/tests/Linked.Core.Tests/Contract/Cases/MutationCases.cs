using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class MutationCases
{
    public static readonly Feature CreateCases = new("create")
    {
        ["literals"] = () => Person.Create(() => new Person { Name = "Test Create", Hobby = "Chess" }),
        ["order"] = () => Person.Create(() => new Person { Hobby = "Chess", Name = "Test Create" }),
        ["every-kind"] = () => Person.Create(() => new Person { Name = "Moa", BirthDate = new DateTime(1990, 5, 17, 0, 0, 0, DateTimeKind.Utc), IsRealPerson = true, NickNames = new[] { "Mo", "M" } }),
        ["reference"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = Entity<Person>("p2") }),
        ["prefixed-ids"] = () => Person.Create(() => new Person
        {
            Id = "ex:moa",
            Name = "Moa",
            BestFriend = Node.Ref<Person>("ex:jinx"),
            Friends = new[] { new Person { Id = "ex:quinn", Name = "Quinn" } },
        }),
        ["with-prefixed-id"] = () => Person.Create(() => new Person { Name = "Moa" }).WithId("ex:moa"),
        ["references"] = () => Person.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), Entity<Person>("p3") } }),
        ["single-in-list"] = () => Person.Create(new NodeData { { "nickNames", "Mo" } }),
        ["empty-list"] = () => Person.Create(() => new Person { Name = "Moa", Friends = Array.Empty<Person>() }),
        ["nothing"] = () => Person.Create(() => new Person { }),
        ["id"] = () => Person.Create(() => new Person { Name = "Moa", Id = "https://data.example.org/moa" }),
        ["id-reserved-key"] = () => Person.Create(() => new Person { Name = "Moa", Id = "https://data.example.org/moa" }),
        ["with-id"] = () => Person.Create(() => new Person { Name = "Moa" }).WithId("https://data.example.org/moa"),
        ["undefined"] = () => Person.Create(() => new Person { Name = "Moa", Hobby = Expr.Unset<string>() }),
        ["null"] = () => Person.Create(() => new Person { Name = "Moa", Hobby = null }),
        ["expression"] = () => Person.Create(() => new Person { Name = "Moa", BirthDate = Expr.Now() }),
        ["inherited"] = () => Employee.Create(() => new Employee { Name = "Moa", Department = "Sales" }),
        ["constrained"] = () => Article.Create(() => new Article
        {
            Code = "NL-12",
            Title = "Birds of the delta",
            Status = ArticleStatus.Draft,
            Rating = 4.5m,
            WordCount = 1200,
            Tags = new[] { "birds", "delta" },
            Published = false,
            PublishedOn = new DateOnly(2024, 3, 1),
            Topics = new[] { Node.Ref(Field("Topic1")) },
            License = Node.Ref(Field("CC0")),
            Sources = new object[] { "field notes", Entity("s1") },
        }),
        ["builder-iri"] = () => Shapes.Open("https://linked.cm/shape/core/Person").Create(new NodeData { { "name", "Moa" } }),
        ["last-set-wins"] = () => Person.Create(() => new Person { Hobby = "Go" }),
        ["unknown-property"] = () => Person.Create(new NodeData { { "nope", 1 } }),
    };

    public static readonly Feature CreateNestedCases = new("create.nested")
    {
        ["object"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } }),
        ["list"] = () => Person.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), new Person { Name = "New Friend" } } }),
        ["deep"] = () => Person.Create(() => new Person { Name = "A", BestFriend = new Person { Name = "B", BestFriend = new Person { Name = "C", Friends = new Person[] { new Person { Name = "D" } } } } }),
        ["id"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = new Person { Id = "https://data.example.org/jinx", Name = "Jinx" } }),
        ["id-reserved-key"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = new Person { Id = "https://data.example.org/jinx", Name = "Jinx" } }),
        ["id-only"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = Node.Ref<Person>("https://data.example.org/jinx") }),
        ["subclass"] = () => Person.Create(() => new Person { Name = "Moa", Pets = new Pet[] { new Dog { GuardDogLevel = 3 } } }),
        ["subclass-with-id"] = () => Person.Create(() => new Person
        {
            Name = "Moa",
            FirstPet = new Dog { GuardDogLevel = 3, Id = "https://data.example.org/rex" },
        }),
        ["same-shape"] = () => Person.Create(() => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } }),
        ["shape-for-unshaped"] = () => Article.Update(a => new Article { MainTopic = new Topic { Name = "Birds" } }).For(Entity("a1")),
        ["owned"] = () => Article.Update(p => new Article { Sections = new Section[] { new Section { Heading = "One", Position = 1, Subsections = new Section[] { new Section { Heading = "One.a", Position = 1 } } } } })
            .For(Entity("a1")),
        ["unshaped"] = () => Article.Update(new NodeData { { "mainTopic", new NodeData { { "name", "Birds" } } } })
            .For(Entity("a1")),
        ["foreign-shape"] = () => Person.Create(new NodeData { { "name", "Moa" }, { "firstPet", new NodeData(typeof(Metric)) { { "count", 1 } } } }),
        ["unknown-nested"] = () => Person.Create(new NodeData { { "bestFriend", new NodeData { { "nope", 1 } } } }),
        ["nested-list"] = () => Person.Create(new NodeData { { "friends", new[] { new[] { Entity("p2") } } } }),
    };

    public static readonly Feature MutationListsCases = new("mutation.lists")
    {
        ["literals"] = () => Article.Update(p => new Article { Keywords = new[] { "b", "a", "b" } }).For(Entity("a1")),
        ["nodes"] = () => Article.Update(p => new Article { Contributors = new Shape[] { Entity("p2"), Entity("p1") } })
            .For(Entity("a1")),
        ["mixed"] = () => Article.Update(p => new Article { References = new object[] { "Atlas", Entity("p1") } })
            .For(Entity("a1")),
        ["numbers"] = () => Article.Update(p => new Article { References = new object[] { 1, 2.5, true } }).For(Entity("a1")),
        ["empty"] = () => Article.Update(p => new Article { Keywords = Array.Empty<string>() }).For(Entity("a1")),
        ["unset"] = () => Article.Update(p => new Article { Keywords = Expr.Unset<IReadOnlyList<string>>() }).For(Entity("a1")),
        ["chain"] = () => Article.Update(new NodeData { { "extra", Node.List(["a", Entity("p1")]) } }).For(Entity("a1")),
        ["chain-base"] = () => Article.Update(new NodeData { { "extra", Node.List(["a", "b"], "https://data.example.org/list") } })
            .For(Entity("a1")),
        ["chain-empty"] = () => Article.Update(new NodeData { { "extra", Node.List([]) } }).For(Entity("a1")),
        ["not-a-list"] = () => Article.Update(new NodeData { { "keywords", "a" } }).For(Entity("a1")),
        ["add"] = () => Article.Update(new NodeData { { "keywords", new SetChange { Add = "a" } } }).For(Entity("a1")),
        ["node-in-literals"] = () => Article.Update(new NodeData { { "keywords", new[] { Entity("p1") } } }).For(Entity("a1")),
        ["literal-in-nodes"] = () => Article.Update(new NodeData { { "contributors", new[] { "p1" } } }).For(Entity("a1")),
        ["date-member"] = () => Article.Update(p => new Article { References = new object[] { new DateTime(2020, 1, 1) } })
            .For(Entity("a1")),
    };

    public static readonly Feature UpdateCases = new("update")
    {
        ["one"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For(Entity("p1")),
        ["string-id"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For("https://data.example.org/p1"),
        ["prefixed-id"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For("ex:p1"),
        ["blank-id"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For("_:b1"),
        ["prefixed-references"] = () => Person.Update(p => new Person
        {
            BestFriend = Node.Ref<Person>("ex:p2"),
            Friends = p.Friends.Add(Node.Ref<Person>("ex:p3")).Remove(Node.Ref<Person>("ex:p4")),
        }).For(Node.Ref("ex:p1")),
        ["plain-id"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For("p1"),
        ["several"] = () => Person.Update(p => new Person { Hobby = "Chess", Name = "Moa", IsRealPerson = false })
            .For(Entity("p1")),
        ["unset-undefined"] = () => Person.Update(p => new Person { Hobby = Expr.Unset<string>() }).For(Entity("p1")),
        ["unset-null"] = () => Person.Update(p => new Person { Hobby = null }).For(Entity("p1")),
        ["unset-set"] = () => Person.Update(p => new Person { Friends = Expr.Unset<IReadOnlyList<Person>>() }).For(Entity("p1")),
        ["replace-set"] = () => Person.Update(p => new Person { Friends = new Person[] { Entity<Person>("p2") } }).For(Entity("p1")),
        ["replace-empty"] = () => Person.Update(p => new Person { Friends = Array.Empty<Person>() }).For(Entity("p1")),
        ["replace-literals"] = () => Person.Update(p => new Person { NickNames = new[] { "Mo", "M" } }).For(Entity("p1")),
        ["nested"] = () => Person.Update(p => new Person { BestFriend = new Person { Name = "Bestie" } }).For(Entity("p1")),
        ["nested-id"] = () => Person.Update(p => new Person { BestFriend = new Person { Id = "https://data.example.org/bestie", Name = "Bestie" } })
            .For(Entity("p1")),
        ["reference"] = () => Person.Update(p => new Person { BestFriend = Entity<Person>("p2") }).For(Entity("p1")),
        ["date"] = () => Person.Update(p => new Person { BirthDate = new DateTime(2020, 1, 1) }).For(Entity("p1")),
        ["nothing"] = () => Person.Update(p => new Person { }).For(Entity("p1")),
        ["partial"] = () => Article.Update(p => new Article { Status = ArticleStatus.Published }).For(Entity("a1")),
        ["builder"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For(Entity("p1")),
        // An update takes one target here, so this is the query that results (see also update.bulk).
        ["last-target-wins"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For(Entity("p2")),
        ["no-target"] = () => Person.Update(p => new Person { Hobby = "Chess" }),
        ["top-level-id"] = () => Person.Update(p => new Person { Id = "https://data.example.org/p1", Hobby = "Chess" })
            .For(Entity("p1")),
        ["unknown-prefix"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For("nope:p1"),
    };

    public static readonly Feature UpdateSetChangeCases = new("update.set-change")
    {
        ["add"] = () => Person.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["remove"] = () => Person.Update(p => new Person { Friends = p.Friends.Remove(Entity<Person>("p2")) }).For(Entity("p1")),
        ["both"] = () => Person.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")).Remove(Entity<Person>("p3")) })
            .For(Entity("p1")),
        ["single-add"] = () => Person.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["single-remove"] = () => Person.Update(p => new Person { Friends = p.Friends.Remove(Entity<Person>("p2")) }).For(Entity("p1")),
        ["add-nested"] = () => Person.Update(p => new Person { Friends = p.Friends.Add(new Person { Name = "New" }, Entity<Person>("p2")) })
            .For(Entity("p1")),
        ["add-subclass"] = () => Person.Update(p => new Person { Pets = p.Pets.Add(new Dog { GuardDogLevel = 1 }) }).For(Entity("p1")),
        ["add-literals"] = () => Person.Update(new NodeData { { "nickNames", new SetChange { Add = "Mo" } } }).For(Entity("p1")),
        ["remove-literals"] = () => Person.Update(new NodeData { { "nickNames", new SetChange { Remove = "Mo" } } }).For(Entity("p1")),
        ["other-key"] = () => Person.Update(new NodeData { { "friends", new NodeData { { "add", Entity("p2") }, { "other", 1 } } } })
            .For(Entity("p1")),
    };

    public static readonly Feature UpdateExpressionCases = new("update.expression")
    {
        ["callback"] = () => Dog.Update(d => new Dog { GuardDogLevel = d.GuardDogLevel + 1 }).For(Entity("d1")),
        ["mixed"] = () => Person.Update(p => new Person { Name = "Bob", Hobby = p.Hobby!.ToUpper() }).For(Entity("p1")),
        ["nested-path"] = () => Person.Update(p => new Person { Hobby = p.BestFriend!.Name!.ToUpper() }).For(Entity("p1")),
        ["two-fields"] = () => Person.Update(p => new Person { Name = p.BestFriend!.Name!.ToUpper(), Hobby = p.BestFriend!.Hobby!.ToLower() })
            .For(Entity("p1")),
        ["now"] = () => Person.Update(p => new Person { BirthDate = Expr.Now() }).For(Entity("p1")),
        ["if-then"] = () => Metric.Update(m => new Metric { Count = m.Count > 10 ? 10 : m.Count + 1 }).For(Entity("m1")),
        ["for-all"] = () => Metric.Update(m => new Metric { Count = m.Count + 1 }).ForAll(),
        ["where"] = () => Metric.Update(m => new Metric { Count = m.Count + 1 }).Where(m => m.Count < 10),
        ["dates"] = () => Metric.Update(m => new Metric { Count = m.JoinedOn!.Value.Year }).For(Entity("m1")),
        ["aggregate"] = () => Metric.Update(p => new Metric { Count = Expr.Count() }).For(Entity("m1")),
        ["size"] = () => Metric.Update(m => new Metric { Count = m.Count + m.Scores.Count }).For(Entity("m1")),
    };

    public static readonly Feature UpdateBulkCases = new("update.bulk")
    {
        ["all"] = () => Person.Update(p => new Person { Hobby = "Chess" }).ForAll(),
        ["where"] = () => Person.Update(p => new Person { Hobby = "Archived" }).Where(p => p.Hobby == "Chess"),
        ["where-and"] = () => Person.Update(p => new Person { Hobby = "Archived" })
            .Where(p => p.Hobby == "Chess" && p.IsRealPerson == false),
        ["where-quantifier"] = () => Person.Update(p => new Person { Hobby = "Social" }).Where(p => p.Friends.Any(f => f.Name == "Moa")),
        ["where-computed"] = () => Person.Update(p => new Person { Hobby = "Archived" }).Where(p => p.Name!.Length > 3),
        // Two targets in core, of which the last counts. Here an update takes one, so these are the queries that result.
        ["all-after-one"] = () => Person.Update(p => new Person { Hobby = "Chess" }).ForAll(),
        ["one-after-where"] = () => Person.Update(p => new Person { Hobby = "Chess" }).Where(p => p.Name == "Moa").For(Entity("p1")),
        ["all-after-where"] = () => Person.Update(p => new Person { Hobby = "Chess" }).Where(p => p.Name == "Moa").ForAll(),
        ["where-after-all"] = () => Person.Update(p => new Person { Hobby = "Chess" }).ForAll().Where(p => p.Name == "Moa"),
        ["where-twice"] = () => Person.Update(p => new Person { Hobby = "Chess" }).Where(p => p.Name == "Moa").Where(p => p.Hobby == "Go"),
        ["where-node"] = () => Person.Update(p => new Person { Hobby = "Chess" }).Where(p => p == Entity("p1") && p.Name == "Moa"),
        ["one-after-one"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For(Entity("p2")),
    };

    public static readonly Feature UpsertCases = new("upsert")
    {
        ["one"] = () => Person.Upsert(p => new Person { Name = "Moa" }).For(Entity("p1")),
        ["nested"] = () => Person.Upsert(p => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } })
            .For(Entity("p1")),
        ["set-change"] = () => Person.Upsert(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["builder"] = () => Person.Upsert(p => new Person { Name = "Moa" }).For("ex:p1"),
        ["no-target"] = () => Person.Upsert(p => new Person { Name = "Moa" }),
        ["top-level-id"] = () => Person.Upsert(p => new Person { Id = "https://data.example.org/p1", Name = "Moa" }).For(Entity("p1")),
    };

    public static readonly Feature DeleteCases = new("delete")
    {
        ["one"] = () => Person.Delete(Entity("p1")),
        ["prefixed-reference"] = () => Person.Delete(Node.Ref("ex:p1")),
        ["several"] = () => Person.Delete([Entity("p1"), Entity("p2")]),
        ["strings"] = () => Person.Delete(new[] { "ex:p1", "https://data.example.org/p2" }),
        ["string"] = () => Person.Delete("ex:p1"),
        ["duplicate"] = () => Person.Delete([Entity("p1"), Entity("p1")]),
        ["all"] = () => Person.DeleteAll(),
        ["all-builder"] = () => Person.DeleteAll(),
        ["where"] = () => Person.DeleteWhere(p => p.Hobby == "Chess"),
        ["where-builder"] = () => Person.DeleteWhere(p => p.Name!.Length > 3),
        ["where-quantifier"] = () => Person.DeleteWhere(p => !p.Friends.Any(f => f.Name != null)),
        ["builder-ids"] = () => Person.Delete(Entity("p1")),
        ["none"] = () => Person.Delete([]),
        ["no-mode"] = () => Person.Delete([]),
        ["where-twice"] = () => Person.DeleteWhere(p => p.Name == "Moa").Where(p => p.Hobby == "Go"),
        ["where-after-all"] = () => Person.DeleteAll().Where(p => p.Name == "Moa"),
    };

    public static readonly Feature DeleteShapelessCases = new("delete.shapeless")
    {
        ["one"] = () => Shape.Delete(Entity("p1")),
        ["several"] = () => Shape.Delete([Entity("p1"), Entity("p2")]),
        ["builder"] = () => Shape.Delete("ex:p1"),
        ["none"] = () => Shape.Delete([]),
    };

    public static readonly Feature ValidationCases = new("validation")
    {
        ["missing-required"] = () => Section.Create(() => new Section { Position = 1 }),
        ["nested-required"] = () => Article.Create(() => new Article { Code = "NL-1", Title = "x", Sections = new Section[] { new Section { Position = 1 } } }),
        ["null-required"] = () => Section.Update(p => new Section { Heading = null! }).For(Entity("s1")),
        ["nested-required-update"] = () => Article.Update(p => new Article { Sections = new Section[] { new Section { Position = 1 } } })
            .For(Entity("a1")),
        ["too-many"] = () => Person.Create(new NodeData { { "name", new[] { "a", "b" } } }),
        ["disallowed"] = () => PressReleaseShape.Update(p => new PressReleaseShape { LegacyId = "x" }).For(Entity("r1")),
        ["disallowed-computed"] = () => PressReleaseShape.Update(p => new PressReleaseShape { LegacyId = Expr.Now().ToString() }).For(Entity("r1")),
        ["disallowed-context"] = () => PressReleaseShape.Update(new NodeData { { "legacyId", QueryContext.Get("user") } }).For(Entity("r1")),
        ["literal-for-relation"] = () => Person.Create(new NodeData { { "bestFriend", "Moa" } }),
        ["node-for-literal"] = () => Person.Create(new NodeData { { "name", Entity("p1") } }),
        ["string-for-integer"] = () => Metric.Create(new NodeData { { "count", "1" } }),
        ["fraction-for-integer"] = () => Metric.Create(new NodeData { { "count", 1.5 } }),
        ["fraction-for-long"] = () => Metric.Create(new NodeData { { "views", 1.5 } }),
        ["string-for-date"] = () => Person.Create(new NodeData { { "birthDate", "2020-01-01" } }),
        ["string-for-boolean"] = () => Person.Create(new NodeData { { "isRealPerson", "true" } }),
        ["number-for-string"] = () => Article.Update(new NodeData { { "title", 1 } }).For(Entity("a1")),
        ["nan"] = () => Metric.Create(new NodeData { { "score", double.NaN } }),
        ["infinity"] = () => Metric.Create(new NodeData { { "rating", double.PositiveInfinity } }),
        ["bad-time"] = () => Article.Update(new NodeData { { "embargo", "25:00:00" } }).For(Entity("a1")),
        ["min-inclusive"] = () => Article.Update(p => new Article { Rating = -1 }).For(Entity("a1")),
        ["max-inclusive"] = () => Article.Update(p => new Article { Rating = 5.1m }).For(Entity("a1")),
        ["min-exclusive"] = () => Article.Update(p => new Article { WordCount = 0 }).For(Entity("a1")),
        ["max-exclusive"] = () => Article.Update(p => new Article { WordCount = 1000000 }).For(Entity("a1")),
        ["min-length"] = () => Article.Update(p => new Article { Title = "" }).For(Entity("a1")),
        ["max-length"] = () => PressReleaseShape.Update(p => new PressReleaseShape { Title = new string('x', 81) }).For(Entity("r1")),
        ["pattern"] = () => Entry.Update(p => new Entry { Code = "NL12" }).For(Entity("e1")),
        ["in"] = () => Article.Update(new NodeData { { "status", "lost" } }).For(Entity("a1")),
        ["in-node"] = () => Article.Update(a => new Article { License = Node.Ref(Field("GPL")) }).For(Entity("a1")),
        ["added-value"] = () => Person.Update(new NodeData { { "nickNames", new SetChange { Add = Entity("p1") } } })
            .For(Entity("p1")),
        ["bounds"] = () => Article.Update(p => new Article { Rating = 5, WordCount = 1 }).For(Entity("a1")),
        ["pattern-flags"] = () => Entry.Update(p => new Entry { Code = "nl-12" }).For(Entity("e1")),
        ["deactivated"] = () => Article.Update(new NodeData { { "remarks", new[] { Entity("p1") } } }).For(Entity("a1")),
        ["undefined-required"] = () => Section.Update(p => new Section { Heading = Expr.Unset<string>() }).For(Entity("s1")),
        ["undefined-required-create"] = () => Section.Create(() => new Section { Heading = Expr.Unset<string>(), Position = 1 }),
        ["mixed-kind"] = () => Article.Update(p => new Article { Sources = new object[] { "x", Entity("p1") } }).For(Entity("a1")),
        ["equals-not-checked"] = () => Article.Update(p => new Article { PublishedOn = new DateOnly(2024, 1, 2), UpdatedAt = new DateTime(2024, 1, 1) })
            .For(Entity("a1")),
        ["deep"] = () =>
        {
            // The mistake is at the twelfth level.
            var person = new NodeData { { "isRealPerson", "true" } };
            for (var level = 0; level < 11; level++)
            {
                person = new NodeData { { "bestFriend", person } };
            }

            return Person.Create(person);
        },
    };

    public static readonly Feature ValidationPatternCases = new("validation.patterns")
    {
        ["blank-no-break"] = () => Notice.Create(() => new Notice { Blank = "\u00a0" }),
        ["blank-byte-order-mark"] = () => Notice.Create(() => new Notice { Blank = "\ufeff" }),
        ["blank-line-separator"] = () => Notice.Create(() => new Notice { Blank = "\u2028" }),
        ["blank-next-line"] = () => Notice.Create(() => new Notice { Blank = "\u0085" }),
        ["blank-separator"] = () => Notice.Create(() => new Notice { Blank = "\u001c" }),
        ["digits"] = () => Notice.Create(() => new Notice { Digits = "\u0663" }),
        ["digits-line-end"] = () => Notice.Create(() => new Notice { Digits = "12\n" }),
        ["word"] = () => Notice.Create(() => new Notice { Word = "\u00e9" }),
        ["unit"] = () => Notice.Create(() => new Notice { Unit = "\U0001f3bb" }),
        ["unit-next-line"] = () => Notice.Create(() => new Notice { Unit = "\u0085" }),
        ["unit-line-separator"] = () => Notice.Create(() => new Notice { Unit = "\u2028" }),
        ["unit-return"] = () => Notice.Create(() => new Notice { Unit = "\r" }),
        ["point"] = () => Notice.Create(() => new Notice { Point = "\U0001f3bb" }),
        ["dashed"] = () => Notice.Create(() => new Notice { Dashed = "1-x" }),
        ["dashed-other"] = () => Notice.Create(() => new Notice { Dashed = "a" }),
        ["letter"] = () => Notice.Create(() => new Notice { Letter = "S" }),
        ["letter-kelvin"] = () => Notice.Create(() => new Notice { Letter = "\u212a" }),
        ["letter-long-s"] = () => Notice.Create(() => new Notice { Letter = "\u017f" }),
        ["folded-long-s"] = () => Notice.Create(() => new Notice { Folded = "\u017f" }),
        ["folded-kelvin"] = () => Notice.Create(() => new Notice { Folded = "\u212a" }),
        ["folded-other"] = () => Notice.Create(() => new Notice { Folded = "\u00e9" }),
        ["edge-long-s"] = () => Notice.Create(() => new Notice { Edge = "\u017fx" }),
        ["edge-other"] = () => Notice.Create(() => new Notice { Edge = "\u00e9x" }),
        ["line"] = () => Notice.Create(() => new Notice { Line = "no\u2028ok" }),
        ["line-other"] = () => Notice.Create(() => new Notice { Line = "nok" }),
    };
}

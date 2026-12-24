using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class MutationCases
{
    public static readonly Feature CreateCases = new("create")
    {
        ["literals"] = () => Linked<Person>.Create(() => new Person { Name = "Test Create", Hobby = "Chess" }),
        ["order"] = () => Linked<Person>.Create(() => new Person { Hobby = "Chess", Name = "Test Create" }),
        ["every-kind"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BirthDate = new DateTime(1990, 5, 17, 0, 0, 0, DateTimeKind.Utc), IsRealPerson = true, NickNames = new[] { "Mo", "M" } }),
        ["reference"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = Entity<Person>("p2") }),
        ["prefixed-ids"] = () => Linked<Person>.Create(() => new Person
        {
            Id = "ex:moa",
            Name = "Moa",
            BestFriend = Node.Ref<Person>("ex:jinx"),
            Friends = new[] { new Person { Id = "ex:quinn", Name = "Quinn" } },
        }),
        ["with-prefixed-id"] = () => Linked<Person>.Create(() => new Person { Name = "Moa" }).WithId("ex:moa"),
        ["references"] = () => Linked<Person>.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), Entity<Person>("p3") } }),
        ["single-in-list"] = () => Linked<Person>.Create(new NodeData { { "nickNames", "Mo" } }),
        ["empty-list"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Friends = Array.Empty<Person>() }),
        ["nothing"] = () => Linked<Person>.Create(() => new Person { }),
        ["id"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Id = "https://data.example.org/moa" }),
        ["id-reserved-key"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Id = "https://data.example.org/moa" }),
        ["with-id"] = () => Linked<Person>.Create(() => new Person { Name = "Moa" }).WithId("https://data.example.org/moa"),
        ["undefined"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Hobby = Expr.Unset<string>() }),
        ["null"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Hobby = null }),
        ["expression"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BirthDate = Expr.Now() }),
        ["inherited"] = () => Linked<Employee>.Create(() => new Employee { Name = "Moa", Department = "Sales" }),
        ["constrained"] = () => Linked<Article>.Create(() => new Article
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
        ["last-set-wins"] = () => Linked<Person>.Create(() => new Person { Hobby = "Go" }),
        ["unknown-property"] = () => Linked<Person>.Create(new NodeData { { "nope", 1 } }),
    };

    public static readonly Feature CreateNestedCases = new("create.nested")
    {
        ["object"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } }),
        ["list"] = () => Linked<Person>.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), new Person { Name = "New Friend" } } }),
        ["deep"] = () => Linked<Person>.Create(() => new Person { Name = "A", BestFriend = new Person { Name = "B", BestFriend = new Person { Name = "C", Friends = new Person[] { new Person { Name = "D" } } } } }),
        ["id"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = new Person { Id = "https://data.example.org/jinx", Name = "Jinx" } }),
        ["id-reserved-key"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = new Person { Id = "https://data.example.org/jinx", Name = "Jinx" } }),
        ["id-only"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = Node.Ref<Person>("https://data.example.org/jinx") }),
        ["subclass"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", Pets = new Pet[] { new Dog { GuardDogLevel = 3 } } }),
        ["subclass-with-id"] = () => Linked<Person>.Create(() => new Person
        {
            Name = "Moa",
            FirstPet = new Dog { GuardDogLevel = 3, Id = "https://data.example.org/rex" },
        }),
        ["same-shape"] = () => Linked<Person>.Create(() => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } }),
        ["shape-for-unshaped"] = () => Linked<Article>.Update(a => new Article { MainTopic = new Topic { Name = "Birds" } }).For(Entity("a1")),
        ["owned"] = () => Linked<Article>.Update(p => new Article { Sections = new Section[] { new Section { Heading = "One", Position = 1, Subsections = new Section[] { new Section { Heading = "One.a", Position = 1 } } } } })
            .For(Entity("a1")),
        ["unshaped"] = () => Linked<Article>.Update(new NodeData { { "mainTopic", new NodeData { { "name", "Birds" } } } })
            .For(Entity("a1")),
        ["foreign-shape"] = () => Linked<Person>.Create(new NodeData { { "name", "Moa" }, { "firstPet", new NodeData(typeof(Metric)) { { "count", 1 } } } }),
        ["unknown-nested"] = () => Linked<Person>.Create(new NodeData { { "bestFriend", new NodeData { { "nope", 1 } } } }),
        ["nested-list"] = () => Linked<Person>.Create(new NodeData { { "friends", new[] { new[] { Entity("p2") } } } }),
    };

    public static readonly Feature MutationListsCases = new("mutation.lists")
    {
        ["literals"] = () => Linked<Article>.Update(p => new Article { Keywords = new[] { "b", "a", "b" } }).For(Entity("a1")),
        ["nodes"] = () => Linked<Article>.Update(p => new Article { Contributors = new Shape[] { Entity("p2"), Entity("p1") } })
            .For(Entity("a1")),
        ["mixed"] = () => Linked<Article>.Update(p => new Article { References = new object[] { "Atlas", Entity("p1") } })
            .For(Entity("a1")),
        ["numbers"] = () => Linked<Article>.Update(p => new Article { References = new object[] { 1, 2.5, true } }).For(Entity("a1")),
        ["empty"] = () => Linked<Article>.Update(p => new Article { Keywords = Array.Empty<string>() }).For(Entity("a1")),
        ["unset"] = () => Linked<Article>.Update(p => new Article { Keywords = Expr.Unset<IReadOnlyList<string>>() }).For(Entity("a1")),
        ["chain"] = () => Linked<Article>.Update(new NodeData { { "extra", Node.List(["a", Entity("p1")]) } }).For(Entity("a1")),
        ["chain-base"] = () => Linked<Article>.Update(new NodeData { { "extra", Node.List(["a", "b"], "https://data.example.org/list") } })
            .For(Entity("a1")),
        ["chain-empty"] = () => Linked<Article>.Update(new NodeData { { "extra", Node.List([]) } }).For(Entity("a1")),
        ["not-a-list"] = () => Linked<Article>.Update(new NodeData { { "keywords", "a" } }).For(Entity("a1")),
        ["add"] = () => Linked<Article>.Update(new NodeData { { "keywords", new SetChange { Add = "a" } } }).For(Entity("a1")),
        ["node-in-literals"] = () => Linked<Article>.Update(new NodeData { { "keywords", new[] { Entity("p1") } } }).For(Entity("a1")),
        ["literal-in-nodes"] = () => Linked<Article>.Update(new NodeData { { "contributors", new[] { "p1" } } }).For(Entity("a1")),
        ["date-member"] = () => Linked<Article>.Update(p => new Article { References = new object[] { new DateTime(2020, 1, 1) } })
            .For(Entity("a1")),
    };

    public static readonly Feature UpdateCases = new("update")
    {
        ["one"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Entity("p1")),
        ["string-id"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For("https://data.example.org/p1"),
        ["prefixed-id"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For("ex:p1"),
        ["blank-id"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For("_:b1"),
        ["prefixed-references"] = () => Linked<Person>.Update(p => new Person
        {
            BestFriend = Node.Ref<Person>("ex:p2"),
            Friends = p.Friends.Add(Node.Ref<Person>("ex:p3")).Remove(Node.Ref<Person>("ex:p4")),
        }).For(Node.Ref("ex:p1")),
        ["plain-id"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For("p1"),
        ["several"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess", Name = "Moa", IsRealPerson = false })
            .For(Entity("p1")),
        ["unset-undefined"] = () => Linked<Person>.Update(p => new Person { Hobby = Expr.Unset<string>() }).For(Entity("p1")),
        ["unset-null"] = () => Linked<Person>.Update(p => new Person { Hobby = null }).For(Entity("p1")),
        ["unset-set"] = () => Linked<Person>.Update(p => new Person { Friends = Expr.Unset<IReadOnlyList<Person>>() }).For(Entity("p1")),
        ["replace-set"] = () => Linked<Person>.Update(p => new Person { Friends = new Person[] { Entity<Person>("p2") } }).For(Entity("p1")),
        ["replace-empty"] = () => Linked<Person>.Update(p => new Person { Friends = Array.Empty<Person>() }).For(Entity("p1")),
        ["replace-literals"] = () => Linked<Person>.Update(p => new Person { NickNames = new[] { "Mo", "M" } }).For(Entity("p1")),
        ["nested"] = () => Linked<Person>.Update(p => new Person { BestFriend = new Person { Name = "Bestie" } }).For(Entity("p1")),
        ["nested-id"] = () => Linked<Person>.Update(p => new Person { BestFriend = new Person { Id = "https://data.example.org/bestie", Name = "Bestie" } })
            .For(Entity("p1")),
        ["reference"] = () => Linked<Person>.Update(p => new Person { BestFriend = Entity<Person>("p2") }).For(Entity("p1")),
        ["date"] = () => Linked<Person>.Update(p => new Person { BirthDate = new DateTime(2020, 1, 1) }).For(Entity("p1")),
        ["nothing"] = () => Linked<Person>.Update(p => new Person { }).For(Entity("p1")),
        ["partial"] = () => Linked<Article>.Update(p => new Article { Status = ArticleStatus.Published }).For(Entity("a1")),
        ["builder"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Entity("p1")),
        // An update takes one target here, so this is the query that results (see also update.bulk).
        ["last-target-wins"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Entity("p2")),
        ["no-target"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }),
        ["top-level-id"] = () => Linked<Person>.Update(p => new Person { Id = "https://data.example.org/p1", Hobby = "Chess" })
            .For(Entity("p1")),
        ["unknown-prefix"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For("nope:p1"),
    };

    public static readonly Feature UpdateSetChangeCases = new("update.set-change")
    {
        ["add"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["remove"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Entity<Person>("p2")) }).For(Entity("p1")),
        ["both"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")).Remove(Entity<Person>("p3")) })
            .For(Entity("p1")),
        ["single-add"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["single-remove"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Entity<Person>("p2")) }).For(Entity("p1")),
        ["add-nested"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(new Person { Name = "New" }, Entity<Person>("p2")) })
            .For(Entity("p1")),
        ["add-subclass"] = () => Linked<Person>.Update(p => new Person { Pets = p.Pets.Add(new Dog { GuardDogLevel = 1 }) }).For(Entity("p1")),
        ["add-literals"] = () => Linked<Person>.Update(new NodeData { { "nickNames", new SetChange { Add = "Mo" } } }).For(Entity("p1")),
        ["remove-literals"] = () => Linked<Person>.Update(new NodeData { { "nickNames", new SetChange { Remove = "Mo" } } }).For(Entity("p1")),
        ["other-key"] = () => Linked<Person>.Update(new NodeData { { "friends", new NodeData { { "add", Entity("p2") }, { "other", 1 } } } })
            .For(Entity("p1")),
    };

    public static readonly Feature UpdateExpressionCases = new("update.expression")
    {
        ["callback"] = () => Linked<Dog>.Update(d => new Dog { GuardDogLevel = d.GuardDogLevel + 1 }).For(Entity("d1")),
        ["mixed"] = () => Linked<Person>.Update(p => new Person { Name = "Bob", Hobby = p.Hobby!.ToUpper() }).For(Entity("p1")),
        ["nested-path"] = () => Linked<Person>.Update(p => new Person { Hobby = p.BestFriend!.Name!.ToUpper() }).For(Entity("p1")),
        ["two-fields"] = () => Linked<Person>.Update(p => new Person { Name = p.BestFriend!.Name!.ToUpper(), Hobby = p.BestFriend!.Hobby!.ToLower() })
            .For(Entity("p1")),
        ["now"] = () => Linked<Person>.Update(p => new Person { BirthDate = Expr.Now() }).For(Entity("p1")),
        ["if-then"] = () => Linked<Metric>.Update(m => new Metric { Count = m.Count > 10 ? 10 : m.Count + 1 }).For(Entity("m1")),
        ["for-all"] = () => Linked<Metric>.Update(m => new Metric { Count = m.Count + 1 }).ForAll(),
        ["where"] = () => Linked<Metric>.Update(m => new Metric { Count = m.Count + 1 }).Where(m => m.Count < 10),
        ["dates"] = () => Linked<Metric>.Update(m => new Metric { Count = m.JoinedOn!.Value.Year }).For(Entity("m1")),
        ["aggregate"] = () => Linked<Metric>.Update(p => new Metric { Count = Expr.Count() }).For(Entity("m1")),
    };

    public static readonly Feature UpdateBulkCases = new("update.bulk")
    {
        ["all"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).ForAll(),
        ["where"] = () => Linked<Person>.Update(p => new Person { Hobby = "Archived" }).Where(p => p.Hobby == "Chess"),
        ["where-and"] = () => Linked<Person>.Update(p => new Person { Hobby = "Archived" })
            .Where(p => p.Hobby == "Chess" && p.IsRealPerson == false),
        ["where-quantifier"] = () => Linked<Person>.Update(p => new Person { Hobby = "Social" }).Where(p => p.Friends.Any(f => f.Name == "Moa")),
        ["where-computed"] = () => Linked<Person>.Update(p => new Person { Hobby = "Archived" }).Where(p => p.Name!.Length > 3),
        // Two targets in core, of which the last counts. Here an update takes one, so these are the queries that result.
        ["all-after-one"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).ForAll(),
        ["one-after-where"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Entity("p1")),
        ["one-after-one"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Entity("p2")),
    };

    public static readonly Feature UpsertCases = new("upsert")
    {
        ["one"] = () => Linked<Person>.Upsert(p => new Person { Name = "Moa" }).For(Entity("p1")),
        ["nested"] = () => Linked<Person>.Upsert(p => new Person { Name = "Moa", BestFriend = new Person { Name = "Jinx" } })
            .For(Entity("p1")),
        ["set-change"] = () => Linked<Person>.Upsert(p => new Person { Friends = p.Friends.Add(Entity<Person>("p2")) }).For(Entity("p1")),
        ["builder"] = () => Linked<Person>.Upsert(p => new Person { Name = "Moa" }).For("ex:p1"),
        ["no-target"] = () => Linked<Person>.Upsert(p => new Person { Name = "Moa" }),
        ["top-level-id"] = () => Linked<Person>.Upsert(p => new Person { Id = "https://data.example.org/p1", Name = "Moa" }).For(Entity("p1")),
    };

    public static readonly Feature DeleteCases = new("delete")
    {
        ["one"] = () => Linked<Person>.Delete(Entity("p1")),
        ["prefixed-reference"] = () => Linked<Person>.Delete(Node.Ref("ex:p1")),
        ["several"] = () => Linked<Person>.Delete(Entity("p1"), Entity("p2")),
        ["strings"] = () => Linked<Person>.Delete("ex:p1", "https://data.example.org/p2"),
        ["string"] = () => Linked<Person>.Delete("ex:p1"),
        ["duplicate"] = () => Linked<Person>.Delete(Entity("p1"), Entity("p1")),
        ["all"] = () => Linked<Person>.DeleteAll(),
        ["all-builder"] = () => Linked<Person>.DeleteAll(),
        ["where"] = () => Linked<Person>.DeleteWhere(p => p.Hobby == "Chess"),
        ["where-builder"] = () => Linked<Person>.DeleteWhere(p => p.Name!.Length > 3),
        ["where-quantifier"] = () => Linked<Person>.DeleteWhere(p => !p.Friends.Any(f => f.Name != null)),
        ["builder-ids"] = () => Linked<Person>.Delete(Entity("p1")),
        ["none"] = () => Linked<Person>.Delete(),
        ["no-mode"] = () => Linked<Person>.Delete(),
    };

    public static readonly Feature DeleteShapelessCases = new("delete.shapeless")
    {
        ["one"] = () => Node.Delete(Entity("p1")),
        ["several"] = () => Node.Delete(Entity("p1"), Entity("p2")),
        ["builder"] = () => Node.Delete("ex:p1"),
        ["none"] = () => Node.Delete(),
    };

    public static readonly Feature ValidationCases = new("validation")
    {
        ["missing-required"] = () => Linked<Section>.Create(() => new Section { Position = 1 }),
        ["nested-required"] = () => Linked<Article>.Create(() => new Article { Code = "NL-1", Title = "x", Sections = new Section[] { new Section { Position = 1 } } }),
        ["null-required"] = () => Linked<Section>.Update(p => new Section { Heading = null! }).For(Entity("s1")),
        ["nested-required-update"] = () => Linked<Article>.Update(p => new Article { Sections = new Section[] { new Section { Position = 1 } } })
            .For(Entity("a1")),
        ["too-many"] = () => Linked<Person>.Create(new NodeData { { "name", new[] { "a", "b" } } }),
        ["disallowed"] = () => Linked<PressReleaseShape>.Update(p => new PressReleaseShape { LegacyId = "x" }).For(Entity("r1")),
        ["literal-for-relation"] = () => Linked<Person>.Create(new NodeData { { "bestFriend", "Moa" } }),
        ["node-for-literal"] = () => Linked<Person>.Create(new NodeData { { "name", Entity("p1") } }),
        ["string-for-integer"] = () => Linked<Metric>.Create(new NodeData { { "count", "1" } }),
        ["fraction-for-integer"] = () => Linked<Metric>.Create(new NodeData { { "count", 1.5 } }),
        ["fraction-for-long"] = () => Linked<Metric>.Create(new NodeData { { "views", 1.5 } }),
        ["string-for-date"] = () => Linked<Person>.Create(new NodeData { { "birthDate", "2020-01-01" } }),
        ["string-for-boolean"] = () => Linked<Person>.Create(new NodeData { { "isRealPerson", "true" } }),
        ["number-for-string"] = () => Linked<Article>.Update(new NodeData { { "title", 1 } }).For(Entity("a1")),
        ["nan"] = () => Linked<Metric>.Create(new NodeData { { "score", double.NaN } }),
        ["infinity"] = () => Linked<Metric>.Create(new NodeData { { "rating", double.PositiveInfinity } }),
        ["bad-time"] = () => Linked<Article>.Update(new NodeData { { "embargo", "25:00:00" } }).For(Entity("a1")),
        ["min-inclusive"] = () => Linked<Article>.Update(p => new Article { Rating = -1 }).For(Entity("a1")),
        ["max-inclusive"] = () => Linked<Article>.Update(p => new Article { Rating = 5.1m }).For(Entity("a1")),
        ["min-exclusive"] = () => Linked<Article>.Update(p => new Article { WordCount = 0 }).For(Entity("a1")),
        ["max-exclusive"] = () => Linked<Article>.Update(p => new Article { WordCount = 1000000 }).For(Entity("a1")),
        ["min-length"] = () => Linked<Article>.Update(p => new Article { Title = "" }).For(Entity("a1")),
        ["max-length"] = () => Linked<PressReleaseShape>.Update(p => new PressReleaseShape { Title = new string('x', 81) }).For(Entity("r1")),
        ["pattern"] = () => Linked<Entry>.Update(p => new Entry { Code = "NL12" }).For(Entity("e1")),
        ["in"] = () => Linked<Article>.Update(new NodeData { { "status", "lost" } }).For(Entity("a1")),
        ["in-node"] = () => Linked<Article>.Update(a => new Article { License = Node.Ref(Field("GPL")) }).For(Entity("a1")),
        ["added-value"] = () => Linked<Person>.Update(new NodeData { { "nickNames", new SetChange { Add = Entity("p1") } } })
            .For(Entity("p1")),
        ["bounds"] = () => Linked<Article>.Update(p => new Article { Rating = 5, WordCount = 1 }).For(Entity("a1")),
        ["pattern-flags"] = () => Linked<Entry>.Update(p => new Entry { Code = "nl-12" }).For(Entity("e1")),
        ["deactivated"] = () => Linked<Article>.Update(new NodeData { { "remarks", new[] { Entity("p1") } } }).For(Entity("a1")),
        ["undefined-required"] = () => Linked<Section>.Update(p => new Section { Heading = Expr.Unset<string>() }).For(Entity("s1")),
        ["undefined-required-create"] = () => Linked<Section>.Create(() => new Section { Heading = Expr.Unset<string>(), Position = 1 }),
        ["mixed-kind"] = () => Linked<Article>.Update(p => new Article { Sources = new object[] { "x", Entity("p1") } }).For(Entity("a1")),
        ["equals-not-checked"] = () => Linked<Article>.Update(p => new Article { PublishedOn = new DateOnly(2024, 1, 2), UpdatedAt = new DateTime(2024, 1, 1) })
            .For(Entity("a1")),
    };

    public static readonly Feature ValidationPatternCases = new("validation.patterns")
    {
        ["blank-no-break"] = () => Linked<Notice>.Create(() => new Notice { Blank = "\u00a0" }),
        ["blank-byte-order-mark"] = () => Linked<Notice>.Create(() => new Notice { Blank = "\ufeff" }),
        ["blank-line-separator"] = () => Linked<Notice>.Create(() => new Notice { Blank = "\u2028" }),
        ["blank-next-line"] = () => Linked<Notice>.Create(() => new Notice { Blank = "\u0085" }),
        ["blank-separator"] = () => Linked<Notice>.Create(() => new Notice { Blank = "\u001c" }),
        ["digits"] = () => Linked<Notice>.Create(() => new Notice { Digits = "\u0663" }),
        ["digits-line-end"] = () => Linked<Notice>.Create(() => new Notice { Digits = "12\n" }),
        ["word"] = () => Linked<Notice>.Create(() => new Notice { Word = "\u00e9" }),
        ["unit"] = () => Linked<Notice>.Create(() => new Notice { Unit = "\U0001f3bb" }),
        ["unit-next-line"] = () => Linked<Notice>.Create(() => new Notice { Unit = "\u0085" }),
        ["unit-line-separator"] = () => Linked<Notice>.Create(() => new Notice { Unit = "\u2028" }),
        ["unit-return"] = () => Linked<Notice>.Create(() => new Notice { Unit = "\r" }),
        ["point"] = () => Linked<Notice>.Create(() => new Notice { Point = "\U0001f3bb" }),
        ["dashed"] = () => Linked<Notice>.Create(() => new Notice { Dashed = "1-x" }),
        ["dashed-other"] = () => Linked<Notice>.Create(() => new Notice { Dashed = "a" }),
        ["letter"] = () => Linked<Notice>.Create(() => new Notice { Letter = "S" }),
        ["letter-kelvin"] = () => Linked<Notice>.Create(() => new Notice { Letter = "\u212a" }),
        ["letter-long-s"] = () => Linked<Notice>.Create(() => new Notice { Letter = "\u017f" }),
        ["folded-long-s"] = () => Linked<Notice>.Create(() => new Notice { Folded = "\u017f" }),
        ["folded-kelvin"] = () => Linked<Notice>.Create(() => new Notice { Folded = "\u212a" }),
        ["folded-other"] = () => Linked<Notice>.Create(() => new Notice { Folded = "\u00e9" }),
        ["edge-long-s"] = () => Linked<Notice>.Create(() => new Notice { Edge = "\u017fx" }),
        ["edge-other"] = () => Linked<Notice>.Create(() => new Notice { Edge = "\u00e9x" }),
        ["line"] = () => Linked<Notice>.Create(() => new Notice { Line = "no\u2028ok" }),
        ["line-other"] = () => Linked<Notice>.Create(() => new Notice { Line = "nok" }),
    };
}

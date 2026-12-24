using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class WhereCases
{
    public static readonly Feature WhereEqualsCases = new("where.equals")
    {
        ["string"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Semmy"),
        ["integer"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count == 42),
        ["decimal"] = () => Linked<Metric>.Select(m => m.Score).Where(m => m.Score == 1.5m),
        ["boolean"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.IsRealPerson == true),
        ["boolean-false"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.IsRealPerson == false),
        ["date-time"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.BirthDate == new DateTime(1990, 5, 17, 8, 30, 15, 250, DateTimeKind.Utc)),
        ["date"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.JoinedOn == new DateOnly(2020, 6, 15)),
        ["node"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend == Entity("p3")),
        ["subject"] = () => Linked<Person>.Select(p => p.Name).Where(p => p == Entity("p1")),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Name == "Moa"),
        ["nested-node"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.BestFriend == Entity("p3")),
        ["empty-string"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == ""),
        ["path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == p.Hobby),
        ["path-nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == p.BestFriend!.Name),
        ["eq"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count == 42),
        ["complex-path"] = () => Linked<PathNodeShape>.Select(n => n.FriendName).Where(n => n.FriendName == "Bea"),
        ["cast"] = () => Linked<Person>.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel == 3),
        ["date-with-time"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.JoinedOn.Equals(new DateTime(2024, 12, 31, 14, 30, 0))),
        ["literal-by-node-kind"] = () => Linked<Notice>.Select(n => n.Digits).Where(n => Equals(n.Subtitle, "x")),
        ["literal-by-node-kind-number"] = () => Linked<Notice>.Select(n => n.Digits).Where(n => Equals(n.Subtitle, 3)),
        ["literal-by-node-kind-set"] = () => Linked<Notice>.Select(n => n.Digits).Where(n => n.Remarks.Contains("x")),
    };

    public static readonly Feature WhereImplicitSomeCases = new("where.implicit-some")
    {
        ["literal-set"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.NickNames.Contains("Sem")),
        ["untyped-relation"] = () => Linked<Article>.Select(a => a.Title).Where(a => a.Sources.Contains(Node.Ref(Field("Archive")))),
        ["through-relation"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Each().Name == "Moa"),
        ["through-two"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Each().Friends.Each().Name == "Moa"),
        ["relation-set"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Contains(Entity<Person>("p2"))),
        ["relation-set-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Contains(Entity<Person>("p2"))),
        ["nested-relation-set"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Contains(Entity<Person>("p2"))),
    };

    public static readonly Feature WhereCompareCases = new("where.compare")
    {
        ["neq"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count != 1),
        ["not-equals"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count != 1),
        ["neq-string"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name != "Alice"),
        ["neq-boolean"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.IsRealPerson != true),
        ["gt"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count > 1),
        ["greater-than"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count > 1),
        ["gte"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count >= 1),
        ["greater-than-or-equal"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count >= 1),
        ["lt"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count < 1),
        ["less-than"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count < 1),
        ["lte"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count <= 1),
        ["less-than-or-equal"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count <= 1),
        ["date"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BirthDate > new DateTime(2000, 1, 1)),
        ["date-gte"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BirthDate >= new DateTime(2000, 1, 1)),
        ["string-gt"] = () => Linked<Person>.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") > 0),
        ["string-gte"] = () => Linked<Person>.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") >= 0),
        ["string-lte"] = () => Linked<Person>.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") <= 0),
        ["string"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.CompareTo("M") < 0),
        ["path"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Score > (decimal?)m.Rating),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.BirthDate <= new DateTime(2000, 1, 1)),
        ["range"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count >= 1 && m.Count < 10),
    };

    public static readonly Feature WhereOneOfCases = new("where.one-of")
    {
        ["strings"] = () => Linked<Person>.Select(p => p.Name).Where(p => new[] { "Chess", "Go" }.Contains(p.Hobby!)),
        ["node-paths"] = () => Linked<Person>.Select(p => p.Name).Where(p => new Shape?[] { p.FirstPet, p }.Contains(p.BestFriend)),
        ["not-strings"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.NotOneOf(p.Hobby, "Golf")),
        ["numbers"] = () => Linked<Metric>.Select(m => m.Count).Where(m => new double?[] { 1, 2, 3.5 }.Contains(m.Count)),
        ["dates"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => new DateTime?[] { new DateTime(2000, 1, 1), new DateTime(2001, 1, 1) }.Contains(p.BirthDate)),
        ["nodes"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => new Person[] { Entity<Person>("p1"), Entity<Person>("p2") }.Contains(p.BestFriend!)),
        ["not-nodes"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.NotOneOf(p.BestFriend, Entity<Person>("p1"))),
        ["subject"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => new Person[] { Entity<Person>("p1"), Entity<Person>("p2") }.Contains(p)),
        ["subject-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.NotOneOf(p, Entity<Person>("p1"))),
        ["computed-members"] = () => Linked<Person>.Select(p => p.Name).Where(p => new[] { p.Hobby!.ToString(), "Moa" }.Contains(p.Name!)),
        ["empty"] = () => Linked<Person>.Select(p => p.Name).Where(p => new string[] { }.Contains(p.Hobby!)),
        ["computed"] = () => Linked<Person>.Select(p => p.Name).Where(p => new[] { "moa", "jinx" }.Contains(p.Name!.ToLower())),
        ["computed-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.NotOneOf(p.Name!.ToLower(), "moa")),
        ["negated"] = () => Linked<Person>.Select(p => p.Name).Where(p => !new[] { "Chess" }.Contains(p.Hobby!)),
        ["nodes-and-literals"] = () => Linked<Notice>.Select(n => n.Digits).Where(n => new object?[] { "x", Node.Ref(Field("About")) }.Contains(n.About)),
    };

    public static readonly Feature WhereLogicCases = new("where.logic")
    {
        ["and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && p.Hobby == "Jogging"),
        ["and-operators"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count > 1 && m.Rating <= 4.5),
        ["and-same-key"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && p.Name != "Jinx"),
        ["and-three"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && p.Hobby == "Go" && p.IsRealPerson == true),
        ["and-four"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Name == "Moa" && p.Hobby == "Go" && p.IsRealPerson == true && p.BestFriend == Entity("p1")),
        ["and-right-nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && (p.Hobby == "Go" && p.IsRealPerson == true)),
        ["and-pairs"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Name == "Moa" && p.Hobby == "Go" && (p.BestFriend!.Name == "Jinx" && p.IsRealPerson == true)),
        ["or"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" || p.Hobby == "Jogging"),
        ["or-three"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" || p.Name == "Jinx" || p.Name == "Quinn"),
        ["or-then-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => (p.Name == "Jinx" || p.Hobby == "Go") && p.IsRealPerson == true),
        ["or-of-ands"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Name == "Jinx" && p.Hobby == "Go" || p.Name == "Moa" && p.Hobby == "Chess"),
        ["not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Name == "Moa")),
        ["not-function"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Name == "Moa")),
        ["not-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Name == "Moa" && p.Hobby == "Go")),
        ["not-or"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Name == "Moa" || p.Hobby == "Go")),
        ["not-inside-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && !(p.Hobby == "Go")),
        ["or-inside-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Moa" && (p.Hobby == "Go" || p.Hobby == "Chess")),
        ["double-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !!(p.Name == "Moa")),
        ["boolean-property"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.IsRealPerson!.Value && p.Name == "Moa"),
        ["boolean-property-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.IsRealPerson!.Value),
        ["boolean-property-or"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.IsRealPerson!.Value || p.Name == "Moa"),
    };

    public static readonly Feature WhereQuantifiersCases = new("where.quantifiers")
    {
        ["some"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa")),
        ["untyped-relation"] = () => Linked<Article>.Select(a => a.Title)
            .Where(a => a.Sources.OfType<Shape>().Any(s => s.Get<string>("label") == "Archive")),
        ["untyped-relation-none"] = () => Linked<Article>.Select(a => a.Title)
            .Where(a => !a.Sources.OfType<Shape>().Any(s => s.Get<string>("label") == "Archive")),
        ["every"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => f.Name == "Moa")),
        ["none"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Hobby == "Chess")),
        ["some-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa" && f.Hobby == "Go")),
        ["every-or"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => f.Name == "Moa" || f.Name == "Jinx")),
        ["nested-path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Any(f => f.Name == "Moa")),
        ["set-of-set"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Each().Friends.Any(f => f.Name == "Moa")),
        ["member-path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BestFriend!.Name == "Moa")),
        ["member-itself"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f == Entity("p2"))),
        ["member-one-of"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => new Person[] { Entity<Person>("p2"), Entity<Person>("p3") }.Contains(f))),
        ["member-defined"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => f.Hobby != null)),
        ["comparison"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BirthDate < new DateTime(2000, 1, 1))),
        ["outer-path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == p.BestFriend!.Name)),
        ["two-of-the-member"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa" && f.Name == f.Hobby)),
        ["some-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Hobby == "Chess")),
        ["none-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !!p.Friends.Any(f => f.Hobby == "Chess")),
        ["every-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.All(f => f.Hobby == "Chess")),
        ["some-of-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => !(f.Hobby == "Chess"))),
        ["none-of-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => !(f.Hobby == "Chess"))),
        ["every-of-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => !(f.Hobby == "Chess"))),
        ["in-expression"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name!.Length > 3)),
    };

    public static readonly Feature WhereQuantifierNestingCases = new("where.quantifier-nesting")
    {
        ["some-some"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["some-none"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["some-every"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.All(g => g.Name == "Moa"))),
        ["every-some"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["every-none"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["every-every"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.All(f => f.Friends.All(g => g.Name == "Moa"))),
        ["none-some"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["none-none"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["none-every"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Friends.All(g => g.Name == "Moa"))),
        ["three"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Pets.Any(x => Expr.IsIri(x))))),
        ["chain-inside"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa") && f.Name == "Jinx")),
        ["chain-inside-every"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.All(f => f.Friends.Any(g => g.Name == "Moa") || f.Name == "Jinx")),
        ["chain-inside-none"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => !p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa") && f.Name == "Jinx")),
    };

    public static readonly Feature WhereQuantifierLogicCases = new("where.quantifier-logic")
    {
        ["condition-first"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Semmy" && p.Friends.Any(f => f.Name == "Jinx")),
        ["condition-first-or"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Semmy" || p.Friends.Any(f => f.Name == "Jinx")),
        ["and-condition"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy"),
        ["or-condition"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") || p.Name == "Semmy"),
        ["and-quantifier"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && !p.Pets.Any(x => Expr.IsBlank(x))),
        ["and-same-relation"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Friends.Any(f => f.Name == "Moa")),
        ["or-quantifier"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") || p.Friends.All(f => f.Name == "Moa")),
        ["chain-and"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" && p.Hobby == "Go"),
        ["chain-mixed"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => (p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" || p.Hobby == "Go") && p.Pets.Any(x => Expr.IsIri(x))),
        ["and-pair"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && (p.Name == "Semmy" && p.Hobby == "Go")),
        ["and-chain"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && (p.Pets.Any(x => Expr.IsIri(x)) || p.Name == "Semmy")),
        ["and-computed"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name!.Length > 3),
        ["not-and"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy")),
        ["not-or"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(!p.Friends.Any(f => f.Name == "Jinx") || p.Name == "Semmy")),
        ["not-chain-quantifiers"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Pets.All(x => Expr.IsIri(x)))),
        ["not-unwraps"] = () => Linked<Person>.Select(p => p.Name).Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && !(p.Name == "Semmy"))),
        ["not-chain-three"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" || p.Hobby == "Go")),
        ["not-twice"] = () => Linked<Person>.Select(p => p.Name).Where(p => !!(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy")),
    };

    public static readonly Feature WhereCastCases = new("where.cast")
    {
        ["path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().Each().GuardDogLevel == 2),
        ["quantifier"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2)),
        ["quantifier-every"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().All(d => d.GuardDogLevel == 2)),
        ["quantifier-none"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel == 2)),
        ["same-shape"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Pets.OfType<Pet>().Any(x => Expr.IsIri(x))),
        ["nested-quantifier"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2))),
        ["inside-quantifier"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => ((Dog)f.FirstPet!).GuardDogLevel > 2)),
        ["employee"] = () => Linked<Person>.Select(p => p.Friends.OfType<Employee>().Where(e => e.Department == "Sales").Each().Name),
        ["merged"] = () => Linked<Person>.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel > 2 && p.Name == "Moa"),
        ["two-segments"] = () => Linked<Person>.Select(p => p.Name).Where(p => ((Dog)((Employee)p.BestFriend!).FirstPet!).GuardDogLevel > 2),
        ["unshaped-relation"] = () => Linked<Article>.Select(a => a.Title).Where(a => ((Topic)a.License!).Name == "CC0"),
        ["computed"] = () => Linked<Person>.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel + 1 > 2),
        ["declaring-shape"] = () => Linked<Notice>.Select(n => n.Digits).Where(n => n.Entries.OfType<PressReleaseShape>().Each().Status == ArticleStatus.Draft),
        ["quantifier-target"] = () => Linked<Notice>.Select(n => n.Digits)
            .Where(n => n.Entries.OfType<PressReleaseShape>().Any(e => e.Status == ArticleStatus.Draft)),
    };

    public static readonly Feature WhereExistenceCases = new("where.existence")
    {
        ["defined"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Hobby != null),
        ["not-defined"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Hobby == null),
        ["relation"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend != null),
        ["relation-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend == null),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Hobby != null),
        ["and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Hobby != null && p.Name == "Moa"),
        ["or"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Hobby == null || p.Hobby == "Chess"),
    };

    public static readonly Feature WhereTermsCases = new("where.terms")
    {
        ["subject-iri"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.IsIri(p)),
        ["subject-blank"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.IsBlank(p)),
        ["relation-iri"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.IsIri(p.BestFriend)),
        ["relation-blank"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.IsBlank(p.BestFriend)),
        ["not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !Expr.IsIri(p)),
        ["string-of-node"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Id!.ToString().StartsWith("https://", StringComparison.Ordinal)),
        ["string-of-relation"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Id!.ToString().Contains("p2")),
    };

    public static readonly Feature WhereSizeCases = new("where.size")
    {
        ["equals"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count == 2),
        ["eq"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count == 2),
        ["neq"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count != 2),
        ["not-equals"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count != 2),
        ["gt"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count > 2),
        ["greater-than"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count > 2),
        ["gte"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count >= 2),
        ["greater-than-or-equal"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count >= 2),
        ["lt"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count < 2),
        ["less-than"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count < 2),
        ["lte"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count <= 2),
        ["less-than-or-equal"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count <= 2),
        ["literal"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.NickNames.Count > 0),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Count > 1),
        ["in-quantifier"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Count > 1)),
        ["and"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Count > 1 && p.Name == "Moa"),
    };

    public static readonly Feature WhereSpecialLabelsCases = new("where.special-labels")
    {
        ["type"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Get<string>("label") == "Moa"),
        ["type-property"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.GetAll<Shape>("type").Contains(Node.Ref(Field("Topic")))),
        ["count-property"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Count > 1 && m.Score > 1),
    };
}

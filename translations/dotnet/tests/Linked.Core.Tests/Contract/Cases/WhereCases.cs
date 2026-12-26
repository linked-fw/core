using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class WhereCases
{
    public static readonly Feature WhereOuterCases = new("where.outer")
    {
        ["node"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BestFriend == p)),
        ["node-is-member"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f == p)),
        ["node-on-the-left"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => p == f)),
        ["left"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => p.Name == f.Name)),
        ["one-of"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => new[] { p, p.BestFriend }.Contains(f))),
        ["not-equals"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => Expr.HasOther(f.Name, p.Name))),
        ["operators"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BirthDate < p.BirthDate && Expr.HasOther(f.Name, p.Name))),
        ["quantifier"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => p.Friends.Any(g => g.Name == f.Hobby))),
        ["two-out"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Name == p.Name && g.Hobby == f.Hobby))),
        ["size"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Count > p.Friends.Count)),
        ["size-left"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(_ => p.Friends.Count > 1)),
        ["computed"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name!.Length > p.Name!.Length)),
        ["cast"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name!.Length > p.Pets.OfType<Dog>().Each().GuardDogLevel)),
        ["boolean"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => p.IsRealPerson!.Value && f.Name == "Moa")),
        ["every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Hobby == p.Hobby)),
        ["filtered"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == p.Hobby).Any(f => Expr.HasOther(f.Name, p.Name))),
        ["implicit-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Contains(p.BestFriend!)),
        ["minus"] = () => Person.Select(p => p.Name).Minus(p => p.Friends.Any(f => f.Name == p.Name)),
        ["sort-filter"] = () => Person.Select(p => p.Name).OrderBy(p => p.Friends.Where(f => f.Hobby == p.Hobby).Each().Name),
        ["count"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == p.Name)).Count(),
        ["update"] = () => Person.Update(p => new Person { Hobby = "Go" }).Where(p => p.Friends.Any(f => f.Name == p.Name)),
        ["delete"] = () => Person.DeleteWhere(p => p.Friends.Any(f => f.Name == p.Name)),
    };

    public static readonly Feature WhereNodePathCases = new("where.node-path")
    {
        ["path"] = () => Person.Select(p => p.Name).Where(p => (Shape?)p.BestFriend == p.FirstPet),
        ["subject"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend == p),
        ["subject-left"] = () => Person.Select(p => p.Name).Where(p => p == p.BestFriend),
    };

    public static readonly Feature WhereEqualsCases = new("where.equals")
    {
        ["string"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Semmy"),
        ["integer"] = () => Metric.Select(m => m.Count).Where(m => m.Count == 42),
        ["decimal"] = () => Metric.Select(m => m.Score).Where(m => m.Score == 1.5m),
        ["boolean"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson == true),
        ["boolean-false"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson == false),
        ["date-time"] = () => Person.Select(p => p.Name)
            .Where(p => p.BirthDate == new DateTime(1990, 5, 17, 8, 30, 15, 250, DateTimeKind.Utc)),
        ["date"] = () => Metric.Select(m => m.Count).Where(m => m.JoinedOn == new DateOnly(2020, 6, 15)),
        ["node"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend == Entity("p3")),
        ["node-invalid"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend == "p3"),
        ["subject"] = () => Person.Select(p => p.Name).Where(p => p == Entity("p1")),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Name == "Moa"),
        ["nested-node"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.BestFriend == Entity("p3")),
        ["empty-string"] = () => Person.Select(p => p.Name).Where(p => p.Name == ""),
        ["path"] = () => Person.Select(p => p.Name).Where(p => p.Name == p.Hobby),
        ["path-nested"] = () => Person.Select(p => p.Name).Where(p => p.Name == p.BestFriend!.Name),
        ["eq"] = () => Metric.Select(m => m.Count).Where(m => m.Count == 42),
        ["complex-path"] = () => PathNodeShape.Select(n => n.FriendName).Where(n => n.FriendName == "Bea"),
        ["cast"] = () => Person.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel == 3),
        ["date-with-time"] = () => Metric.Select(m => m.Count).Where(m => m.JoinedOn.Equals(new DateTime(2024, 12, 31, 14, 30, 0))),
        ["literal-by-node-kind"] = () => Notice.Select(n => n.Digits).Where(n => Equals(n.Subtitle, "x")),
        ["literal-by-node-kind-number"] = () => Notice.Select(n => n.Digits).Where(n => Equals(n.Subtitle, 3)),
        ["literal-by-node-kind-set"] = () => Notice.Select(n => n.Digits).Where(n => n.Remarks.Contains("x")),
    };

    public static readonly Feature WhereImplicitSomeCases = new("where.implicit-some")
    {
        ["literal-set"] = () => Person.Select(p => p.Name).Where(p => p.NickNames.Contains("Sem")),
        ["untyped-relation"] = () => Article.Select(a => a.Title).Where(a => a.Sources.Contains(Node.Ref(Field("Archive")))),
        ["through-relation"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Each().Name == "Moa"),
        ["through-two"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Each().Friends.Each().Name == "Moa"),
        ["relation-set"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Contains(Entity<Person>("p2"))),
        ["relation-set-not"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Contains(Entity<Person>("p2"))),
        ["nested-relation-set"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Contains(Entity<Person>("p2"))),
    };

    public static readonly Feature WhereCompareCases = new("where.compare")
    {
        ["neq"] = () => Metric.Select(m => m.Count).Where(m => Expr.HasOther(m.Count, 1)),
        ["not-equals"] = () => Metric.Select(m => m.Count).Where(m => Expr.HasOther(m.Count, 1)),
        ["neq-string"] = () => Person.Select(p => p.Name).Where(p => Expr.HasOther(p.Name, "Alice")),
        ["neq-boolean"] = () => Person.Select(p => p.Name).Where(p => Expr.HasOther(p.IsRealPerson, true)),
        ["gt"] = () => Metric.Select(m => m.Count).Where(m => m.Count > 1),
        ["greater-than"] = () => Metric.Select(m => m.Count).Where(m => m.Count > 1),
        ["gte"] = () => Metric.Select(m => m.Count).Where(m => m.Count >= 1),
        ["greater-than-or-equal"] = () => Metric.Select(m => m.Count).Where(m => m.Count >= 1),
        ["lt"] = () => Metric.Select(m => m.Count).Where(m => m.Count < 1),
        ["less-than"] = () => Metric.Select(m => m.Count).Where(m => m.Count < 1),
        ["lte"] = () => Metric.Select(m => m.Count).Where(m => m.Count <= 1),
        ["less-than-or-equal"] = () => Metric.Select(m => m.Count).Where(m => m.Count <= 1),
        ["date"] = () => Person.Select(p => p.Name).Where(p => p.BirthDate > new DateTime(2000, 1, 1)),
        ["date-gte"] = () => Person.Select(p => p.Name).Where(p => p.BirthDate >= new DateTime(2000, 1, 1)),
        ["string-gt"] = () => Person.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") > 0),
        ["string-gte"] = () => Person.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") >= 0),
        ["string-lte"] = () => Person.Select(p => p.Name).Where(p => string.Compare(p.Name, "M") <= 0),
        ["string"] = () => Person.Select(p => p.Name).Where(p => p.Name!.CompareTo("M") < 0),
        ["path"] = () => Metric.Select(m => m.Count).Where(m => m.Score > (decimal?)m.Rating),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.BirthDate <= new DateTime(2000, 1, 1)),
        ["range"] = () => Metric.Select(m => m.Count).Where(m => m.Count >= 1 && m.Count < 10),
    };

    public static readonly Feature WhereOneOfCases = new("where.one-of")
    {
        ["strings"] = () => Person.Select(p => p.Name).Where(p => new[] { "Chess", "Go" }.Contains(p.Hobby!)),
        ["node-paths"] = () => Person.Select(p => p.Name).Where(p => new Shape?[] { p.FirstPet, p }.Contains(p.BestFriend)),
        ["not-strings"] = () => Person.Select(p => p.Name).Where(p => Expr.NotOneOf(p.Hobby, "Golf")),
        ["numbers"] = () => Metric.Select(m => m.Count).Where(m => new double?[] { 1, 2, 3.5 }.Contains(m.Count)),
        ["dates"] = () => Person.Select(p => p.Name)
            .Where(p => new DateTime?[] { new DateTime(2000, 1, 1), new DateTime(2001, 1, 1) }.Contains(p.BirthDate)),
        ["nodes"] = () => Person.Select(p => p.Name)
            .Where(p => new Person[] { Entity<Person>("p1"), Entity<Person>("p2") }.Contains(p.BestFriend!)),
        ["not-nodes"] = () => Person.Select(p => p.Name).Where(p => Expr.NotOneOf(p.BestFriend, Entity<Person>("p1"))),
        ["subject"] = () => Person.Select(p => p.Name)
            .Where(p => new Person[] { Entity<Person>("p1"), Entity<Person>("p2") }.Contains(p)),
        ["subject-not"] = () => Person.Select(p => p.Name).Where(p => Expr.NotOneOf(p, Entity<Person>("p1"))),
        ["computed-members"] = () => Person.Select(p => p.Name).Where(p => new[] { p.Hobby!.ToString(), "Moa" }.Contains(p.Name!)),
        ["empty"] = () => Person.Select(p => p.Name).Where(p => new string[] { }.Contains(p.Hobby!)),
        ["computed"] = () => Person.Select(p => p.Name).Where(p => new[] { "moa", "jinx" }.Contains(p.Name!.ToLower())),
        ["computed-not"] = () => Person.Select(p => p.Name).Where(p => Expr.NotOneOf(p.Name!.ToLower(), "moa")),
        ["negated"] = () => Person.Select(p => p.Name).Where(p => !new[] { "Chess" }.Contains(p.Hobby!)),
        ["nodes-and-literals"] = () => Notice.Select(n => n.Digits).Where(n => new object?[] { "x", Node.Ref(Field("About")) }.Contains(n.About)),
    };

    public static readonly Feature WhereLogicCases = new("where.logic")
    {
        ["and"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && p.Hobby == "Jogging"),
        ["and-operators"] = () => Metric.Select(m => m.Count).Where(m => m.Count > 1 && m.Rating <= 4.5),
        ["and-same-key"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && Expr.HasOther(p.Name, "Jinx")),
        ["and-three"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && p.Hobby == "Go" && p.IsRealPerson == true),
        ["and-four"] = () => Person.Select(p => p.Name)
            .Where(p => p.Name == "Moa" && p.Hobby == "Go" && p.IsRealPerson == true && p.BestFriend == Entity("p1")),
        ["and-right-nested"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && (p.Hobby == "Go" && p.IsRealPerson == true)),
        ["and-pairs"] = () => Person.Select(p => p.Name)
            .Where(p => p.Name == "Moa" && p.Hobby == "Go" && (p.BestFriend!.Name == "Jinx" && p.IsRealPerson == true)),
        ["or"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" || p.Hobby == "Jogging"),
        ["or-three"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" || p.Name == "Jinx" || p.Name == "Quinn"),
        ["or-then-and"] = () => Person.Select(p => p.Name).Where(p => (p.Name == "Jinx" || p.Hobby == "Go") && p.IsRealPerson == true),
        ["or-of-ands"] = () => Person.Select(p => p.Name)
            .Where(p => p.Name == "Jinx" && p.Hobby == "Go" || p.Name == "Moa" && p.Hobby == "Chess"),
        ["not"] = () => Person.Select(p => p.Name).Where(p => !(p.Name == "Moa")),
        ["not-function"] = () => Person.Select(p => p.Name).Where(p => !(p.Name == "Moa")),
        ["not-and"] = () => Person.Select(p => p.Name).Where(p => !(p.Name == "Moa" && p.Hobby == "Go")),
        ["not-or"] = () => Person.Select(p => p.Name).Where(p => !(p.Name == "Moa" || p.Hobby == "Go")),
        ["not-inside-and"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && !(p.Hobby == "Go")),
        ["or-inside-and"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && (p.Hobby == "Go" || p.Hobby == "Chess")),
        ["double-not"] = () => Person.Select(p => p.Name).Where(p => !!(p.Name == "Moa")),
        ["boolean-property"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson!.Value && p.Name == "Moa"),
        ["boolean-property-not"] = () => Person.Select(p => p.Name).Where(p => !p.IsRealPerson!.Value),
        ["boolean-property-or"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson!.Value || p.Name == "Moa"),
        ["boolean-property-nested"] = () => Person.Select(p => p.Name)
            .Where(p => p.IsRealPerson!.Value && p.Name == "Semmy" || p.Hobby == "Chess" && p.Name == "Jinx"),
        ["boolean-property-not-and"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && !p.IsRealPerson!.Value),
        ["boolean-property-alone"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson!.Value),
        ["boolean-property-both"] = () => Article.Select(a => a.Title).Where(a => a.Published!.Value && !a.Published!.Value),
        ["boolean-property-path"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.IsRealPerson!.Value),
        ["boolean-property-outer"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa" && p.IsRealPerson!.Value)),
        ["untyped-property"] = () => Article.Select(a => a.Title).Where(a => a.Title == "Dikes" && a.Get<bool>("legacyId")),
        ["untyped-property-not"] = () => Article.Select(a => a.Title).Where(a => !a.Get<bool>("legacyId")),
        ["untyped-property-alone"] = () => Article.Select(a => a.Title).Where(a => a.Get<bool>("legacyId")),
        ["other-datatype"] = () => Article.Select(a => a.Title).Where(a => a.Get<bool>("publishedOn")),
        ["other-datatype-last"] = () => Article.Select(a => a.Title).Where(a => a.Published!.Value && a.Get<bool>("publishedOn")),
        ["other-datatype-not"] = () => Article.Select(a => a.Title).Where(a => !a.Get<bool>("publishedOn")),
        ["relation"] = () => Person.Select(p => p.Name).Where(p => p.Get<bool>("friends")),
        ["relation-last"] = () => Person.Select(p => p.Name).Where(p => p.IsRealPerson!.Value && p.Get<bool>("bestFriend")),
        ["boolean-property-last"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" && p.IsRealPerson!.Value),
        ["boolean-property-last-or"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa" || p.IsRealPerson!.Value),
        ["several-not"] = () => Person.Select(p => p.Name).Where(p => !(p.Friends.Each().Name == "Moa")),
        ["several-some-neq"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => Expr.HasOther(f.Name, "Moa"))),
        ["several-literals-not"] = () => Person.Select(p => p.Name).Where(p => !p.NickNames.Contains("S")),
        ["several-double-not"] = () => Person.Select(p => p.Name).Where(p => !!p.NickNames.Contains("S")),
        ["several-not-or"] = () => Person.Select(p => p.Name).Where(p => !(p.NickNames.Contains("S") || p.Name == "Moa")),
        ["several-not-field"] = () => Person.Select(p => p.NickNames).Where(p => !p.NickNames.Contains("X")),
    };

    public static readonly Feature WhereQuantifiersCases = new("where.quantifiers")
    {
        ["some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa")),
        ["untyped-relation"] = () => Article.Select(a => a.Title)
            .Where(a => a.Sources.OfType<Shape>().Any(s => s.Get<string>("label") == "Archive")),
        ["untyped-relation-none"] = () => Article.Select(a => a.Title)
            .Where(a => !a.Sources.OfType<Shape>().Any(s => s.Get<string>("label") == "Archive")),
        ["every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Name == "Moa")),
        ["none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Hobby == "Chess")),
        ["some-and"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa" && f.Hobby == "Go")),
        ["every-or"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Name == "Moa" || f.Name == "Jinx")),
        ["nested-path"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Any(f => f.Name == "Moa")),
        ["set-of-set"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Each().Friends.Any(f => f.Name == "Moa")),
        ["member-path"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BestFriend!.Name == "Moa")),
        ["member-itself"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f == Entity("p2"))),
        ["member-one-of"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => new Person[] { Entity<Person>("p2"), Entity<Person>("p3") }.Contains(f))),
        ["member-defined"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Hobby != null)),
        ["comparison"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.BirthDate < new DateTime(2000, 1, 1))),
        ["outer-path"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == p.BestFriend!.Name)),
        ["two-of-the-member"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Moa" && f.Name == f.Hobby)),
        ["some-not"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Hobby == "Chess")),
        ["none-not"] = () => Person.Select(p => p.Name).Where(p => !!p.Friends.Any(f => f.Hobby == "Chess")),
        ["every-not"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.All(f => f.Hobby == "Chess")),
        ["some-of-not"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => !(f.Hobby == "Chess"))),
        ["none-of-not"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => !(f.Hobby == "Chess"))),
        ["every-of-not"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => !(f.Hobby == "Chess"))),
        ["in-expression"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name!.Length > 3)),
        ["boolean-property"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.IsRealPerson!.Value && f.Name == "Moa")),
        ["boolean-property-alone"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.IsRealPerson!.Value)),
        ["boolean-property-every-one"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.IsRealPerson!.Value)),
        ["relation-alone"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Get<bool>("friends"))),
        ["boolean-property-every"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => !f.IsRealPerson!.Value)),
        ["filtered-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Any(f => f.Name == "Moa")),
        ["filtered-none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Where(f => f.Hobby == "Chess").Any(f => f.Name == "Moa")),
        ["filtered-every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").All(f => f.Name == "Moa")),
        ["filtered-every-not"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Where(f => f.Hobby == "Chess").All(f => f.Name == "Moa")),
        ["filtered-equals"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Contains(Entity<Person>("p2"))),
        ["filtered-nested"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Where(f => f.Hobby == "Chess").All(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["filtered-cast"] = () => Person.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 1).Any(d => d.BestFriend != null)),
        ["filtered-path"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().Name == "Moa"),
        ["filtered-earlier"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().Friends.Any(f => f.Name == "Moa")),
        ["outer-alone"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(_ => p.Name == "Moa")),
        ["outer-prebuilt"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Hobby == "Chess" && p.Name == "Moa"))),
    };

    public static readonly Feature WhereQuantifierNestingCases = new("where.quantifier-nesting")
    {
        ["some-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["some-none"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["some-every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.All(g => g.Name == "Moa"))),
        ["every-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["every-none"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["every-every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.All(f => f.Friends.All(g => g.Name == "Moa"))),
        ["none-some"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa"))),
        ["none-none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => !f.Friends.Any(g => g.Name == "Moa"))),
        ["none-every"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any(f => f.Friends.All(g => g.Name == "Moa"))),
        ["three"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Pets.Any(x => Expr.IsIri(x))))),
        ["chain-inside"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa") && f.Name == "Jinx")),
        ["chain-inside-every"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.All(f => f.Friends.Any(g => g.Name == "Moa") || f.Name == "Jinx")),
        ["chain-inside-none"] = () => Person.Select(p => p.Name)
            .Where(p => !p.Friends.Any(f => f.Friends.Any(g => g.Name == "Moa") && f.Name == "Jinx")),
    };

    public static readonly Feature WhereQuantifierBareCases = new("where.quantifier-bare")
    {
        ["earlier-none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Where(f => f.Hobby == "Chess").Each().Friends.Any(f => f.Name == "Moa")),
        ["earlier-every"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().Friends.All(f => f.Name == "Moa")),
        ["earlier-equals"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().Friends.Contains(Entity<Person>("p2"))),
        ["earlier-far"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().BestFriend!.Friends.Any(f => f.Name == "Moa")),
        ["earlier-outer"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Where(f => Expr.HasOther(f.Hobby, p.Hobby)).Each().Friends.Any(g => Expr.HasOther(g.Name, p.Name))),
        ["earlier-size"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Each().Friends.Count > 1),
        ["some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any()),
        ["none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Any()),
        ["filtered-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Hobby == "Chess").Any()),
        ["filtered-none"] = () => Person.Select(p => p.Name).Where(p => !p.Friends.Where(f => f.Hobby == "Chess").Any()),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => !f.Pets.Any())),
    };

    public static readonly Feature WhereQuantifierLogicCases = new("where.quantifier-logic")
    {
        ["condition-first"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Semmy" && p.Friends.Any(f => f.Name == "Jinx")),
        ["condition-first-or"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Semmy" || p.Friends.Any(f => f.Name == "Jinx")),
        ["and-condition"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy"),
        ["or-condition"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") || p.Name == "Semmy"),
        ["and-quantifier"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && !p.Pets.Any(x => Expr.IsBlank(x))),
        ["and-boolean-property"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.IsRealPerson!.Value),
        ["and-relation"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Get<bool>("bestFriend")),
        ["and-same-relation"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Friends.Any(f => f.Name == "Moa")),
        ["or-quantifier"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") || p.Friends.All(f => f.Name == "Moa")),
        ["chain-and"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" && p.Hobby == "Go"),
        ["chain-mixed"] = () => Person.Select(p => p.Name)
            .Where(p => (p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" || p.Hobby == "Go") && p.Pets.Any(x => Expr.IsIri(x))),
        ["and-pair"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && (p.Name == "Semmy" && p.Hobby == "Go")),
        ["and-chain"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Name == "Jinx") && (p.Pets.Any(x => Expr.IsIri(x)) || p.Name == "Semmy")),
        ["and-computed"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name!.Length > 3),
        ["not-and"] = () => Person.Select(p => p.Name).Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy")),
        ["not-or"] = () => Person.Select(p => p.Name).Where(p => !(!p.Friends.Any(f => f.Name == "Jinx") || p.Name == "Semmy")),
        ["not-chain-quantifiers"] = () => Person.Select(p => p.Name)
            .Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Pets.All(x => Expr.IsIri(x)))),
        ["not-unwraps"] = () => Person.Select(p => p.Name).Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && !(p.Name == "Semmy"))),
        ["not-chain-three"] = () => Person.Select(p => p.Name)
            .Where(p => !(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy" || p.Hobby == "Go")),
        ["not-twice"] = () => Person.Select(p => p.Name).Where(p => !!(p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Semmy")),
    };

    public static readonly Feature WhereCastCases = new("where.cast")
    {
        ["path"] = () => Person.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().Each().GuardDogLevel == 2),
        ["quantifier"] = () => Person.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2)),
        ["quantifier-every"] = () => Person.Select(p => p.Name).Where(p => p.Pets.OfType<Dog>().All(d => d.GuardDogLevel == 2)),
        ["quantifier-none"] = () => Person.Select(p => p.Name).Where(p => !p.Pets.OfType<Dog>().Any(d => d.GuardDogLevel == 2)),
        ["same-shape"] = () => Person.Select(p => p.Name).Where(p => p.Pets.OfType<Pet>().Any(x => Expr.IsIri(x))),
        ["nested-quantifier"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Pets.OfType<Dog>().Any(d => d.GuardDogLevel > 2))),
        ["inside-quantifier"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => ((Dog)f.FirstPet!).GuardDogLevel > 2)),
        ["employee"] = () => Person.Select(p => p.Friends.OfType<Employee>().Where(e => e.Department == "Sales").Each().Name),
        ["merged"] = () => Person.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel > 2 && p.Name == "Moa"),
        ["two-segments"] = () => Person.Select(p => p.Name).Where(p => ((Dog)((Employee)p.BestFriend!).FirstPet!).GuardDogLevel > 2),
        ["unshaped-relation"] = () => Article.Select(a => a.Title).Where(a => ((Topic)a.License!).Name == "CC0"),
        ["computed"] = () => Person.Select(p => p.Name).Where(p => ((Dog)p.FirstPet!).GuardDogLevel + 1 > 2),
        ["declaring-shape"] = () => Notice.Select(n => n.Digits).Where(n => n.Entries.OfType<PressReleaseShape>().Each().Status == ArticleStatus.Draft),
        ["quantifier-target"] = () => Notice.Select(n => n.Digits)
            .Where(n => n.Entries.OfType<PressReleaseShape>().Any(e => e.Status == ArticleStatus.Draft)),
    };

    public static readonly Feature WhereExistenceCases = new("where.existence")
    {
        ["defined"] = () => Person.Select(p => p.Name).Where(p => p.Hobby != null),
        ["not-defined"] = () => Person.Select(p => p.Name).Where(p => p.Hobby == null),
        ["relation"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend != null),
        ["relation-not"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend == null),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Hobby != null),
        ["and"] = () => Person.Select(p => p.Name).Where(p => p.Hobby != null && p.Name == "Moa"),
        ["or"] = () => Person.Select(p => p.Name).Where(p => p.Hobby == null || p.Hobby == "Chess"),
    };

    public static readonly Feature WhereTermsCases = new("where.terms")
    {
        ["subject-iri"] = () => Person.Select(p => p.Name).Where(p => Expr.IsIri(p)),
        ["subject-blank"] = () => Person.Select(p => p.Name).Where(p => Expr.IsBlank(p)),
        ["relation-iri"] = () => Person.Select(p => p.Name).Where(p => Expr.IsIri(p.BestFriend)),
        ["relation-blank"] = () => Person.Select(p => p.Name).Where(p => Expr.IsBlank(p.BestFriend)),
        ["not"] = () => Person.Select(p => p.Name).Where(p => !Expr.IsIri(p)),
        ["string-of-node"] = () => Person.Select(p => p.Name)
            .Where(p => p.Id!.ToString().StartsWith("https://", StringComparison.Ordinal)),
        ["string-of-relation"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Id!.ToString().Contains("p2")),
    };

    public static readonly Feature WhereSizeCases = new("where.size")
    {
        ["equals"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count == 2),
        ["eq"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count == 2),
        ["neq"] = () => Person.Select(p => p.Name).Where(p => Expr.HasOther(p.Friends.Count, 2)),
        ["not-equals"] = () => Person.Select(p => p.Name).Where(p => Expr.HasOther(p.Friends.Count, 2)),
        ["gt"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count > 2),
        ["greater-than"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count > 2),
        ["gte"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count >= 2),
        ["greater-than-or-equal"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count >= 2),
        ["lt"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count < 2),
        ["less-than"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count < 2),
        ["lte"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count <= 2),
        ["less-than-or-equal"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count <= 2),
        ["literal"] = () => Person.Select(p => p.Name).Where(p => p.NickNames.Count > 0),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Friends.Count > 1),
        ["in-quantifier"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f.Friends.Count > 1)),
        ["and"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count > 1 && p.Name == "Moa"),
        ["second"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Semmy" && p.Friends.Count > 1),
        ["not"] = () => Person.Select(p => p.Name).Where(p => !(p.Friends.Count > 1)),
        ["one-of"] = () => Person.Select(p => p.Name).Where(p => new[] { 1, 2 }.Contains(p.Friends.Count)),
        ["not-one-of"] = () => Person.Select(p => p.Name).Where(p => Expr.NotOneOf(p.Friends.Count, 1, 2)),
        ["two-sizes"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Count > p.NickNames.Count),
        ["against-property"] = () => Metric.Select(m => m.Count).Where(m => m.Scores.Count > m.Count),
        ["argument"] = () => Metric.Select(m => m.Count).Where(m => m.Count > m.Scores.Count),
        ["argument-equals"] = () => Metric.Select(m => m.Count).Where(m => m.Count == m.Scores.Count),
        ["in-filter"] = () => Person.Select(p => p.Friends.Where(f => f.Friends.Count > 1).Each().Name),
        ["filtered"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Where(f => f.Name == "Moa").Count() > 1),
        ["one-of-member"] = () => Metric.Select(m => m.Count).Where(m => new int?[] { m.Scores.Count, 7 }.Contains(m.Count)),
    };

    public static readonly Feature WhereSpecialLabelsCases = new("where.special-labels")
    {
        ["type"] = () => Person.Select(p => p.Name).Where(p => p.Get<string>("label") == "Moa"),
        ["type-property"] = () => Person.Select(p => p.Name).Where(p => p.GetAll<Shape>("type").Contains(Node.Ref(Field("Topic")))),
        ["count-property"] = () => Metric.Select(m => m.Count).Where(m => m.Count > 1 && m.Score > 1),
    };

    public static readonly Feature WhereMatchCases = new("where.match")
    {
        ["some"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).Any()),
        ["some-condition"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).Any(a => a.Title == "Dikes")),
        ["none"] = () => Person.Select(p => p.Name).Where(p => !Article.Match(a => a.Author == p).Any()),
        ["every"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).All(a => a.Title == "Dikes")),
        ["every-node"] = () => Person.Select(p => p.Name).Where(p => Article.Match().Any(a => a.Title == p.Name)),
        ["size"] = () => Person.Select(p => p.Name).Where(_ => Article.Match().Count > 1),
        ["filtered-size"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).Count > 1),
        ["then-relation"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).Each().Author!.Friends.Any(f => f.Name == "Moa")),
        ["cast-relation"] = () => Person.Select(p => p.Name).Where(p => Article.Match(a => a.Author == p).Each().Topics.OfType<Topic>().Any(t => t.Name == "Birds")),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => Article.Match(a => a.Author == f && a.Title == p.Name).Any())),
        ["minus"] = () => Person.Select(p => p.Name).Minus(p => Article.Match(a => a.Author == p).Any()),
        ["delete"] = () => Person.DeleteWhere(p => !Article.Match(a => a.Author == p).Any()),
    };
}

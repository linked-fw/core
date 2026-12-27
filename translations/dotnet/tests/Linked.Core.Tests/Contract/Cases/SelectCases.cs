using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class SelectCases
{
    public static readonly Feature SelectFieldsCases = new("select.fields")
    {
        ["none"] = () => Person.Select(),
        ["literal"] = () => Person.Select(p => p.Name),
        ["literal-array"] = () => Person.Select(p => new object?[] { p.Name }),
        ["literals"] = () => Person.Select(p => new object?[] { p.Hobby, p.Name, p.BirthDate, p.IsRealPerson }),
        ["literal-set"] = () => Person.Select(p => p.NickNames),
        ["relation"] = () => Person.Select(p => p.BestFriend),
        ["relation-set"] = () => Person.Select(p => p.Friends),
        ["nested"] = () => Person.Select(p => p.BestFriend!.Name),
        ["nested-set"] = () => Person.Select(p => p.Friends.Each(f => f.Name)),
        ["deep"] = () => Person.Select(p => p.Friends.Each(f => f.BestFriend!.BestFriend!.Name)),
        ["mixed"] = () => Person.Select(p => new object?[] { p.Name, p.Friends, p.BestFriend!.Name, p.Friends.SelectMany(f => f.Friends).Each(f => f.Name) }),
        ["same-relation"] = () => Person.Select(p => new object?[] { p.BestFriend!.Name, p.BestFriend!.Hobby }),
        ["duplicate"] = () => Person.Select(p => new object?[] { p.Name, p.Name }),
        ["subject"] = () => Person.Select(p => new object?[] { p, p.Name }),
        ["every-datatype"] = () => Metric.Select(m => new object?[] { m.Score, m.Rating, m.Views, m.Count, m.JoinedOn, m.Scores }),
        ["complex-paths"] = () => PathNodeShape.Select(n => new object?[] { n.FriendName, n.Contact, n.KnownByName, n.ReportNames, n.KnowsChainNames, n.MaybeKnownNames }),
        ["path-forms"] = () => Route.Select(r => new object?[] { r.Iri, r.Prefixed, r.Sequence, r.Alternative, r.Previous.Each().Iri, r.ZeroOrMore, r.Negated.Each().Previous, r.Grouped, r.Bracketed }),
        ["list"] = () => Article.Select(a => new object?[] { a.Keywords, a.Contributors, a.References }),
        ["list-nested"] = () => Article.Select(a => a.Related.Each().Keywords),
        ["inherited"] = () => PressReleaseShape.Select(r => new object?[] { r.Title, r.Code, r.Contacts, r.Author!.Name }),
        ["root-shape-properties"] = () => Person.Select(["label", "type"]),
        ["empty-list"] = () => Person.Select(_ => Array.Empty<object>()),
    };

    public static readonly Feature SelectObjectCases = new("select.object")
    {
        ["names"] = () => Person.Select(p => new { Title = p.Name, Pastime = p.Hobby }),
        ["same-name"] = () => Person.Select(p => new { p.Name }),
        ["nested"] = () => Person.Select(p => new { FriendName = p.BestFriend!.Name, Names = p.Friends.Each(f => f.Name) }),
        ["relation"] = () => Person.Select(p => new { Friend = p.BestFriend, All = p.Friends }),
        ["subject"] = () => Person.Select(p => new { Person = p, p.Name }),
        ["key-order"] = () => Person.Select(p => new { Z = p.Name, A = p.Hobby, M = p.BirthDate }),
        ["unusual-keys"] = () => Person.Select(p => new Dictionary<string, object?>
        {
            { "first name", p.Name },
            { "größe", p.Hobby },
            { "a.b", p.BirthDate },
            { "\"q\"", p.IsRealPerson },
        }),
    };

    public static readonly Feature SelectSubselectCases = new("select.subselect")
    {
        ["outer-named"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, Of = p.Name })),
        ["outer-through"] = () => Person.Select(p => p.Friends.Select(_ => new { Mate = p.BestFriend!.Name })),
        ["outer-two"] = () => Person.Select(p => p.Friends.Select(f => f.Friends.Select(g => new { A = p.Name, B = f.Name, C = g.Name }))),
        ["outer-relation"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, p.BestFriend })),
        ["outer-set"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, p.NickNames })),
        ["outer-node"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, Of = p })),
        ["outer-size"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, N = p.Friends.Count })),
        ["twice"] = () => Person.Select(p => new { Names = p.Friends.Select(f => new[] { f.Name }), Hobbies = p.Friends.Select(f => new[] { f.Hobby }) }),
        ["twice-filtered"] = () => Person.Select(p => new
        {
            Players = p.Friends.Where(f => f.Hobby == "Chess").Select(f => new[] { f.Name }),
            Others = p.Friends.Where(f => f.Hobby == "Jogging").Select(f => new[] { f.Name }),
        }),
        ["one"] = () => Person.Select(p => p.Friends.Select(f => f.Name)),
        ["list"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Hobby })),
        ["single-valued"] = () => Person.Select(p => p.BestFriend!.Select(f => new object?[] { f.Name, f.Hobby })),
        ["object"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, Pastime = f.Hobby })),
        ["named"] = () => Person.Select(p => new { Circle = p.Friends.Select(f => new { f.Name }) }),
        ["nested"] = () => Person.Select(p => p.Friends.Select(f => f.BestFriend!.Select(b => b.Friends.Select(x => new { x.Name, x.Hobby })))),
        ["siblings"] = () => Person.Select(p => new object?[] { p.Name, p.Friends.Select(f => new { f.Name }), p.BestFriend!.Select(f => new object?[] { f.Hobby }) }),
        ["nested-path-inside"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.BestFriend!.Name, f.Pets })),
        ["after-path"] = () => Person.Select(p => p.BestFriend!.Friends.Select(f => new object?[] { f.Name })),
        ["empty"] = () => Person.Select(p => p.Friends.Select(_ => Array.Empty<object>())),
        ["absent-items"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, null, null, f.Hobby })),
        ["member-itself"] = () => Person.Select(p => p.Friends.Select(f => new { Friend = f, f.Name })),
        ["across-packages"] = () => Article.Select(a => a.Author!.Select(p => new object?[] { p.Name, p.BestFriend!.Name })),
        ["subclass"] = () => Employee.Select(e => e.BestFriend!.Select(b => new { b.Name, Dept = b.Department })),
        ["outer-path"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, p.Name })),
        ["outer-computed"] = () => Person.Select(p => p.Friends.Select(f => new { Both = f.Name + p.Name })),
    };

    public static readonly Feature SelectClassRelationCases = new("select.class-relation")
    {
        ["relation"] = () => Article.Select(a => new object?[] { a.Topics, a.MainTopic }),
        ["root-properties"] = () => Article.Select(a => new object?[] { a.Topics.Each().Get<string>("label"), a.MainTopic!.Get<string>("label") }),
        ["path"] = () => Article.Select(a => a.Topics.OfType<Topic>().Each().Name),
        ["path-single"] = () => Article.Select(a => ((Topic)a.MainTopic!).Name),
        ["subselect"] = () => Article.Select(a => a.Topics.OfType<Topic>().Select(t => new object?[] { t.Name })),
        ["subselect-root"] = () => Article.Select(a => a.Topics.Select(t => new object?[] { t.Get<string>("label") })),
        ["filter"] = () => Article.Select(a => a.Topics.OfType<Topic>().Where(t => t.Name == "Birds").Each().Name),
        ["quantifier"] = () => Article.Select(a => a.Title).Where(a => a.Topics.OfType<Topic>().Any(t => t.Name == "Birds")),
        ["nested-quantifier"] = () => Article.Select(a => a.Title)
            .Where(a => a.Topics.OfType<Topic>().Any(t => t.Broader.All(b => b.Name == "Nature"))),
        ["equals"] = () => Article.Select(a => a.Title).Where(a => a.Topics.Contains(Node.Ref(Field("Topic1")))),
        ["sort"] = () => Article.Select(a => a.Title).OrderBy(a => a.Topics.OfType<Topic>().Each().Name),
        ["own-property"] = () => Article.Select(a => a.Topics.Each().Get<string>("name")),
    };

    public static readonly Feature SelectAllCases = new("select.all")
    {
        ["shape"] = () => Person.SelectAll(),
        ["subclass"] = () => Employee.SelectAll(),
        ["three-levels"] = () => PressReleaseShape.SelectAll(),
        ["builder"] = () => Metric.SelectAll(),
        ["relation"] = () => Person.Select(p => p.BestFriend.SelectAll()),
        ["relation-set"] = () => Person.Select(p => p.Friends.SelectAll()),
        ["cast"] = () => Person.Select(p => p.Pets.OfType<Dog>().SelectAll()),
        ["filtered"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").SelectAll()),
        ["no-properties"] = () => Part.SelectAll(),
    };

    public static readonly Feature SelectInlineFilterCases = new("select.inline-filter")
    {
        ["outer-subselect"] = () => Person.Select(p => p.Friends.Where(f => f.Hobby == p.Hobby).Select(f => new[] { f.Name })),
        ["outer-nested"] = () => Person.Select(p => p.Friends.Select(f => new[] { f.Friends.Where(g => g.Name == p.Name || g.Name == f.Name).Each().Name })),
        ["outer-count"] = () => Person.Select(p => new { N = p.Friends.Where(f => f.Hobby == p.Hobby).Count() }),
        ["relation"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa")),
        ["then-path"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Name),
        ["second-segment"] = () => Person.Select(p => p.BestFriend!.Friends.Where(f => f.Name == "Moa").Each().Hobby),
        ["first-of-three"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().BestFriend!.Hobby),
        ["subselect"] = () => Person.Select(p => p.Friends.Where(f => f.Hobby == "Chess").Select(f => new object?[] { f.Name, f.Hobby })),
        ["nested-subselects"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").Select(f => new object?[] { f.Name, f.Friends.Where(g => g.Name == "Jinx").Select(g => new { g.Hobby }) })),
        ["named"] = () => Person.Select(p => new { Moas = p.Friends.Where(f => f.Name == "Moa") }),
        ["and"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa" && f.Hobby == "Jogging")),
        ["expression"] = () => Person.Select(p => p.Friends.Where(f => f.Name!.Length > 3).Each().Name),
        ["quantifier"] = () => Person.Select(p => p.Friends.Where(f => f.Friends.Any(g => g.Name == "Moa")).Each().Name),
        ["literal"] = () => Person.Select(p => Expr.Where(p.Hobby, h => h == "Jogging")),
        ["literal-nested"] = () => Person.Select(p => Expr.Where(p.BestFriend!.Hobby, h => h == "Jogging")),
        ["member-itself"] = () => Person.Select(p => p.Friends.Where(f => f == Entity("p2")).Each().Name),
        ["member-one-of"] = () => Person.Select(p => p.Friends.Where(f => new Person[] { Entity<Person>("p2"), Entity<Person>("p3") }.Contains(f)).Each().Name),
        ["count"] = () => Person.Select(p => p.Friends.Where(f => f.Hobby == "Chess").Count()),
        ["twice"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Friends.Where(f => f.Name == "Jinx")),
        ["count-named"] = () => Person.Select(p => new { All = p.Friends.Count, Moas = p.Friends.Where(f => f.Name == "Moa").Count() }),
        ["count-second-segment"] = () => Person.Select(p => p.BestFriend!.Friends.Where(f => f.Name == "Moa").Count()),
        ["count-first-segment"] = () => Person.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Friends.Count),
        ["count-subselect"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, Moas = f.Friends.Where(g => g.Name == "Moa").Count() })),
        ["boolean-property"] = () => Person.Select(p => p.Friends.Where(f => f.IsRealPerson!.Value && f.Name == "Moa").Each().Name),
        ["outer-path"] = () => Person.Select(p => p.Friends.Where(f => f.Name == p.Name).Each().Name),
        ["computed"] = () => Person.Select(p => new { Len = Expr.Where(p.Hobby, h => h == "Go")!.Length }),
    };

    public static readonly Feature SelectSizeCases = new("select.size")
    {
        ["relation"] = () => Person.Select(p => p.Friends.Count),
        ["literal"] = () => Person.Select(p => p.NickNames.Count),
        ["nested"] = () => Person.Select(p => p.Friends.Each().Friends.Count),
        ["named"] = () => Person.Select(p => new { NumFriends = p.Friends.Count }),
        ["subselect"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, NumFriends = f.Friends.Count })),
        ["two"] = () => Person.Select(p => new { Friends = p.Friends.Count, Nicks = p.NickNames.Count }),
        ["label"] = () => Person.Select(p => p.Friends.Count),
    };

    public static readonly Feature SelectNestedPagingCases = new("select.nested-paging")
    {
        ["limit"] = () => Person.Select(p => p.Friends.Select(f => f.Name).Take(3)),
        ["limit-offset"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name }).Skip(6).Take(3)),
        ["order-label"] = () => Person.Select(p => p.Friends.OrderBy(f => f.Name).Select(f => f.Name)),
        ["order-direction"] = () => Person.Select(p => p.Friends.OrderByDescending(f => f.Hobby).Select(f => f.Name)),
        ["order-list"] = () => Person.Select(p => p.Friends.OrderByDescending(f => f.Hobby).ThenByDescending(f => f.Name).Select(f => f.Name)),
        ["order-callback"] = () => Person.Select(p => p.Friends.OrderByDescending(f => f.BirthDate).Select(f => f.Name)),
        ["order-callback-list"] = () => Person.Select(p => p.Friends.OrderBy(f => f.Hobby).ThenBy(f => f.Name).Select(f => f.Name)),
        ["everything"] = () => Person.Select(p => new
        {
            Top = p.Friends
                .Where(f => f.Hobby == "Chess")
                .OrderByDescending(f => f.Name)
                .Skip(10)
                .Take(5)
                .Select(f => new { f.Name, Friends = f.Friends.Count }),
        }),
        ["two-levels"] = () => Person.Select(p => p.Friends
            .Take(4)
            .Select(f => new object?[] { f.Name, f.Friends.OrderBy(g => g.Name).Take(2).Select(g => g.Name) })),
        ["zero"] = () => Person.Select(p => p.Friends.Select(f => f.Name).Take(0)),
        ["order-path"] = () => Person.Select(p => p.Friends.OrderBy(f => f.BestFriend!.Name).Select(f => f.Name)),
        ["order-outer"] = () => Person.Select(p => p.Friends.OrderBy(f => p.Name).Select(f => f.Name)),
        ["order-filtered"] = () => Person.Select(p => p.Friends.OrderBy(f => f.Friends.Where(g => g.Name == "Moa")).Select(f => f.Name)),
        ["limit-negative"] = () => Person.Select(p => p.Friends.Select(f => f.Name).Take(-1)),
    };

    public static readonly Feature SelectCastCases = new("select.cast")
    {
        ["same-shape"] = () => Person.Select(p => p.Name).Where(p => ((Person)p.BestFriend!).Name == "Moa"),
        ["behind-set"] = () => Article.Select(a => a.Title).Where(a => a.Related.SelectMany(r => r.Topics).OfType<Topic>().Any(t => t.Name == "Birds")),
        ["set"] = () => Person.Select(p => p.Pets.OfType<Dog>().Each().GuardDogLevel),
        ["single"] = () => Person.Select(p => ((Dog)p.FirstPet!).GuardDogLevel),
        ["inherited-property"] = () => Person.Select(p => p.Pets.OfType<Dog>().Each().BestFriend),
        ["alone"] = () => Person.Select(p => p.Pets.OfType<Dog>()),
        ["nested"] = () => Person.Select(p => ((Dog)p.BestFriend!.FirstPet!).GuardDogLevel),
        ["to-employee"] = () => Person.Select(p => p.Friends.OfType<Employee>().Each().Department),
        ["deeper-shape"] = () => Article.Select(a => a.Related.OfType<PressReleaseShape>().Each().Contacts),
        ["unrelated-base"] = () => Article.Select(a => ((Topic)a.License!).Name),
        ["subselect"] = () => Person.Select(p => p.Pets.OfType<Dog>().Select(d => new object?[] { d.GuardDogLevel, d.BestFriend })),
        ["subselect-named"] = () => Person.Select(p => new { Dogs = p.Pets.OfType<Dog>().Select(d => new { Level = d.GuardDogLevel }) }),
        ["filter"] = () => Person.Select(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 2).Each().GuardDogLevel),
        ["filter-then-subselect"] = () => Person.Select(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 2).Select(d => new object?[] { d.GuardDogLevel })),
        ["two-casts"] = () => Person.Select(p => ((Dog)((Employee)p.BestFriend!).FirstPet!).GuardDogLevel),
        ["declaring-shape"] = () => Notice.Select(n => n.Entries.OfType<PressReleaseShape>().Each().Status),
        ["subselect-empty"] = () => Person.Select(p => p.Pets.OfType<Dog>().Select(d => new { })),
        ["subselect-empty-limit"] = () => Person.Select(p => p.Pets.OfType<Dog>().Take(2).Select(d => new { })),
    };

    public static readonly Feature SelectTypeCases = new("select.type")
    {
        ["subject"] = () => Person.Select(p => new object?[] { p.Name, p.Types() }),
        ["named"] = () => Person.Select(p => new { Kind = p.Types() }),
        ["nested"] = () => Person.Select(p => new object?[] { p.BestFriend!.Types(), p.Friends.Each().Types() }),
        ["subselect"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Types() })),
        ["label"] = () => Person.Select(["name", "$type"]),
        ["where"] = () => Person.Select(p => p.Name).Where(p => p.Types().Contains(Node.Ref(Field("Topic")))),
        ["where-both"] = () => Person.Select(p => p.Name)
            .Where(p => p.Types().Contains(Node.Ref(Field("A"))) && p.Types().Contains(Node.Ref(Field("B")))),
        ["where-not"] = () => Person.Select(p => p.Name).Where(p => !p.Types().Contains(Node.Ref(Field("Topic")))),
        ["where-some"] = () => Person.Select(p => p.Name)
            .Where(p => p.Types().Any(t => new Shape[] { Node.Ref(Field("A")), Node.Ref(Field("B")) }.Contains(t))),
        ["where-none"] = () => Person.Select(p => p.Name).Where(p => !p.Types().Any(t => t == Node.Ref(Field("Topic")))),
        ["where-nested"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Each().Types().Contains(Node.Ref(Field("Topic")))),
        ["where-in-quantifier"] = () => Person.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Types().Contains(Node.Ref(Field("Topic"))) && f.Name == "Moa")),
        ["sort"] = () => Person.Select(p => p.Name).OrderBy(p => p.BestFriend!.Types()),
    };

    public static readonly Feature SelectPreloadCases = new("select.preload")
    {
        ["field"] = () => Person.Select(p => new object?[] { p.Hobby, p.BestFriend.PreloadFor(PersonCard) }),
        ["field-set"] = () => Person.Select(p => p.Friends.PreloadFor(PersonCard)),
        ["fieldset-component"] = () => Person.Select(p => p.BestFriend.PreloadFor(FieldSet.For<Person>("name", "hobby"))),
        ["builder"] = () => Person.Select(p => new object?[] { p.Name, p.BestFriend.PreloadFor(PersonCard) }),
        ["builder-two"] = () => Person.Select(p => new object?[] { p.Name, p.Friends.PreloadFor(PersonCard), p.BestFriend.PreloadFor(PersonCard) }),
        ["builder-alone"] = () => Person.Select(p => p.BestFriend.PreloadFor(PersonCard)),
        ["field-min"] = () => Person.Select(p => p.BestFriend.PreloadFor(Person.Select(f => new { First = f.NickNames.Min() }))),
        ["filtered"] = () => Person.Select(p => p.Friends.Where(f => f.Hobby == "Chess").PreloadFor(PersonCard)),
    };

    public static readonly Feature SelectTargetCases = new("select.target")
    {
        ["reference"] = () => Person.Select(p => p.Name).For(Entity("p1")),
        ["string"] = () => Person.Select(p => p.Name).For("https://data.example.org/p1"),
        ["prefixed"] = () => Person.Select(p => p.Name).For("ex:p1"),
        ["scheme"] = () => Person.Select(p => p.Name).For("urn:person:p1"),
        ["reference-not-expanded"] = () => Person.Select(p => p.Name).For(Node.Ref("ex:p1")),
        ["null"] = () => Person.Select(p => p.Name).For(null),
        ["several"] = () => Person.Select(p => p.Name).ForAll(Entity("p1"), Entity("p2")),
        ["several-strings"] = () => Person.Select(p => p.Name).ForAll("ex:p1", Entity("p2")),
        ["several-none"] = () => Person.Select(p => p.Name).ForAll(new List<NodeId>()),
        ["all-after-one"] = () => Person.Select(p => p.Name).For(Entity("p1")).ForAll(),
        ["one-after-several"] = () => Person.Select(p => p.Name).ForAll(Entity("p1")).For(Entity("p2")),
        ["after-null"] = () => Person.Select(p => p.Name).For(null).For(Entity("p1")),
        ["one"] = () => Person.Select(p => p.Name).One(),
        ["one-filtered"] = () => Person.Select(p => p.Name).Where(p => p == Entity("p1")).One(),
        ["one-sorted"] = () => Person.Select(p => p.Name).OrderByDescending(p => p.Name).One(),
        ["one-after-limit"] = () => Person.Select(p => p.Name).Take(5).One(),
        ["unknown-prefix"] = () => Person.Select(p => p.Name).For("nope:p1"),
        ["no-iri"] = () => Person.Select(p => p.Name).For("p1"),
        ["null-after-one"] = () => Person.Select(p => p.Name).For(Entity("p1")).For(null),
        ["null-after-several"] = () => Person.Select(p => p.Name).ForAll(Entity("p1")).For(null),
        ["several-after-null"] = () => Person.Select(p => p.Name).For(null).ForAll(Entity("p1")),
        ["all-after-null"] = () => Person.Select(p => p.Name).For(null).ForAll(),
        ["one-after-one"] = () => Person.Select(p => p.Name).For(Entity("p1")).For(Entity("p2")),
        ["several-after-one"] = () => Person.Select(p => p.Name).For(Entity("p1")).ForAll(Entity("p2")),
        ["several-after-several"] = () => Person.Select(p => p.Name).ForAll(Entity("p1")).ForAll(Entity("p2")),
        ["all-after-several"] = () => Person.Select(p => p.Name).ForAll(Entity("p1")).ForAll(),
        ["none-after-one"] = () => Person.Select(p => p.Name).For(Entity("p1")).ForAll(Array.Empty<NodeId>()),
        ["one-after-none"] = () => Person.Select(p => p.Name).ForAll(new List<string>()).For(Entity("p1")),
        ["all-after-none"] = () => Person.Select(p => p.Name).ForAll(new List<string>()).ForAll(),
        ["null-after-none"] = () => Person.Select(p => p.Name).ForAll(new List<string>()).For(null),
        ["none-first"] = () => Person.Select(p => p.Name).ForAll(new List<string>()).One(),
        ["several-repeated"] = () => Person.Select(p => p.Name).ForAll(Entity("p1"), Entity("p1")),
        ["several-after-first"] = () => Person.Select(p => p.Name).One().ForAll(Entity("p1"), Entity("p2")),
        ["limit-after-one"] = () => Person.Select(p => p.Name).One().Take(5),
        ["all-after-first"] = () => Person.Select(p => p.Name).Take(5).One().ForAll(),
        ["several-first"] = () => Person.Select(p => p.Name).ForAll(Entity("p1"), Entity("p2")).One(),
        ["for-after-limit"] = () => Person.Select(p => p.Name).Take(5).For(Entity("p1")),
    };

    public static readonly Feature SelectPagingCases = new("select.paging")
    {
        ["limit"] = () => Person.Select(p => p.Name).Take(10),
        ["offset"] = () => Person.Select(p => p.Name).Skip(20),
        ["both"] = () => Person.Select(p => p.Name).Skip(20).Take(10),
        ["zero"] = () => Person.Select(p => p.Name).Skip(0).Take(0),
        ["last-wins"] = () => Person.Select(p => p.Name).Take(10).Take(3),
        ["limit-negative"] = () => Person.Select(p => p.Name).Take(-1),
        ["offset-negative"] = () => Person.Select(p => p.Name).Skip(-1),
    };

    public static readonly Feature SelectSortCases = new("select.sort")
    {
        ["ascending"] = () => Person.Select(p => p.Name).OrderBy(p => p.Name),
        ["descending"] = () => Person.Select(p => p.Name).OrderByDescending(p => p.Name),
        ["several"] = () => Person.Select(p => p.Name).OrderByDescending(p => p.Hobby).ThenByDescending(p => p.Name),
        ["nested"] = () => Person.Select(p => p.Name).OrderBy(p => p.BestFriend!.Name),
        ["relation"] = () => Person.Select(p => p.Name).OrderBy(p => p.BestFriend),
        ["subject"] = () => Person.Select(p => p.Name).OrderBy(p => p),
        ["subject-last"] = () => Person.Select(p => p.Name).OrderBy(p => p.Name).ThenBy(p => p),
        ["old-name"] = () => Person.Select(p => p.Name).OrderByDescending(p => p.Name),
        ["expression"] = () => Person.Select(p => p.Name).OrderByDescending(p => p.Hobby!.Length),
        ["expression-and-path"] = () => Person.Select(p => p.Name).OrderBy(p => p.Hobby!.ToLower()).ThenBy(p => p.Name),
        ["filtered"] = () => Person.Select(p => p.Name).OrderBy(p => p.Friends.Where(f => f.Name == "Anna").Each().Hobby),
        ["filtered-second"] = () => Person.Select(p => p.Name)
            .OrderByDescending(p => p.BestFriend!.Friends.Where(f => f.Name == "Anna").Each().Hobby),
        ["filtered-and"] = () => Person.Select(p => p.Name)
            .OrderBy(p => p.Friends.Where(f => f.Name == "Anna" && f.Hobby == "Chess").Each().BirthDate),
        ["filtered-class-relation"] = () => Article.Select(a => a.Title)
            .OrderBy(a => a.Topics.OfType<Topic>().Where(t => t.Name == "Birds").Each().Name),
        ["filtered-cast"] = () => Person.Select(p => p.Name)
            .OrderBy(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 1).Each().GuardDogLevel),
        ["cast"] = () => Person.Select(p => p.Name).OrderBy(p => ((Dog)p.FirstPet!).GuardDogLevel),
        ["replaced"] = () => Person.Select(p => p.Name).OrderBy(p => p.Hobby).OrderBy(p => p.Name),
        ["aggregate"] = () => Person.Select(p => p.Name).OrderBy(p => p.Friends.Count),
        ["string"] = () => Person.Select(p => p.Name).OrderBy(_ => "name"),
        ["nothing"] = () => Person.Select(p => p.Name).OrderBy(_ => (string?)null),
    };

    public static readonly Feature SelectMinusCases = new("select.minus")
    {
        ["shape"] = () => Person.Select(p => p.Name).Minus<Employee>(),
        ["condition"] = () => Person.Select(p => p.Name).Minus(p => p.Hobby == "Chess"),
        ["condition-and"] = () => Person.Select(p => p.Name).Minus(p => p.Hobby == "Chess" && p.Name == "Moa"),
        ["condition-quantifier"] = () => Person.Select(p => p.Name).Minus(p => p.Friends.Any(f => f.Name == "Moa")),
        ["condition-term"] = () => Person.Select(p => p.Name).Minus(p => Expr.IsBlank(p)),
        ["property"] = () => Person.Select(p => p.Name).MinusHaving(p => p.Hobby),
        ["properties"] = () => Person.Select(p => p.Name).MinusHaving(p => new object?[] { p.Hobby, p.NickNames }),
        ["nested"] = () => Person.Select(p => p.Name).MinusHaving(p => new object?[] { p.BestFriend!.Name }),
        ["nested-mixed"] = () => Person.Select(p => p.Name)
            .MinusHaving(p => new object?[] { p.Hobby, p.BestFriend!.Friends.Each().Name }),
        ["relation"] = () => Person.Select(p => p.Name).MinusHaving(p => p.Friends),
        ["inherited"] = () => Employee.Select(e => e.Name).MinusHaving(e => new object?[] { e.Name, e.Hobby }),
        ["several"] = () => Person.Select(p => p.Name)
            .Minus<Employee>()
            .Minus(p => p.Hobby == "Chess")
            .MinusHaving(p => p.Friends),
        ["filtered-path"] = () => Person.Select(p => p.Name).MinusHaving(p => p.Friends.Where(f => f.Hobby == "Go")),
        ["size"] = () => Person.Select(p => p.Name).Minus(p => p.Friends.Count > 1),
    };

    public static readonly Feature SelectGraphsCases = new("select.graphs")
    {
        ["one"] = () => Person.Select(p => p.Name).From("https://data.example.org/graph/a"),
        ["several"] = () => Person.Select(p => p.Name)
            .From("https://data.example.org/graph/b", "https://data.example.org/graph/a", "https://data.example.org/graph/b"),
        ["portable"] = () => Person.Select(p => p.Name)
            .From(Graphs.Default, Graphs.Union, Graphs.AllOntologies, Graphs.AllShapes, Graphs.Registry),
        ["urn"] = () => Person.Select(p => p.Name).From("urn:graph:a"),
        ["last"] = () => Person.Select(p => p.Name)
            .From("urn:graph:a")
            .Where(p => p.Name == "Moa")
            .OrderBy(p => p.Name)
            .Take(1),
        ["replaced"] = () => Person.Select(p => p.Name).From("urn:graph:a").From("urn:graph:b"),
        ["empty"] = () => Person.Select(p => p.Name).From(),
        ["relative"] = () => Person.Select(p => p.Name).From("graph/a"),
        ["spaces"] = () => Person.Select(p => p.Name).From("https://data.example.org/graph a"),
    };

    public static readonly Feature SelectBuilderCases = new("select.builder")
    {
        ["labels"] = () => Person.Select(["name", "friends"]),
        ["shape-iri"] = () => Shapes.Open("https://linked.cm/shape/core/Person").Select(["name"]),
        ["iri-callback"] = () => Shapes.Open("https://linked.cm/shape/core/Person")
            .Select(p => p.Get<string>("name"))
            .Where(p => p.Get<string>("name") == "Moa"),
        ["fieldset"] = () => Person.Select(FieldSet.For<Person>("name", "friends.name")),
        ["replaced"] = () => Person.Select(p => p.Name).Select(p => p.Hobby),
        ["where-replaced"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa").Where(p => p.Hobby == "Chess"),
        ["where-three"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa").Where(p => p.Hobby == "Chess").Where(p => p.BirthDate != null),
        ["where-or"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Moa").Where(p => p.Hobby == "Chess" || p.Hobby == "Go"),
        ["where-quantifier"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Semmy").Where(p => p.Friends.Any(f => f.Name == "Jinx")),
        ["everything"] = () => Person.Select(p => p.Name)
            .From("urn:graph:a")
            .Minus<Employee>()
            .OrderBy(p => p.Name)
            .Where(p => p.Hobby == "Chess")
            .ForAll(Entity("p1"), Entity("p2"))
            .Skip(5)
            .Take(10),
        ["unknown-shape"] = () => Shapes.Open("https://example.org/shape/Unknown").Select(["name"]),
        ["unknown-label"] = () => Person.Select(["nope"]),
        ["unknown-property"] = () => Person.Select(p => p.Get<string>("nope")),
        ["unknown-nested"] = () => Person.Select(p => p.BestFriend.Get<string>("nope")),
    };

    public static readonly Feature SelectCombinationsCases = new("select.combinations")
    {
        ["subselect-three"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Hobby, f.BirthDate })),
        ["subselect-single-three"] = () => Person.Select(p => p.BestFriend!.Select(bf => new object?[] { bf.Name, bf.Hobby, bf.IsRealPerson })),
        ["path-and-subselect"] = () => Person.Select(p => new object?[] { p.Name, p.Friends.Select(f => new { f.Name, f.Hobby }) }),
        ["two-subselects"] = () => Person.Select(p => new object?[] { p.Friends.Select(f => new { f.Name }), p.BestFriend!.Select(bf => new { bf.Hobby }) }),
        ["subselect-one"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, f.Hobby })).Where(p => p == Entity("p1")).One(),
        ["minus-chain"] = () => Person.Select(p => p.Name).Minus<Employee>().Minus(p => p.Hobby == "Chess"),
        ["minus-mixed"] = () => Person.Select(p => p.Name).MinusHaving(p => new object?[] { p.Hobby, p.BestFriend!.Name }),
        ["computed-named"] = () => Person.Select(p => new { NameLen = p.Name!.Length }),
        ["computed-nested"] = () => Person.Select(p => p.BestFriend!.Name!.ToUpper()),
        ["computed-in-list"] = () => Person.Select(p => new object?[] { p.Name, p.Name!.Length }),
        ["named-where-computed"] = () => Person.Select(p => new { p.Name }).Where(p => p.Name!.Length > 5),
        ["named-where-arithmetic"] = () => Person.Select(p => new { p.Name }).Where(p => p.Name!.Length + 10 < 100),
        ["named-where-range"] = () => Person.Select(p => new { p.Name }).Where(p => p.Name!.Length > 5 && p.Name!.Length < 20),
        ["named-where-mixed"] = () => Person.Select(p => new { p.Name }).Where(p => p.Name == "Bob" && p.Name!.Length > 3),
        ["named-where-nested"] = () => Person.Select(p => new { p.Name }).Where(p => p.BestFriend!.Name!.Length > 3),
        ["computed-field-and-where"] = () => Person.Select(p => new { p.Name, NameLen = p.Name!.Length }).Where(p => p.Name!.Length > 2),
        ["report"] = () => Linked<Article>
            .Select(a => new
            {
                a.Title,
                Words = a.WordCount,
                Long = a.WordCount > 1000,
                Author = a.Author.Select(p => new { p.Name, Friends = p.Friends.Count }),
                Sections = a.Sections
                    .Where(s => s.Position > 0)
                    .OrderBy(s => s.Position)
                    .Take(20)
                    .Select(s => new object[] { s.Heading, s.Subsections.Select(sub => new[] { sub.Heading }) }),
                Topics = a.Topics.OfType<Topic>().Select(t => new[] { t.Name }),
                a.Keywords,
                Best = Expr.Max(a.Rating),
            })
            .Where(a => new ArticleStatus?[] { ArticleStatus.Draft, ArticleStatus.Published }.Contains(a.Status)
                && a.Author!.Name == "Moa"
                && a.Title.Contains("delta"))
            .Minus(a => a.Published == false)
            .OrderByDescending(a => a.PublishedOn)
            .ThenByDescending(a => a.Title.ToLower())
            .Skip(20)
            .Take(10)
            .From("urn:graph:a", "urn:graph:b"),
    };

    public static readonly Feature SelectListRefusalsCases = new("select.list-refusals")
    {
        ["equals"] = () => Article.Select(a => a.Title).Where(a => a.Keywords!.Contains("x")),
        ["one-of"] = () => Article.Select(a => a.Title).Where(a => new object[] { "x" }.Contains(a.Keywords!)),
        ["count-distinct"] = () => Article.Select(a => Expr.CountDistinct(a.Contributors)),
        ["select"] = () => Article.Select(a => a.Contributors!.Select(c => c.Id)),
        ["where"] = () => Article.Select(a => a.Contributors!.Where(c => Expr.IsIri(c))),
        ["as"] = () => Article.Select(a => a.Contributors!.OfType<Person>()),
    };

    public static readonly Feature TransactionsCases = new("transactions")
    {
        ["select"] = () => Person.Select(p => p.Name).From("urn:graph:a").InTransaction("t-1"),
        ["create"] = () => Person.Create(() => new Person { Name = "Moa" }).InTransaction("t-1"),
        ["update"] = () => Person.Update(p => new Person { Name = "Moa" }).For(Entity("p1")).InTransaction("t-1"),
        ["delete"] = () => Person.Delete(Entity("p1")).InTransaction("t-1"),
        ["count"] = () => Person.Select().Count().InTransaction("t-1"),
        ["same-again"] = () => Person.Select(p => p.Name).InTransaction("t-1").InTransaction("t-1"),
        ["other-id"] = () => Person.Select(p => p.Name).InTransaction("t-1").InTransaction("t-2"),
        ["empty-id"] = () => Person.Select(p => p.Name).InTransaction(""),
        ["step-after"] = () => Person.Select(p => p.Name).InTransaction("t-1").Take(3),
        ["count-after"] = () => Person.Select(p => p.Name).InTransaction("t-1").Count(),
        ["exists-after"] = () => Person.Select(p => p.Name).InTransaction("t-1").Exists(),
        ["target-after"] = () => Person.Update(p => new Person { Name = "Moa" }).InTransaction("t-1").For(Entity("p1")),
    };

    public static readonly Feature ContextCases = new("context")
    {
        ["subject"] = () => Person.Select(p => p.Name).For(QueryContext.Get("user")),
        ["subject-set"] = () => WithUser(() => Person.Select(p => p.Name).For(QueryContext.Get("user"))),
        ["where"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend == QueryContext.Get("user")),
        ["where-set"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => p.BestFriend == QueryContext.Get("user"))),
        ["where-subject"] = () => Person.Select(p => p.Name).Where(p => p == QueryContext.Get("user")),
        ["where-set-relation"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Contains(QueryContext.Get<Person>("user"))),
        ["where-some"] = () => Person.Select(p => p.Name).Where(p => p.Friends.Any(f => f == QueryContext.Get("user"))),
        ["one-of"] = () => Person.Select(p => p.Name)
            .Where(p => new Person[] { QueryContext.Get<Person>("user"), Entity<Person>("p2") }.Contains(p.BestFriend!)),
        ["path"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => p.Name == QueryContext.Get<Person>("user").Name)),
        ["path-other-shape"] = () => WithUser(() => Article.Select(a => a.Title).Where(a => a.Author!.Name == QueryContext.Get<Person>("user").Name)),
        ["subject-after-null"] = () => Person.Select(p => p.Name).For(null).For(QueryContext.Get("user")),
        ["subject-set-after-null"] = () => WithUser(() => Person.Select(p => p.Name).For(null).For(QueryContext.Get("user"))),
        ["path-nested"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => p.Name == QueryContext.Get<Person>("user").BestFriend!.Name)),
        ["minus"] = () => Person.Select(p => p.Name).Minus(p => p == QueryContext.Get("user")),
        ["inline-filter"] = () => Person.Select(p => p.Friends.Where(f => f.BestFriend == QueryContext.Get("user")).Each().Name),
        ["update-target"] = () => Person.Update(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user")),
        ["update-target-set"] = () => WithUser(() => Person.Update(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user"))),
        ["update-value-set"] = () => WithUser(() => Person.Update(p => new Person { BestFriend = QueryContext.Get<Person>("user") }).For(Entity("p1"))),
        ["delete-set"] = () => WithUser(() => Person.Delete(QueryContext.Get("user"))),
        ["upsert-target"] = () => Person.Upsert(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user")),
        ["update-computed"] = () => WithUser(() => Person.Update(p => new Person { Name = QueryContext.Get<Person>("user").Name!.ToUpperInvariant() }).For(Entity("p1"))),
        ["update-value"] = () => Person.Update(p => new Person { BestFriend = QueryContext.Get<Person>("user") }).For(Entity("p1")),
        ["create-value"] = () => Person.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), QueryContext.Get<Person>("user") } }),
        ["add"] = () => Person.Update(p => new Person { Friends = p.Friends.Add(QueryContext.Get<Person>("user")) })
            .For(Entity("p1")),
        ["remove-set"] = () => WithUser(() => Person.Update(p => new Person { Friends = p.Friends.Remove(QueryContext.Get<Person>("user")) }).For(Entity("p1")).ToJson()),
        ["delete"] = () => Person.Delete(QueryContext.Get("user")),
        // The value changes between the call and the JSON: a target is resolved at the call, a removal when the query is written.
        ["subject-then-changed"] = () => WrittenAsP4(WithUser(() => Person.Select(p => p.Name).For(QueryContext.Get("user")))),
        ["subject-then-set"] = () => WrittenAsP4(Person.Select(p => p.Name).For(QueryContext.Get("user"))),
        ["subjects-then-changed"] = () => WrittenAsP4(WithUser(() => Person.Select(p => p.Name).ForAll(QueryContext.Get("user"), Entity("p1")))),
        ["update-target-then-changed"] = () => WrittenAsP4(WithUser(() => Person.Update(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user")))),
        ["update-target-then-set"] = () => WrittenAsP4(Person.Update(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user"))),
        ["upsert-target-then-changed"] = () => WrittenAsP4(WithUser(() => Person.Upsert(p => new Person { Hobby = "Chess" }).For(QueryContext.Get("user")))),
        ["remove-then-changed"] = () => WrittenAsP4(WithUser(() => Person.Update(p => new Person { Friends = p.Friends.Remove(QueryContext.Get<Person>("user")) }).For(Entity("p1")))),
        ["remove-then-set"] = () => WrittenAsP4(Person.Update(p => new Person { Friends = p.Friends.Remove(QueryContext.Get<Person>("user")) }).For(Entity("p1"))),
        ["add-set"] = () => WithUser(() => Person.Update(p => new Person { Friends = p.Friends.Add(QueryContext.Get<Person>("user")) }).For(Entity("p1"))),
        ["path-override"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => p.Name == QueryContext.Get<Employee>("user").Name)),
        ["path-argument"] = () => WithUser(() => Article.Select(a => a.Title).Where(a => a.Title.Contains(QueryContext.Get<Person>("user").Name!))),
        ["path-field"] = () => WithUser(() => Person.Select(p => new { Mine = p.Name, Theirs = QueryContext.Get<Person>("user").Name })),
        ["path-field-other-shape"] = () => WithUser(() => Article.Select(a => new { a.Title, Theirs = QueryContext.Get<Person>("user").Name })),
        ["path-size"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => p.Friends.Count > QueryContext.Get<Person>("user").Friends.Count)),
        ["path-size-first"] = () => WithUser(() => Person.Select(p => p.Name).Where(_ => QueryContext.Get<Person>("user").Friends.Count > 1)),
        ["path-size-other-shape"] = () => WithUser(() => Article.Select(a => a.Title).Where(a => a.WordCount > QueryContext.Get<Person>("user").Friends.Count)),
        ["sort"] = () => WithUser(() => Person.Select(p => p.Name).OrderBy(_ => QueryContext.Get<Person>("user").Name)),
        ["sort-computed"] = () => WithUser(() => Person.Select(p => p.Name).OrderBy(p => p.Name == QueryContext.Get<Person>("user").Name)),
        ["quantifier"] = () => WithUser(() => Person.Select(p => p.Name).Where(p => QueryContext.Get<Person>("user").Friends.Any(f => f.Name == "Moa"))),
        ["subjects-unset"] = () => Person.Select(p => p.Name).ForAll(QueryContext.Get("user"), Entity("p1")),
        ["remove-unset"] = () => Person.Update(p => new Person { Friends = p.Friends.Remove(QueryContext.Get<Person>("user")) }).For(Entity("p1")),
    };

    private static string WrittenAsP4(LinkedQuery query) => WithUser(query.ToJson, "p4");

    public static readonly Feature CountCases = new("count")
    {
        ["nobody-list"] = () => Person.Select().ForAll(Array.Empty<NodeId>()).Count(),
        ["shape"] = () => Person.Count(),
        ["where"] = () => Person.Select().Where(p => p.Name == "Semmy").Count(),
        ["to-count"] = () => Person.Select().Where(p => p.Name == "Semmy").Count(),
        ["projection-dropped"] = () => Person.Select(p => new object?[] { p.Name, p.Friends.Each().Name })
            .OrderBy(p => p.Name)
            .Where(p => p.Name == "Semmy")
            .Skip(20)
            .Take(10)
            .Count(),
        ["one-subject"] = () => Person.Select().For(Entity("p1")).Count(),
        ["subjects"] = () => Person.Select().ForAll(Entity("p1"), Entity("p2")).Count(),
        ["minus"] = () => Person.Select().Minus<Employee>().MinusHaving(p => p.Hobby).Count(),
        ["context"] = () => Person.Select().For(QueryContext.Get("user")).Count(),
        ["nobody"] = () => Person.Select().For(null).Count(),
        ["nobody-where"] = () => Person.Select().Where(p => p.Name == "Semmy").For(null).Count(),
        ["one"] = () => Person.Select().One().Count(),
        ["graphs"] = () => Person.Select().From("urn:graph:a").Count(),
        ["graphs-on-count"] = () => Person.Select().Count().From("urn:graph:a", Graphs.Default),
        ["everything"] = () => Person.Select().From("urn:graph:a")
            .Minus<Employee>()
            .Where(p => p.Name == "Moa")
            .ForAll(Entity("p1"))
            .Count(),
        ["aggregate-where"] = () => Metric.Select().Where(m => m.Scores.Max() > 10).Count(),
        ["root-shape"] = () => Shape.Count(),
        ["context-where"] = () => Person.Select().Where(p => p.BestFriend == QueryContext.Get("user")).Count(),
    };

    public static readonly Feature AskCases = new("ask")
    {
        ["nobody-list"] = () => Person.Select().ForAll(Array.Empty<NodeId>()).Exists(),
        ["by-id"] = () => Person.Exists(Entity("p1")),
        ["by-string"] = () => Person.Exists("ex:p1"),
        ["where"] = () => Person.Select().Where(p => p.Name == "Semmy").Exists(),
        ["projection-dropped"] = () => Person.Select(p => p.Friends.Each().Name)
            .OrderBy(p => p.Name)
            .For(Entity("p1"))
            .Skip(10)
            .Take(50)
            .Exists(),
        ["nobody"] = () => Person.Select().For(null).Exists(),
        ["nobody-shapeless"] = () => Shape.Select().For(null).Exists(),
        ["subjects"] = () => Person.Select().ForAll(Entity("p1"), Entity("p2")).Exists(),
        ["minus"] = () => Person.Select().Minus<Employee>().Minus(p => p.Name == "Moa").Exists(),
        ["graphs"] = () => Person.Select().From("urn:graph:a").Where(p => p.Name == "Moa").Exists(),
        ["quantifier"] = () => Person.Select().Where(p => p.Friends.Any(f => f.Name == "Moa")).Exists(),
        ["shapeless"] = () => Shape.Exists(Entity("p1")),
        ["shapeless-builder"] = () => Shape.Exists(Entity("p1")),
        ["shapeless-graphs"] = () => Shape.Exists(Entity("p1")).From("urn:graph:a", "urn:graph:b"),
        ["no-graphs"] = () => Shape.Exists(Entity("p1")).From(),
        ["context-where"] = () => Person.Select().Where(p => p.BestFriend == QueryContext.Get("user")).Exists(),
    };

    public static readonly Feature SelectMatchCases = new("select.match")
    {
        ["subselect"] = () => Person.Select(p => new { Articles = Article.Match(a => a.Author == p).Select(a => new[] { a.Title }) }),
        ["unnamed"] = () => Person.Select(p => new object?[] { p.Name, Article.Match(a => a.Author == p).Select(a => new[] { a.Title }) }),
        ["property"] = () => Person.Select(p => Article.Match(a => a.Author == p).Each().Title),
        ["nodes"] = () => Person.Select(p => new { Articles = Article.Match(a => a.Author == p) }),
        ["all"] = () => Person.Select(_ => new { Articles = Article.Match().Select(a => new[] { a.Title }) }),
        ["size"] = () => Person.Select(p => new { N = Article.Match(a => a.Author == p).Count }),
        ["size-all"] = () => Person.Select(_ => new { N = Article.Match().Count }),
        ["paging"] = () => Person.Select(p => new { Articles = Article.Match(a => a.Author == p).OrderBy(a => a.Title).Select(a => new[] { a.Title }).Take(2) }),
        ["nested"] = () => Person.Select(p => p.Friends
            .Select(f => new { Articles = Article.Match(a => a.Author == f && a.Title == p.Name).Select(a => new[] { a.Title }) })),
        ["sort"] = () => Person.Select(p => p.Name).OrderBy(p => Article.Match(a => a.Author == p).Each().Title),
        ["outside"] = () => throw Assert.Throws<QueryException>(() => Article.Match(a => a.Title == "Dikes")),
    };

    public static readonly Feature SelectSharedNodesCases = new("select.shared-nodes")
    {
        ["texts"] = () => Person.Select(p => new[] { p.Name, p.BestFriend!.Hobby.SharedAs("hobby"), p.Hobby.SharedAs("hobby") }),
        ["matches"] = () => Person.Select(p => new[] { p.Name, p.BestFriend!.Hobby.SharedAs("hobby"), p.Hobby.SharedWith(p.BestFriend.Hobby.SharedAs("hobby")) }),
        ["matches-unnamed"] = () => Person.Select(p => new[] { p.Hobby, p.Hobby.SharedWith(p.BestFriend!.Hobby) }),
        ["through-set"] = () => Person.Select(p => new object?[] { p.Name, p.Friends.Each(f => f.Hobby).SharedAs("hobby"), p.Hobby.SharedAs("hobby") }),
        ["labels"] = () => Person.Select(FieldSet.For<Person>("name").AddShared("hobby", "bestFriend.hobby", "hobby")),
        ["named"] = () => Person.Select(p => new { Theirs = p.BestFriend!.Hobby.SharedAs("hobby"), Own = p.Hobby.SharedAs("hobby") }),
        ["relations"] = () => Person.Select(p => new object?[] { p.Friends.SharedAs("mate"), p.BestFriend.SharedAs("mate") }),
        ["subselect"] = () => Person.Select(p => new object?[] { p.Friends.SharedAs("mate").Select(f => new[] { f.Name }), p.BestFriend.SharedAs("mate") }),
        ["filtered"] = () => Person.Select(p => new object?[] { p.Friends.Where(f => f.Name == "Moa").SharedAs("mate"), p.BestFriend.SharedAs("mate") }),
        ["nested"] = () => Person.Select(p => new object?[] { p.Hobby.SharedAs("hobby"), p.Friends.Select(f => new[] { f.Hobby.SharedAs("hobby") }) }),
        ["set"] = () => Person.Select(p => new object?[] { p.NickNames.SharedAs("nick"), p.Friends.Each(f => f.Name).SharedAs("nick") }),
        ["set-matches"] = () => Person.Select(p => new object?[] { p.Name.SharedAs("nick"), p.NickNames.SharedWith("nick") }),
        ["one"] = () => Person.Select(p => new[] { p.Name, p.Hobby.SharedAs("hobby") }),
        ["with-min"] = () => Person.Select(p => new
        {
            A = p.Hobby.SharedAs("hobby"),
            B = p.BestFriend!.Hobby.SharedAs("hobby"),
            First = p.Friends.Min(f => f.Name),
        }),
        ["grouped"] = () => Person.Select()
            .GroupBy(p => new { Hobby = p.Hobby.SharedAs("hobby"), Mates = p.BestFriend!.Hobby.SharedAs("hobby") })
            .Select(g => new { g.Key.Hobby, g.Key.Mates, N = g.Count() }),
        ["in-condition"] = () => Person.Select(p => p.Name).Where(p => p.Hobby.SharedAs("hobby") == "Go"),
        ["onwards"] = () => Person.Select(p => new object?[] { p.Friends.SharedAs("mate").Each().Name, p.BestFriend.SharedAs("mate") }),
        ["subject"] = () => Person.Select(p => new object?[] { p.SharedAs("me"), p.Name }),
        ["empty-name"] = () => Person.Select(p => p.Hobby.SharedAs("")),
        ["count"] = () => Person.Select(p => new[] { p.Hobby.SharedAs("hobby"), p.BestFriend!.Hobby.SharedAs("hobby") }).Count(),
        ["exists"] = () => Person.Select(p => new[] { p.Hobby.SharedAs("hobby"), p.BestFriend!.Hobby.SharedAs("hobby") }).Exists(),
    };
}

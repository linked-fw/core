using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class SelectCases
{
    public static readonly Feature SelectFieldsCases = new("select.fields")
    {
        ["none"] = () => Linked<Person>.All,
        ["literal"] = () => Linked<Person>.Select(p => p.Name),
        ["literal-array"] = () => Linked<Person>.Select(p => new object?[] { p.Name }),
        ["literals"] = () => Linked<Person>.Select(p => new object?[] { p.Hobby, p.Name, p.BirthDate, p.IsRealPerson }),
        ["literal-set"] = () => Linked<Person>.Select(p => p.NickNames),
        ["relation"] = () => Linked<Person>.Select(p => p.BestFriend),
        ["relation-set"] = () => Linked<Person>.Select(p => p.Friends),
        ["nested"] = () => Linked<Person>.Select(p => p.BestFriend!.Name),
        ["nested-set"] = () => Linked<Person>.Select(p => p.Friends.Each().Name),
        ["deep"] = () => Linked<Person>.Select(p => p.Friends.Each().BestFriend!.BestFriend!.Name),
        ["mixed"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Friends, p.BestFriend!.Name, p.Friends.Each().Friends.Each().Name }),
        ["same-relation"] = () => Linked<Person>.Select(p => new object?[] { p.BestFriend!.Name, p.BestFriend!.Hobby }),
        ["duplicate"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Name }),
        ["subject"] = () => Linked<Person>.Select(p => new object?[] { p, p.Name }),
        ["every-datatype"] = () => Linked<Metric>.Select(m => new object?[] { m.Score, m.Rating, m.Views, m.Count, m.JoinedOn, m.Scores }),
        ["complex-paths"] = () => Linked<PathNodeShape>.Select(n => new object?[] { n.FriendName, n.Contact, n.KnownByName, n.ReportNames, n.KnowsChainNames, n.MaybeKnownNames }),
        ["path-forms"] = () => Linked<Route>.Select(r => new object?[] { r.Iri, r.Prefixed, r.Sequence, r.Alternative, r.Previous.Each().Iri, r.ZeroOrMore, r.Negated.Each().Previous, r.Grouped, r.Bracketed }),
        ["list"] = () => Linked<Article>.Select(a => new object?[] { a.Keywords, a.Contributors, a.References }),
        ["list-nested"] = () => Linked<Article>.Select(a => a.Related.Each().Keywords),
        ["inherited"] = () => Linked<PressReleaseShape>.Select(r => new object?[] { r.Title, r.Code, r.Contacts, r.Author!.Name }),
        ["root-shape-properties"] = () => Linked<Person>.Select("label", "type"),
        ["empty-list"] = () => Linked<Person>.Select(_ => Array.Empty<object>()),
    };

    public static readonly Feature SelectObjectCases = new("select.object")
    {
        ["names"] = () => Linked<Person>.Select(p => new { Title = p.Name, Pastime = p.Hobby }),
        ["same-name"] = () => Linked<Person>.Select(p => new { p.Name }),
        ["nested"] = () => Linked<Person>.Select(p => new { FriendName = p.BestFriend!.Name, Names = p.Friends.Each().Name }),
        ["relation"] = () => Linked<Person>.Select(p => new { Friend = p.BestFriend, All = p.Friends }),
        ["subject"] = () => Linked<Person>.Select(p => new { Person = p, p.Name }),
        ["key-order"] = () => Linked<Person>.Select(p => new { Z = p.Name, A = p.Hobby, M = p.BirthDate }),
        ["unusual-keys"] = () => Linked<Person>.Select(p => new Dictionary<string, object?>
        {
            { "first name", p.Name },
            { "größe", p.Hobby },
            { "a.b", p.BirthDate },
            { "\"q\"", p.IsRealPerson },
        }),
    };

    public static readonly Feature SelectSubselectCases = new("select.subselect")
    {
        ["one"] = () => Linked<Person>.Select(p => p.Friends.Select(f => f.Name)),
        ["list"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Hobby })),
        ["single-valued"] = () => Linked<Person>.Select(p => p.BestFriend!.Select(f => new object?[] { f.Name, f.Hobby })),
        ["object"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, Pastime = f.Hobby })),
        ["named"] = () => Linked<Person>.Select(p => new { Circle = p.Friends.Select(f => new { f.Name }) }),
        ["nested"] = () => Linked<Person>.Select(p => p.Friends.Select(f => f.BestFriend!.Select(b => b.Friends.Select(x => new { x.Name, x.Hobby })))),
        ["siblings"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Friends.Select(f => new { f.Name }), p.BestFriend!.Select(f => new object?[] { f.Hobby }) }),
        ["nested-path-inside"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.BestFriend!.Name, f.Pets })),
        ["after-path"] = () => Linked<Person>.Select(p => p.BestFriend!.Friends.Select(f => new object?[] { f.Name })),
        ["empty"] = () => Linked<Person>.Select(p => p.Friends.Select(_ => Array.Empty<object>())),
        ["absent-items"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name, null, null, f.Hobby })),
        ["member-itself"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { Friend = f, f.Name })),
        ["across-packages"] = () => Linked<Article>.Select(a => a.Author!.Select(p => new object?[] { p.Name, p.BestFriend!.Name })),
        ["subclass"] = () => Linked<Employee>.Select(e => e.BestFriend!.Select(b => new { b.Name, Dept = b.Department })),
    };

    public static readonly Feature SelectClassRelationCases = new("select.class-relation")
    {
        ["relation"] = () => Linked<Article>.Select(a => new object?[] { a.Topics, a.MainTopic }),
        ["root-properties"] = () => Linked<Article>.Select(a => new object?[] { a.Topics.Each().Get<string>("label"), a.MainTopic!.Get<string>("label") }),
        ["path"] = () => Linked<Article>.Select(a => a.Topics.OfType<Topic>().Each().Name),
        ["path-single"] = () => Linked<Article>.Select(a => ((Topic)a.MainTopic!).Name),
        ["subselect"] = () => Linked<Article>.Select(a => a.Topics.OfType<Topic>().Select(t => new object?[] { t.Name })),
        ["subselect-root"] = () => Linked<Article>.Select(a => a.Topics.Select(t => new object?[] { t.Get<string>("label") })),
        ["filter"] = () => Linked<Article>.Select(a => a.Topics.OfType<Topic>().Where(t => t.Name == "Birds").Each().Name),
        ["quantifier"] = () => Linked<Article>.Select(a => a.Title).Where(a => a.Topics.OfType<Topic>().Any(t => t.Name == "Birds")),
        ["nested-quantifier"] = () => Linked<Article>.Select(a => a.Title)
            .Where(a => a.Topics.OfType<Topic>().Any(t => t.Broader.All(b => b.Name == "Nature"))),
        ["equals"] = () => Linked<Article>.Select(a => a.Title).Where(a => a.Topics.Contains(Node.Ref(Field("Topic1")))),
        ["sort"] = () => Linked<Article>.Select(a => a.Title).OrderBy(a => a.Topics.OfType<Topic>().Each().Name),
        ["own-property"] = () => Linked<Article>.Select(a => a.Topics.Each().Get<string>("name")),
    };

    public static readonly Feature SelectAllCases = new("select.all")
    {
        ["shape"] = () => Linked<Person>.SelectAll(),
        ["subclass"] = () => Linked<Employee>.SelectAll(),
        ["three-levels"] = () => Linked<PressReleaseShape>.SelectAll(),
        ["builder"] = () => Linked<Metric>.SelectAll(),
        ["relation"] = () => Linked<Person>.Select(p => p.BestFriend.SelectAll()),
        ["relation-set"] = () => Linked<Person>.Select(p => p.Friends.SelectAll()),
        ["cast"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().SelectAll()),
        ["filtered"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").SelectAll()),
        ["no-properties"] = () => Linked<Part>.SelectAll(),
    };

    public static readonly Feature SelectInlineFilterCases = new("select.inline-filter")
    {
        ["relation"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa")),
        ["then-path"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Name),
        ["second-segment"] = () => Linked<Person>.Select(p => p.BestFriend!.Friends.Where(f => f.Name == "Moa").Each().Hobby),
        ["first-of-three"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().BestFriend!.Hobby),
        ["subselect"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Hobby == "Chess").Select(f => new object?[] { f.Name, f.Hobby })),
        ["nested-subselects"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").Select(f => new object?[] { f.Name, f.Friends.Where(g => g.Name == "Jinx").Select(g => new { g.Hobby }) })),
        ["named"] = () => Linked<Person>.Select(p => new { Moas = p.Friends.Where(f => f.Name == "Moa") }),
        ["and"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa" && f.Hobby == "Jogging")),
        ["expression"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name!.Length > 3).Each().Name),
        ["quantifier"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Friends.Any(g => g.Name == "Moa")).Each().Name),
        ["literal"] = () => Linked<Person>.Select(p => Expr.Where(p.Hobby, h => h == "Jogging")),
        ["literal-nested"] = () => Linked<Person>.Select(p => Expr.Where(p.BestFriend!.Hobby, h => h == "Jogging")),
        ["member-itself"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f == Entity("p2")).Each().Name),
        ["member-one-of"] = () => Linked<Person>.Select(p => p.Friends.Where(f => new Person[] { Entity<Person>("p2"), Entity<Person>("p3") }.Contains(f)).Each().Name),
        ["count"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Hobby == "Chess").Count()),
        ["twice"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Friends.Where(f => f.Name == "Jinx")),
    };

    public static readonly Feature SelectSizeCases = new("select.size")
    {
        ["relation"] = () => Linked<Person>.Select(p => p.Friends.Count),
        ["literal"] = () => Linked<Person>.Select(p => p.NickNames.Count),
        ["nested"] = () => Linked<Person>.Select(p => p.Friends.Each().Friends.Count),
        ["named"] = () => Linked<Person>.Select(p => new { NumFriends = p.Friends.Count }),
        ["subselect"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, NumFriends = f.Friends.Count })),
        ["two"] = () => Linked<Person>.Select(p => new { Friends = p.Friends.Count, Nicks = p.NickNames.Count }),
        ["label"] = () => Linked<Person>.Select(p => p.Friends.Count),
    };

    public static readonly Feature SelectNestedPagingCases = new("select.nested-paging")
    {
        ["limit"] = () => Linked<Person>.Select(p => p.Friends.Select(f => f.Name).Take(3)),
        ["limit-offset"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name }).Skip(6).Take(3)),
        ["order-label"] = () => Linked<Person>.Select(p => p.Friends.OrderBy(f => f.Name).Select(f => f.Name)),
        ["order-direction"] = () => Linked<Person>.Select(p => p.Friends.OrderByDescending(f => f.Hobby).Select(f => f.Name)),
        ["order-list"] = () => Linked<Person>.Select(p => p.Friends.OrderByDescending(f => f.Hobby).ThenByDescending(f => f.Name).Select(f => f.Name)),
        ["order-callback"] = () => Linked<Person>.Select(p => p.Friends.OrderByDescending(f => f.BirthDate).Select(f => f.Name)),
        ["order-callback-list"] = () => Linked<Person>.Select(p => p.Friends.OrderBy(f => f.Hobby).ThenBy(f => f.Name).Select(f => f.Name)),
        ["everything"] = () => Linked<Person>.Select(p => new
        {
            Top = p.Friends
                .Where(f => f.Hobby == "Chess")
                .OrderByDescending(f => f.Name)
                .Skip(10)
                .Take(5)
                .Select(f => new { f.Name, Friends = f.Friends.Count }),
        }),
        ["two-levels"] = () => Linked<Person>.Select(p => p.Friends
            .Take(4)
            .Select(f => new object?[] { f.Name, f.Friends.OrderBy(g => g.Name).Take(2).Select(g => g.Name) })),
        ["zero"] = () => Linked<Person>.Select(p => p.Friends.Select(f => f.Name).Take(0)),
    };

    public static readonly Feature SelectCastCases = new("select.cast")
    {
        ["set"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Each().GuardDogLevel),
        ["single"] = () => Linked<Person>.Select(p => ((Dog)p.FirstPet!).GuardDogLevel),
        ["inherited-property"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Each().BestFriend),
        ["alone"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>()),
        ["nested"] = () => Linked<Person>.Select(p => ((Dog)p.BestFriend!.FirstPet!).GuardDogLevel),
        ["to-employee"] = () => Linked<Person>.Select(p => p.Friends.OfType<Employee>().Each().Department),
        ["deeper-shape"] = () => Linked<Article>.Select(a => a.Related.OfType<PressReleaseShape>().Each().Contacts),
        ["unrelated-base"] = () => Linked<Article>.Select(a => ((Topic)a.License!).Name),
        ["subselect"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Select(d => new object?[] { d.GuardDogLevel, d.BestFriend })),
        ["subselect-named"] = () => Linked<Person>.Select(p => new { Dogs = p.Pets.OfType<Dog>().Select(d => new { Level = d.GuardDogLevel }) }),
        ["filter"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 2).Each().GuardDogLevel),
        ["filter-then-subselect"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 2).Select(d => new object?[] { d.GuardDogLevel })),
        ["two-casts"] = () => Linked<Person>.Select(p => ((Dog)((Employee)p.BestFriend!).FirstPet!).GuardDogLevel),
        ["declaring-shape"] = () => Linked<Notice>.Select(n => n.Entries.OfType<PressReleaseShape>().Each().Status),
        ["subselect-empty"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Select(d => new { })),
        ["subselect-empty-limit"] = () => Linked<Person>.Select(p => p.Pets.OfType<Dog>().Take(2).Select(d => new { })),
    };

    public static readonly Feature SelectTypeCases = new("select.type")
    {
        ["subject"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Types() }),
        ["named"] = () => Linked<Person>.Select(p => new { Kind = p.Types() }),
        ["nested"] = () => Linked<Person>.Select(p => new object?[] { p.BestFriend!.Types(), p.Friends.Each().Types() }),
        ["subselect"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Types() })),
        ["label"] = () => Linked<Person>.Select("name", "$type"),
        ["where"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Types().Contains(Node.Ref(Field("Topic")))),
        ["where-both"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Types().Contains(Node.Ref(Field("A"))) && p.Types().Contains(Node.Ref(Field("B")))),
        ["where-not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Types().Contains(Node.Ref(Field("Topic")))),
        ["where-some"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Types().Any(t => new Shape[] { Node.Ref(Field("A")), Node.Ref(Field("B")) }.Contains(t))),
        ["where-none"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Types().Any(t => t == Node.Ref(Field("Topic")))),
        ["where-nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Each().Types().Contains(Node.Ref(Field("Topic")))),
        ["where-in-quantifier"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => p.Friends.Any(f => f.Types().Contains(Node.Ref(Field("Topic"))) && f.Name == "Moa")),
        ["sort"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.BestFriend!.Types()),
    };

    public static readonly Feature SelectPreloadCases = new("select.preload")
    {
        ["field"] = () => Linked<Person>.Select(p => new object?[] { p.Hobby, p.BestFriend.PreloadFor(PersonCard) }),
        ["field-set"] = () => Linked<Person>.Select(p => p.Friends.PreloadFor(PersonCard)),
        ["fieldset-component"] = () => Linked<Person>.Select(p => p.BestFriend.PreloadFor(FieldSet.For<Person>("name", "hobby"))),
        ["builder"] = () => Linked<Person>.Select(p => new object?[] { p.Name }).Preload(p => p.BestFriend, PersonCard),
        ["builder-two"] = () => Linked<Person>.All.Preload(p => p.Friends, PersonCard).Preload(p => p.BestFriend, PersonCard).Select("name"),
        ["builder-alone"] = () => Linked<Person>.All.Preload(p => p.BestFriend, PersonCard),
        ["field-min"] = () => Linked<Person>.Select(p => p.BestFriend.PreloadFor(Linked<Person>.Select(f => new { First = f.NickNames.Min() }))),
    };

    public static readonly Feature SelectTargetCases = new("select.target")
    {
        ["reference"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")),
        ["string"] = () => Linked<Person>.Select(p => p.Name).For("https://data.example.org/p1"),
        ["prefixed"] = () => Linked<Person>.Select(p => p.Name).For("ex:p1"),
        ["scheme"] = () => Linked<Person>.Select(p => p.Name).For("urn:person:p1"),
        ["reference-not-expanded"] = () => Linked<Person>.Select(p => p.Name).For(Node.Ref("ex:p1")),
        ["null"] = () => Linked<Person>.Select(p => p.Name).For(null),
        ["several"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1"), Entity("p2")),
        ["several-strings"] = () => Linked<Person>.Select(p => p.Name).ForAll("ex:p1", Entity("p2")),
        ["several-none"] = () => Linked<Person>.Select(p => p.Name).ForAll(),
        ["all-after-one"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")).ForAll(),
        ["one-after-several"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1")).For(Entity("p2")),
        ["after-null"] = () => Linked<Person>.Select(p => p.Name).For(null).For(Entity("p1")),
        ["one"] = () => Linked<Person>.Select(p => p.Name).One(),
        ["one-filtered"] = () => Linked<Person>.Select(p => p.Name).Where(p => p == Entity("p1")).One(),
        ["one-after-limit"] = () => Linked<Person>.Select(p => p.Name).Take(5).One(),
        ["unknown-prefix"] = () => Linked<Person>.Select(p => p.Name).For("nope:p1"),
        ["no-iri"] = () => Linked<Person>.Select(p => p.Name).For("p1"),
        ["null-after-one"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")).For(null),
        ["null-after-several"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1")).For(null),
        ["several-after-null"] = () => Linked<Person>.Select(p => p.Name).For(null).ForAll(Entity("p1")),
        ["all-after-null"] = () => Linked<Person>.Select(p => p.Name).For(null).ForAll(),
        ["one-after-one"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")).For(Entity("p2")),
        ["several-after-one"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")).ForAll(Entity("p2")),
        ["several-after-several"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1")).ForAll(Entity("p2")),
        ["all-after-several"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1")).ForAll(),
        ["none-after-one"] = () => Linked<Person>.Select(p => p.Name).For(Entity("p1")).ForAll(Array.Empty<NodeId>()),
        ["several-repeated"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1"), Entity("p1")),
        ["several-after-first"] = () => Linked<Person>.Select(p => p.Name).One().ForAll(Entity("p1"), Entity("p2")),
        ["limit-after-one"] = () => Linked<Person>.Select(p => p.Name).One().Take(5),
        ["all-after-first"] = () => Linked<Person>.Select(p => p.Name).Take(5).One().ForAll(),
        ["several-first"] = () => Linked<Person>.Select(p => p.Name).ForAll(Entity("p1"), Entity("p2")).One(),
        ["for-after-limit"] = () => Linked<Person>.Select(p => p.Name).Take(5).For(Entity("p1")),
    };

    public static readonly Feature SelectPagingCases = new("select.paging")
    {
        ["limit"] = () => Linked<Person>.Select(p => p.Name).Take(10),
        ["offset"] = () => Linked<Person>.Select(p => p.Name).Skip(20),
        ["both"] = () => Linked<Person>.Select(p => p.Name).Skip(20).Take(10),
        ["zero"] = () => Linked<Person>.Select(p => p.Name).Skip(0).Take(0),
        ["last-wins"] = () => Linked<Person>.Select(p => p.Name).Take(10).Take(3),
    };

    public static readonly Feature SelectSortCases = new("select.sort")
    {
        ["ascending"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Name),
        ["descending"] = () => Linked<Person>.Select(p => p.Name).OrderByDescending(p => p.Name),
        ["several"] = () => Linked<Person>.Select(p => p.Name).OrderByDescending(p => p.Hobby).ThenByDescending(p => p.Name),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.BestFriend!.Name),
        ["relation"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.BestFriend),
        ["subject"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p),
        ["subject-last"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Name).ThenBy(p => p),
        ["old-name"] = () => Linked<Person>.Select(p => p.Name).OrderByDescending(p => p.Name),
        ["expression"] = () => Linked<Person>.Select(p => p.Name).OrderByDescending(p => p.Hobby!.Length),
        ["expression-and-path"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Hobby!.ToLower()).ThenBy(p => p.Name),
        ["filtered"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Friends.Where(f => f.Name == "Anna").Each().Hobby),
        ["filtered-second"] = () => Linked<Person>.Select(p => p.Name)
            .OrderByDescending(p => p.BestFriend!.Friends.Where(f => f.Name == "Anna").Each().Hobby),
        ["filtered-and"] = () => Linked<Person>.Select(p => p.Name)
            .OrderBy(p => p.Friends.Where(f => f.Name == "Anna" && f.Hobby == "Chess").Each().BirthDate),
        ["filtered-class-relation"] = () => Linked<Article>.Select(a => a.Title)
            .OrderBy(a => a.Topics.OfType<Topic>().Where(t => t.Name == "Birds").Each().Name),
        ["filtered-cast"] = () => Linked<Person>.Select(p => p.Name)
            .OrderBy(p => p.Pets.OfType<Dog>().Where(d => d.GuardDogLevel > 1).Each().GuardDogLevel),
        ["cast"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => ((Dog)p.FirstPet!).GuardDogLevel),
        ["replaced"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Hobby).OrderBy(p => p.Name),
        ["aggregate"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => p.Friends.Count),
        ["string"] = () => Linked<Person>.Select(p => p.Name).OrderBy(_ => "name"),
        ["nothing"] = () => Linked<Person>.Select(p => p.Name).OrderBy(_ => (string?)null),
    };

    public static readonly Feature SelectMinusCases = new("select.minus")
    {
        ["shape"] = () => Linked<Person>.Select(p => p.Name).Minus<Employee>(),
        ["condition"] = () => Linked<Person>.Select(p => p.Name).Minus(p => p.Hobby == "Chess"),
        ["condition-and"] = () => Linked<Person>.Select(p => p.Name).Minus(p => p.Hobby == "Chess" && p.Name == "Moa"),
        ["condition-quantifier"] = () => Linked<Person>.Select(p => p.Name).Minus(p => p.Friends.Any(f => f.Name == "Moa")),
        ["condition-term"] = () => Linked<Person>.Select(p => p.Name).Minus(p => Expr.IsBlank(p)),
        ["property"] = () => Linked<Person>.Select(p => p.Name).MinusHaving(p => p.Hobby),
        ["properties"] = () => Linked<Person>.Select(p => p.Name).MinusHaving(p => new object?[] { p.Hobby, p.NickNames }),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).MinusHaving(p => new object?[] { p.BestFriend!.Name }),
        ["nested-mixed"] = () => Linked<Person>.Select(p => p.Name)
            .MinusHaving(p => new object?[] { p.Hobby, p.BestFriend!.Friends.Each().Name }),
        ["relation"] = () => Linked<Person>.Select(p => p.Name).MinusHaving(p => p.Friends),
        ["inherited"] = () => Linked<Employee>.Select(e => e.Name).MinusHaving(e => new object?[] { e.Name, e.Hobby }),
        ["several"] = () => Linked<Person>.Select(p => p.Name)
            .Minus<Employee>()
            .Minus(p => p.Hobby == "Chess")
            .MinusHaving(p => p.Friends),
    };

    public static readonly Feature SelectGraphsCases = new("select.graphs")
    {
        ["one"] = () => Linked<Person>.Select(p => p.Name).From("https://data.example.org/graph/a"),
        ["several"] = () => Linked<Person>.Select(p => p.Name)
            .From("https://data.example.org/graph/b", "https://data.example.org/graph/a", "https://data.example.org/graph/b"),
        ["portable"] = () => Linked<Person>.Select(p => p.Name)
            .From(Graphs.Default, Graphs.Union, Graphs.AllOntologies, Graphs.AllShapes, Graphs.Registry),
        ["urn"] = () => Linked<Person>.Select(p => p.Name).From("urn:graph:a"),
        ["last"] = () => Linked<Person>.Select(p => p.Name)
            .From("urn:graph:a")
            .Where(p => p.Name == "Moa")
            .OrderBy(p => p.Name)
            .Take(1),
        ["replaced"] = () => Linked<Person>.Select(p => p.Name).From("urn:graph:a").From("urn:graph:b"),
        ["empty"] = () => Linked<Person>.Select(p => p.Name).From(),
        ["relative"] = () => Linked<Person>.Select(p => p.Name).From("graph/a"),
        ["spaces"] = () => Linked<Person>.Select(p => p.Name).From("https://data.example.org/graph a"),
    };

    public static readonly Feature SelectBuilderCases = new("select.builder")
    {
        ["labels"] = () => Linked<Person>.Select("name", "friends"),
        ["shape-iri"] = () => Shapes.Open("https://linked.cm/shape/core/Person").Select("name"),
        ["iri-callback"] = () => Shapes.Open("https://linked.cm/shape/core/Person")
            .Select(p => p.Get<string>("name"))
            .Where(p => p.Get<string>("name") == "Moa"),
        ["fieldset"] = () => Linked<Person>.Select(FieldSet.For<Person>("name", "friends.name")),
        ["replaced"] = () => Linked<Person>.Select(p => p.Name).Select(p => p.Hobby),
        ["where-replaced"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Hobby == "Chess"),
        ["everything"] = () => Linked<Person>.Select(p => p.Name)
            .From("urn:graph:a")
            .Minus<Employee>()
            .OrderBy(p => p.Name)
            .Where(p => p.Hobby == "Chess")
            .ForAll(Entity("p1"), Entity("p2"))
            .Skip(5)
            .Take(10),
        ["unknown-shape"] = () => Shapes.Open("https://example.org/shape/Unknown").Select("name"),
        ["unknown-label"] = () => Linked<Person>.Select("nope"),
        ["unknown-property"] = () => Linked<Person>.Select(p => p.Get<string>("nope")),
        ["unknown-nested"] = () => Linked<Person>.Select(p => p.BestFriend.Get<string>("nope")),
    };

    public static readonly Feature SelectCombinationsCases = new("select.combinations")
    {
        ["subselect-three"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Hobby, f.BirthDate })),
        ["subselect-single-three"] = () => Linked<Person>.Select(p => p.BestFriend!.Select(bf => new object?[] { bf.Name, bf.Hobby, bf.IsRealPerson })),
        ["path-and-subselect"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Friends.Select(f => new { f.Name, f.Hobby }) }),
        ["two-subselects"] = () => Linked<Person>.Select(p => new object?[] { p.Friends.Select(f => new { f.Name }), p.BestFriend!.Select(bf => new { bf.Hobby }) }),
        ["subselect-one"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, f.Hobby })).Where(p => p == Entity("p1")).One(),
        ["minus-chain"] = () => Linked<Person>.Select(p => p.Name).Minus<Employee>().Minus(p => p.Hobby == "Chess"),
        ["minus-mixed"] = () => Linked<Person>.Select(p => p.Name).MinusHaving(p => new object?[] { p.Hobby, p.BestFriend!.Name }),
        ["computed-named"] = () => Linked<Person>.Select(p => new { NameLen = p.Name!.Length }),
        ["computed-nested"] = () => Linked<Person>.Select(p => p.BestFriend!.Name!.ToUpper()),
        ["computed-in-list"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Name!.Length }),
        ["named-where-computed"] = () => Linked<Person>.Select(p => new { p.Name }).Where(p => p.Name!.Length > 5),
        ["named-where-arithmetic"] = () => Linked<Person>.Select(p => new { p.Name }).Where(p => p.Name!.Length + 10 < 100),
        ["named-where-range"] = () => Linked<Person>.Select(p => new { p.Name }).Where(p => p.Name!.Length > 5 && p.Name!.Length < 20),
        ["named-where-mixed"] = () => Linked<Person>.Select(p => new { p.Name }).Where(p => p.Name == "Bob" && p.Name!.Length > 3),
        ["named-where-nested"] = () => Linked<Person>.Select(p => new { p.Name }).Where(p => p.BestFriend!.Name!.Length > 3),
        ["computed-field-and-where"] = () => Linked<Person>.Select(p => new { p.Name, NameLen = p.Name!.Length }).Where(p => p.Name!.Length > 2),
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
        ["equals"] = () => Linked<Article>.Select(a => a.Title).Where(a => a.Keywords!.Contains("x")),
        ["one-of"] = () => Linked<Article>.Select(a => a.Title).Where(a => new object[] { "x" }.Contains(a.Keywords!)),
        ["count-distinct"] = () => Linked<Article>.Select(a => Expr.CountDistinct(a.Contributors)),
        ["select"] = () => Linked<Article>.Select(a => a.Contributors!.Select(c => c.Id)),
        ["where"] = () => Linked<Article>.Select(a => a.Contributors!.Where(c => Expr.IsIri(c))),
        ["as"] = () => Linked<Article>.Select(a => a.Contributors!.OfType<Person>()),
    };

    public static readonly Feature TransactionsCases = new("transactions")
    {
        ["select"] = () => Linked<Person>.Select(p => p.Name).From("urn:graph:a").InTransaction("t-1"),
        ["create"] = () => Linked<Person>.Create(() => new Person { Name = "Moa" }).InTransaction("t-1"),
        ["update"] = () => Linked<Person>.Update(p => new Person { Name = "Moa" }).For(Entity("p1")).InTransaction("t-1"),
        ["delete"] = () => Linked<Person>.Delete(Entity("p1")).InTransaction("t-1"),
        ["count"] = () => Linked<Person>.All.Count().InTransaction("t-1"),
        ["same-again"] = () => Linked<Person>.Select(p => p.Name).InTransaction("t-1").InTransaction("t-1"),
        ["other-id"] = () => Linked<Person>.Select(p => p.Name).InTransaction("t-1").InTransaction("t-2"),
        ["empty-id"] = () => Linked<Person>.Select(p => p.Name).InTransaction(""),
    };

    public static readonly Feature ContextCases = new("context")
    {
        ["subject"] = () => Linked<Person>.Select(p => p.Name).For(Node.Context("user")),
        ["subject-set"] = () => WithUser(() => Linked<Person>.Select(p => p.Name).For(Node.Context("user"))),
        ["where"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend == Node.Context("user")),
        ["where-set"] = () => WithUser(() => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend == Node.Context("user"))),
        ["where-subject"] = () => Linked<Person>.Select(p => p.Name).Where(p => p == Node.Context("user")),
        ["where-set-relation"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Contains(Node.Context<Person>("user"))),
        ["where-some"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Friends.Any(f => f == Node.Context("user"))),
        ["one-of"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => new Person[] { Node.Context<Person>("user"), Entity<Person>("p2") }.Contains(p.BestFriend!)),
        ["path"] = () => WithUser(() => Linked<Person>.Select(p => p.Name).Where(p => p.Name == Node.Context<Person>("user").Name)),
        ["path-other-shape"] = () => WithUser(() => Linked<Article>.Select(a => a.Title).Where(a => a.Author!.Name == Node.Context<Person>("user").Name)),
        ["subject-after-null"] = () => Linked<Person>.Select(p => p.Name).For(null).For(Node.Context("user")),
        ["subject-set-after-null"] = () => WithUser(() => Linked<Person>.Select(p => p.Name).For(null).For(Node.Context("user"))),
        ["path-nested"] = () => WithUser(() => Linked<Person>.Select(p => p.Name).Where(p => p.Name == Node.Context<Person>("user").BestFriend!.Name)),
        ["minus"] = () => Linked<Person>.Select(p => p.Name).Minus(p => p == Node.Context("user")),
        ["inline-filter"] = () => Linked<Person>.Select(p => p.Friends.Where(f => f.BestFriend == Node.Context("user")).Each().Name),
        ["update-target"] = () => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Node.Context("user")),
        ["update-target-set"] = () => WithUser(() => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Node.Context("user"))),
        ["update-value-set"] = () => WithUser(() => Linked<Person>.Update(p => new Person { BestFriend = Node.Context<Person>("user") }).For(Entity("p1"))),
        ["delete-set"] = () => WithUser(() => Linked<Person>.Delete(Node.Context("user"))),
        ["upsert-target"] = () => Linked<Person>.Upsert(p => new Person { Hobby = "Chess" }).For(Node.Context("user")),
        ["update-value"] = () => Linked<Person>.Update(p => new Person { BestFriend = Node.Context<Person>("user") }).For(Entity("p1")),
        ["create-value"] = () => Linked<Person>.Create(() => new Person { Friends = new Person[] { Entity<Person>("p2"), Node.Context<Person>("user") } }),
        ["add"] = () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(Node.Context<Person>("user")) })
            .For(Entity("p1")),
        ["remove-set"] = () => WithUser(() => Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Node.Context<Person>("user")) }).For(Entity("p1")).ToJson()),
        ["delete"] = () => Linked<Person>.Delete(Node.Context("user")),
        // The value changes between the call and the JSON: a target is resolved at the call, a removal when the query is written.
        ["subject-then-changed"] = () => WrittenAsP4(WithUser(() => Linked<Person>.Select(p => p.Name).For(Node.Context("user")))),
        ["subject-then-set"] = () => WrittenAsP4(Linked<Person>.Select(p => p.Name).For(Node.Context("user"))),
        ["subjects-then-changed"] = () => WrittenAsP4(WithUser(() => Linked<Person>.Select(p => p.Name).ForAll(Node.Context("user"), Entity("p1")))),
        ["update-target-then-changed"] = () => WrittenAsP4(WithUser(() => Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Node.Context("user")))),
        ["update-target-then-set"] = () => WrittenAsP4(Linked<Person>.Update(p => new Person { Hobby = "Chess" }).For(Node.Context("user"))),
        ["upsert-target-then-changed"] = () => WrittenAsP4(WithUser(() => Linked<Person>.Upsert(p => new Person { Hobby = "Chess" }).For(Node.Context("user")))),
        ["remove-then-changed"] = () => WrittenAsP4(WithUser(() => Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Node.Context<Person>("user")) }).For(Entity("p1")))),
        ["remove-then-set"] = () => WrittenAsP4(Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Node.Context<Person>("user")) }).For(Entity("p1"))),
        ["add-set"] = () => WithUser(() => Linked<Person>.Update(p => new Person { Friends = p.Friends.Add(Node.Context<Person>("user")) }).For(Entity("p1"))),
    };

    private static string WrittenAsP4(LinkedQuery query) => WithUser(query.ToJson, "p4");

    public static readonly Feature CountCases = new("count")
    {
        ["shape"] = () => Linked<Person>.Count(),
        ["where"] = () => Linked<Person>.Where(p => p.Name == "Semmy").Count(),
        ["to-count"] = () => Linked<Person>.Where(p => p.Name == "Semmy").Count(),
        ["projection-dropped"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Friends.Each().Name })
            .OrderBy(p => p.Name)
            .Where(p => p.Name == "Semmy")
            .Skip(20)
            .Take(10)
            .Count(),
        ["one-subject"] = () => Linked<Person>.All.For(Entity("p1")).Count(),
        ["subjects"] = () => Linked<Person>.All.ForAll(Entity("p1"), Entity("p2")).Count(),
        ["minus"] = () => Linked<Person>.All.Minus<Employee>().MinusHaving(p => p.Hobby).Count(),
        ["context"] = () => Linked<Person>.All.For(Node.Context("user")).Count(),
        ["nobody"] = () => Linked<Person>.All.For(null).Count(),
        ["one"] = () => Linked<Person>.All.One().Count(),
        ["graphs"] = () => Linked<Person>.All.From("urn:graph:a").Count(),
        ["graphs-on-count"] = () => Linked<Person>.All.Count().From("urn:graph:a", Graphs.Default),
        ["everything"] = () => Linked<Person>.All.From("urn:graph:a")
            .Minus<Employee>()
            .Where(p => p.Name == "Moa")
            .ForAll(Entity("p1"))
            .Count(),
        ["aggregate-where"] = () => Linked<Metric>.Where(m => m.Scores.Max() > 10).Count(),
        ["root-shape"] = () => Linked<Shape>.Count(),
    };

    public static readonly Feature AskCases = new("ask")
    {
        ["by-id"] = () => Linked<Person>.Exists(Entity("p1")),
        ["by-string"] = () => Linked<Person>.Exists("ex:p1"),
        ["where"] = () => Linked<Person>.Where(p => p.Name == "Semmy").Exists(),
        ["projection-dropped"] = () => Linked<Person>.Select(p => p.Friends.Each().Name)
            .OrderBy(p => p.Name)
            .For(Entity("p1"))
            .Skip(10)
            .Take(50)
            .Exists(),
        ["subjects"] = () => Linked<Person>.All.ForAll(Entity("p1"), Entity("p2")).Exists(),
        ["minus"] = () => Linked<Person>.All.Minus<Employee>().Minus(p => p.Name == "Moa").Exists(),
        ["graphs"] = () => Linked<Person>.All.From("urn:graph:a").Where(p => p.Name == "Moa").Exists(),
        ["quantifier"] = () => Linked<Person>.Where(p => p.Friends.Any(f => f.Name == "Moa")).Exists(),
        ["shapeless"] = () => Node.Exists(Entity("p1")),
        ["shapeless-builder"] = () => Node.Exists(Entity("p1")),
        ["shapeless-graphs"] = () => Node.Exists(Entity("p1")).From("urn:graph:a", "urn:graph:b"),
        ["no-graphs"] = () => Node.Exists(Entity("p1")).From(),
    };
}

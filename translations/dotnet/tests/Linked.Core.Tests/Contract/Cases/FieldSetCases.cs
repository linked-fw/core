using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class FieldSetCases
{
    public static readonly Feature FieldsetCases = new("fieldset")
    {
        ["labels"] = () => FieldSet.For<Person>("name", "friends"),
        ["callback"] = () => FieldSet.For<Person>(p => new object?[] { p.Name, p.Friends.Each().Name }),
        ["shape-iri"] = () => FieldSet.For("https://linked.cm/shape/core/Person", "name"),
        ["dotted"] = () => FieldSet.For<Person>("name", "friends.name", "bestFriend.friends.hobby"),
        ["nested-object"] = () => FieldSet.For<Person>().Under("friends", "name", "hobby"),
        ["nested-fieldset"] = () => FieldSet.For<Person>().Under("bestFriend", FieldSet.For<Person>("name", "hobby")),
        ["fieldset-in-list"] = () => FieldSet.For<Person>().Add(FieldSet.For<Person>("name")).Add("hobby"),
        ["path-object"] = () => FieldSet.For<Person>(FieldSet.For<Person>("bestFriend.name").Paths[0], "hobby"),
        ["type"] = () => FieldSet.For<Person>("name", "$type", "bestFriend.$type"),
        ["subselect"] = () => FieldSet.For<Person>(p => new { Friends = p.Friends.Select(f => new[] { f.Name }) }),
        ["computed"] = () => FieldSet.For<Person>(p => new { Len = p.Name!.Length }),
        ["cast"] = () => FieldSet.For<Person>(p => new object?[] { p.Pets.OfType<Dog>().Each().GuardDogLevel }),
        ["unknown-label"] = () => FieldSet.For<Person>("nope"),
        ["unknown-nested"] = () => FieldSet.For<Person>("friends.nope"),
        ["through-literal"] = () => FieldSet.For<Person>("name.length"),
        ["unknown-shape"] = () => FieldSet.For("https://example.org/shape/Unknown", "name"),
    };

    public static readonly Feature FieldsetAllCases = new("fieldset.all")
    {
        ["all"] = () => FieldSet.All<Person>(),
        ["subclass"] = () => FieldSet.All<Employee>(),
        ["depth-one"] = () => FieldSet.All<Person>(depth: 1),
        ["depth-two"] = () => FieldSet.All<Article>(depth: 2),
        ["depth-self"] = () => FieldSet.All<Pet>(depth: 3),
        ["depth-zero"] = () => FieldSet.All<Person>(depth: 0),
    };

    public static readonly Feature FieldsetComposeCases = new("fieldset.compose")
    {
        ["add"] = () => FieldSet.For<Person>("name").Add("hobby", "name", "friends.name"),
        ["remove"] = () => FieldSet.For<Person>("name", "hobby", "friends").Remove("hobby"),
        ["remove-nested"] = () => FieldSet.For<Person>("name", "friends.name", "hobby").Remove("name"),
        ["pick"] = () => FieldSet.For<Person>("name", "hobby", "friends").Pick("friends", "name"),
        ["set"] = () => FieldSet.For<Person>("name", "hobby").Set("friends"),
        ["select"] = () => FieldSet.For<Person>("name", "hobby").Set("birthDate"),
        ["merge"] = () => FieldSet.Merge(FieldSet.For<Person>("name", "hobby"), FieldSet.For<Person>("hobby", "friends.name"), FieldSet.For<Person>("name")),
        ["merge-computed"] = () => FieldSet.Merge(FieldSet.For<Person>(p => new { Upper = p.Name!.ToUpper() }), FieldSet.For<Person>(p => new { Lower = p.Name!.ToLower() })),
        ["merge-computed-same"] = () => FieldSet.Merge(FieldSet.For<Person>(p => new { Upper = p.Name!.ToUpper() }), FieldSet.For<Person>(p => new { Upper = p.Name!.ToUpper() })),
        ["merge-filtered"] = () => FieldSet.Merge(FieldSet.For<Person>(p => new[] { p.Friends.Where(f => f.Name == "Moa").Each().Name }), FieldSet.For<Person>("friends.name")),
        ["merge-named"] = () => FieldSet.Merge(FieldSet.For<Person>(p => new { Title = p.Name }), FieldSet.For<Person>("name")),
        ["merge-nested"] = () => FieldSet.Merge(
            FieldSet.For<Person>(p => new[] { p.Friends.Select(f => new[] { f.Name }) }), FieldSet.For<Person>(p => new[] { p.Friends.Select(f => new[] { f.Name, f.Hobby }) })),
        ["add-computed"] = () => FieldSet.For<Person>(p => new { Upper = p.Name!.ToUpper() }).Add(FieldSet.For<Person>(p => new { Lower = p.Name!.ToLower() })),
        ["add-filtered"] = () => FieldSet.For<Person>("friends.name").Add(FieldSet.For<Person>(p => new[] { p.Friends.Where(f => f.Name == "Moa").Each().Name })),
        ["shared-nodes"] = () => FieldSet.For<Person>().AddShared("hobby", "bestFriend.hobby", "hobby"),
        ["merge-aggregate"] = () => FieldSet.Merge(FieldSet.For<Person>("friends"), FieldSet.For<Person>(p => new object[] { p.Friends.Count })),
        ["in-select"] = () => Person.Select(FieldSet.For<Person>("name").Add("hobby")).Take(3),
        ["empty"] = () => FieldSet.For<Person>("name").Remove("name"),
        ["merge-none"] = () => FieldSet.Merge(),
        ["merge-shapes"] = () => FieldSet.Merge(FieldSet.For<Person>("name"), FieldSet.For<Topic>("name")),
    };
}

namespace Linked.Tests.Fixtures;

internal static class Ns
{
    public const string Types = "https://example.org/types/";
    public const string Props = "https://example.org/props/";
    public const string Field = "https://example.org/field/";
    public const string Path = "linked://pp/";
}

[Shape(Ns.Types + "Person", Package = Packages.Core)]
public class Person : Shape
{
    [Property(Ns.Props + "name")]
    public string? Name { get; set; }

    [Property(Ns.Props + "hobby")]
    public string? Hobby { get; set; }

    [Property(Ns.Props + "nickName")]
    public IReadOnlyList<string> NickNames { get; set; } = [];

    [Property(Ns.Props + "birthDate")]
    public DateTime? BirthDate { get; set; }

    [Property(Ns.Props + "isRealPerson")]
    public bool? IsRealPerson { get; set; }

    [Property(Ns.Props + "bestFriend")]
    public Person? BestFriend { get; set; }

    [Property(Ns.Props + "hasFriend")]
    public IReadOnlyList<Person> Friends { get; set; } = [];

    [Property(Ns.Props + "hasPet")]
    public IReadOnlyList<Pet> Pets { get; set; } = [];

    [Property(Ns.Props + "hasPet")]
    public Pet? FirstPet { get; set; }

    [Property(Ns.Props + "pluralTestProp")]
    public IReadOnlyList<Person> PluralTestProp { get; set; } = [];
}

[Shape(Ns.Types + "Employee", Package = Packages.Core)]
public class Employee : Person
{
    [Property(Ns.Props + "name")]
    public new string? Name { get; set; }

    [Property(Ns.Props + "bestFriend")]
    public new Employee? BestFriend { get; set; }

    [Property(Ns.Props + "employeeDepartment")]
    public string? Department { get; set; }
}

[Shape(Ns.Types + "Pet", Package = Packages.Core)]
public class Pet : Shape
{
    [Property(Ns.Props + "bestFriend")]
    public Pet? BestFriend { get; set; }
}

[Shape(Ns.Types + "Dog", Package = Packages.Core)]
public class Dog : Pet
{
    [Property(Ns.Props + "guardDogLevel")]
    public int? GuardDogLevel { get; set; }
}

[Shape(Ns.Types + "Metric", Package = Packages.Core)]
public class Metric : Shape
{
    [Property(Ns.Props + "metricScore")]
    public decimal? Score { get; set; }

    [Property(Ns.Props + "metricRating")]
    public double? Rating { get; set; }

    [Property(Ns.Props + "metricViews", Datatype = Xsd.long_)]
    public long? Views { get; set; }

    [Property(Ns.Props + "metricCount")]
    public int? Count { get; set; }

    [Property(Ns.Props + "metricJoinedOn")]
    public DateOnly? JoinedOn { get; set; }

    [Property(Ns.Props + "metricScores")]
    public IReadOnlyList<decimal> Scores { get; set; } = [];
}

[Shape(Ns.Path + "Node", Name = "PathNode", Package = Packages.Core)]
public class PathNodeShape : Shape
{
    [Property($"<{Ns.Path}knows>/<{Ns.Path}name>")]
    public string? FriendName { get; set; }

    [Property($"<{Ns.Path}email>|<{Ns.Path}phone>")]
    public IReadOnlyList<string> Contact { get; set; } = [];

    [Property($"^<{Ns.Path}knows>/<{Ns.Path}name>")]
    public string? KnownByName { get; set; }

    [Property($"<{Ns.Path}manages>+/<{Ns.Path}name>")]
    public IReadOnlyList<string> ReportNames { get; set; } = [];

    [Property($"<{Ns.Path}knows>*/<{Ns.Path}name>")]
    public IReadOnlyList<string> KnowsChainNames { get; set; } = [];

    [Property($"<{Ns.Path}knows>?/<{Ns.Path}name>")]
    public IReadOnlyList<string> MaybeKnownNames { get; set; } = [];
}

using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the declaration of a shape says without being told.</summary>
public class ShapeTests
{
    static ShapeTests() => ContractTests.Prepare();

    [Theory]
    [InlineData("name", 0, 1, Xsd.String)]
    [InlineData("required", 1, 1, Xsd.String)]
    [InlineData("count", 1, 1, Xsd.Integer)]
    [InlineData("day", 0, 1, Xsd.Date)]
    [InlineData("time", 0, 1, Xsd.Time)]
    [InlineData("moment", 0, 1, Xsd.DateTime)]
    [InlineData("tags", 0, null, Xsd.String)]
    [InlineData("url", 0, 1, Xsd.String)]
    public void Cardinality_and_datatype_come_from_the_type(string label, int least, int? most, string datatype)
    {
        var property = Shapes.Get<Everyday>().Find(label)!;
        Assert.Equal(least, property.MinCount ?? 0);
        Assert.Equal(most, property.MaxCount);
        Assert.Equal(datatype, property.Datatype ?? Xsd.String);
    }

    [Fact]
    public void Labels_are_camel_case_unless_given()
    {
        Assert.Contains("url", Shapes.Get<Everyday>().AllProperties.Select(p => p.Label));
        Assert.Contains("short-name", Shapes.Get<Everyday>().AllProperties.Select(p => p.Label));
        Assert.EndsWith("""["short-name"]}""", Linked<Everyday>.Select(e => e.ShortName).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Members_without_an_attribute_are_the_programs_own()
    {
        Assert.Null(Shapes.Get<Everyday>().Find("cached"));
        var error = Assert.Throws<QueryException>(() => Linked<Everyday>.Select(e => e.Cached));
        Assert.Contains("[Property", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_class_without_the_attribute_is_no_shape() =>
        Assert.Contains("[Shape", Assert.Throws<ShapeException>(() => Shapes.Get<Undeclared>()).Message, StringComparison.Ordinal);

    [Fact]
    public void Shapes_are_found_by_IRI() => Assert.Same(Shapes.Get<Person>(), Shapes.Get("https://linked.cm/shape/core/Person"));

    [Fact]
    public void Metadata_is_read_once_also_by_many_threads()
    {
        var found = new ShapeMetadata[64];
        Parallel.For(0, found.Length, i => found[i] = Shapes.Get<Article>());
        Assert.Single(found.Distinct());
    }

    internal sealed class Undeclared : Shape;

    [Shape(Ns.Types + "Everyday", Package = Packages.Core)]
    internal sealed class Everyday : Shape
    {
        [Property(Ns.Props + "e1")]
        public string? Name { get; set; }

        [Property(Ns.Props + "e2")]
        public string Required { get; set; } = "";

        [Property(Ns.Props + "e3")]
        public int Count { get; set; }

        [Property(Ns.Props + "e4")]
        public DateOnly? Day { get; set; }

        [Property(Ns.Props + "e5")]
        public TimeOnly? Time { get; set; }

        [Property(Ns.Props + "e6")]
        public DateTimeOffset? Moment { get; set; }

        [Property(Ns.Props + "e7")]
        public List<string> Tags { get; set; } = [];

        [Property(Ns.Props + "e8")]
        public string? URL { get; set; }

        [Property(Ns.Props + "e9", Label = "short-name")]
        public string? ShortName { get; set; }

        public string? Cached { get; set; }
    }
}

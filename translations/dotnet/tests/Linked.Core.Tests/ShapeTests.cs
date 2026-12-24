using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the declaration of a shape says without being told.</summary>
public class ShapeTests
{
    static ShapeTests() => ContractTests.Prepare();

    [Theory]
    [InlineData("name", 0, 1, Xsd.string_)]
    [InlineData("required", 1, 1, Xsd.string_)]
    [InlineData("count", 1, 1, Xsd.integer)]
    [InlineData("day", 0, 1, Xsd.date)]
    [InlineData("time", 0, 1, Xsd.time)]
    [InlineData("moment", 0, 1, Xsd.dateTime)]
    [InlineData("tags", 0, null, Xsd.string_)]
    [InlineData("url", 0, 1, Xsd.string_)]
    public void Cardinality_and_datatype_come_from_the_type(string label, int least, int? most, string datatype)
    {
        var property = Shapes.Get<Everyday>().Find(label)!;
        Assert.Equal(least, property.MinCount ?? 0);
        Assert.Equal(most, property.MaxCount);
        Assert.Equal(datatype, property.Datatype ?? Xsd.string_);
    }

    [Theory]
    [InlineData("byte", Xsd.integer)]
    [InlineData("short", Xsd.integer)]
    [InlineData("uint", Xsd.integer)]
    [InlineData("long", Xsd.integer)]
    [InlineData("ulong", Xsd.integer)]
    [InlineData("float", Xsd.double_)]
    [InlineData("double", Xsd.double_)]
    [InlineData("decimal", Xsd.decimal_)]
    public void The_size_of_a_number_is_no_part_of_a_shape(string type, string datatype)
    {
        Assert.Equal(datatype, DatatypeOf($"[Property(\"urn:x:a\")] public {type}? A {{ get; set; }}"));
        Assert.Equal(Xsd.long_, DatatypeOf($"[Property(\"urn:x:a\", Datatype = \"{Xsd.long_}\")] public {type}? A {{ get; set; }}"));

        static string? DatatypeOf(string declaration) =>
            Shapes.Get(Compiled("[Shape] public class Holder : Shape { " + declaration + " }")).Find("a")!.Datatype;
    }

    [Theory]
    [InlineData("[Property(\"urn:x:a\", Required = true)] public string[] A { get; set; } = [];", 1, null)]
    [InlineData("[Property(\"urn:x:a\", Required = true)] public string? A { get; set; }", 1, 1)]
    [InlineData("[Property(\"urn:x:a\", Required = false)] public string A { get; set; } = \"\";", 0, 1)]
    [InlineData("[Property(\"urn:x:a\", Required = true, MinCount = 2)] public string[] A { get; set; } = [];", 2, null)]
    public void Required_wins_over_the_type(string declaration, int least, int? most)
    {
        var property = Shapes.Get(Compiled("[Shape] public class Holder : Shape { " + declaration + " }")).Find("a")!;
        Assert.Equal(least, property.MinCount ?? 0);
        Assert.Equal(most, property.MaxCount);
    }

    [Fact]
    public void Required_and_a_minimum_that_says_otherwise_are_refused() => Assert.Contains(
        "say one of them",
        Assert.Throws<ShapeException>(() => Shapes.Get(Compiled(
            "[Shape] public class Holder : Shape { [Property(\"urn:x:a\", Required = true, MinCount = 0)] public string? A { get; set; } }"))).Message,
        StringComparison.Ordinal);

    [Fact]
    public void Labels_are_camel_case_unless_given()
    {
        Assert.Contains("url", Shapes.Get<Everyday>().AllProperties.Select(p => p.Label));
        Assert.Contains("short-name", Shapes.Get<Everyday>().AllProperties.Select(p => p.Label));
        Assert.EndsWith("""["short-name"]}""", Everyday.Select(e => e.ShortName).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Members_without_an_attribute_are_the_programs_own()
    {
        Assert.Null(Shapes.Get<Everyday>().Find("cached"));
        var error = Assert.Throws<QueryException>(() => Everyday.Select(e => e.Cached));
        Assert.Contains("[Property", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_class_without_the_attribute_is_no_shape() =>
        Assert.Contains("[Shape", Assert.Throws<ShapeException>(() => Shapes.Get<Undeclared>()).Message, StringComparison.Ordinal);

    [Fact]
    public void Names_that_would_be_confused_are_refused()
    {
        Assert.Contains("'a' twice", Assert.Throws<ShapeException>(() => Shapes.Get<Twice>()).Message, StringComparison.Ordinal);
        Assert.Contains("another name", Assert.Throws<ShapeException>(() => Shapes.Get<HidesId>()).Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("private string? Secret { get; set; }")]
    [InlineData("internal string? Secret { get; set; }")]
    [InlineData("public static string? Secret { get; set; }")]
    public void A_property_that_cannot_be_read_is_refused(string declaration)
    {
        var type = Compiled("[Shape] public class Holder : Shape { [Property(\"urn:x:secret\")] " + declaration + " }");
        var error = Assert.Throws<ShapeException>(() => Shapes.Get(type));
        Assert.Contains("Holder.Secret has [Property], but is no public property", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_generic_class_is_no_shape() => Assert.Contains(
        "generic class is many",
        Assert.Throws<ShapeException>(() => Shapes.Get(Compiled("[Shape] public class Holder<T> : Shape;"))).Message, StringComparison.Ordinal);

    [Fact]
    public void A_property_hidden_by_Disallowed_keeps_its_place()
    {
        var doctor = Compiled("""
            [Shape("urn:x:Doctor")]
            public class Doctor : Worker
            {
                [Property("urn:x:boss")] public string? Boss { get; set; }
                [Disallowed] public new string? Skills { get; set; }
                [Property("urn:x:field")] public string? Field { get; set; }
            }

            [Shape("urn:x:Worker")]
            public class Worker : Shape
            {
                [Property("urn:x:skills")] public string? Skills { get; set; }
                [Property("urn:x:name")] public string? Name { get; set; }
            }
            """);
        var shape = Shapes.Get(doctor);
        Assert.Equal(["boss", "skills", "field", "name", "label", "type"], shape.AllProperties.Select(p => p.Label));
        Assert.EndsWith("""["boss","skills","field","name","label","type"]}""", Shapes.Open(shape.Id).SelectAll().ToJson(), StringComparison.Ordinal);
        Assert.Equal(["boss", "skills", "field"], shape.Properties.Select(p => p.Label));
    }

    private static Type Compiled(string source)
    {
        var name = $"Declared{Guid.NewGuid():N}";
        var (errors, assembly) = Compiler.Compile($"using Linked; [assembly: LinkedPackage(\"{name}\")]\n#pragma warning disable\n{source}", name);
        Assert.Empty(errors);
        return assembly!.GetTypes().First(t => t.IsPublic);
    }

    [Fact]
    public void A_property_can_be_named_like_a_method_of_LINQ()
    {
        var json = LinqNames.Select().Where(n => n.Count > 1 && n.Where == "a" && n.Select!.Value == 2 && n.Contains.Any(c => c.Count == 3)).ToJson();
        Assert.EndsWith(
            """where":{"and":[{"contains.some":{"count":3}},{"and":[{"count":{">":1},"where":"a"},{"select.value":2}]}]}}""",
            json, StringComparison.Ordinal);
    }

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

    [Shape(Package = Packages.FieldNotes)]
    internal sealed class Twice : Shape
    {
        [Property(Ns.Props + "t1")]
        public string? A { get; set; }

        [Property(Ns.Props + "t2", Label = "a")]
        public string? B { get; set; }
    }

    [Shape(Package = Packages.FieldNotes)]
    internal sealed class HidesId : Shape
    {
        [Property(Ns.Props + "t3")]
        public new string? Id { get; set; }
    }

    [Shape(Package = Packages.FieldNotes)]
    internal sealed class LinqNames : Shape
    {
        [Property(Ns.Props + "l1")]
        public int Count { get; set; }

        [Property(Ns.Props + "l2")]
        public string? Where { get; set; }

        [Property(Ns.Props + "l3")]
        public LinqNames? Select { get; set; }

        [Property(Ns.Props + "l4")]
        public int? Value { get; set; }

        [Property(Ns.Props + "l5")]
        public IReadOnlyList<LinqNames> Contains { get; set; } = [];
    }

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

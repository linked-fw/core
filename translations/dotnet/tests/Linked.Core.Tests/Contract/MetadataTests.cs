using System.Text.Json;
using System.Text.Json.Nodes;

namespace Linked.Tests.Contract;

/// <summary>The metadata of the fixtures and the built-in shapes, against <c>shapes.json</c>.</summary>
public class MetadataTests
{
    private static readonly JsonElement Contract = ContractFiles.Read("shapes.json");
    private static readonly JsonElement MoreShapes = ContractFiles.Read("shapes-layer.json");

    // The fixture PathNode has the IRI of the built-in one.
    private static readonly ShapeRegistry WithFixtures = new ShapeRegistry().Replace<Fixtures.PathNodeShape>().Add(typeof(MetadataTests).Assembly);
    private static readonly ShapeRegistry WithBuiltInPathNode = new ShapeRegistry().Replace<Fixtures.PathNodeShape>().Add(typeof(MetadataTests).Assembly).Replace<PathNode>();

    static MetadataTests() => ContractTests.Prepare();

    public static TheoryData<string> Ids() => IdsIn(Contract);

    public static TheoryData<string> MoreIds() => IdsIn(MoreShapes);

    [Theory]
    [MemberData(nameof(Ids))]
    public void Shape(string id) => Compare(id, Contract, WithFixtures);

    [Theory]
    [MemberData(nameof(MoreIds))]
    public void Shape_of_the_shapes_layer(string id) => Compare(id, MoreShapes, WithBuiltInPathNode);

    private static TheoryData<string> IdsIn(JsonElement file) => [.. file.GetProperty("shapes").EnumerateArray().Select(s => s.GetProperty("id").GetString()!)];

    private static void Compare(string id, JsonElement file, ShapeRegistry shapes)
    {
        var expected = JsonNode.Parse(file.GetProperty("shapes").EnumerateArray()
            .Single(s => s.GetProperty("id").GetString() == id).GetRawText())!.AsObject();
        expected.Remove("ts");
        expected.Remove("builtIn");

        Assert.Equal(Sorted(expected), Sorted(Describe(shapes.Find(id)!)));
    }

    [Fact]
    public void Packages_have_the_slugs_and_roots_of_the_contract()
    {
        foreach (var slug in Contract.GetProperty("slugs").EnumerateObject())
        {
            Assert.Equal(slug.Value.GetString(), PackageNames.Slug(slug.Name));
        }

        foreach (var package in Contract.GetProperty("packages").EnumerateArray())
        {
            Assert.Equal(package.GetProperty("iri").GetString(), PackageNames.IriOf(package.GetProperty("name").GetString()!));
        }
    }

    private static JsonObject Describe(ShapeMetadata shape) => Object(
        ("id", shape.Id),
        ("name", shape.Name),
        ("package", shape.Package),
        ("description", shape.Description),
        ("targetClass", shape.TargetClass),
        ("extends", shape.Parent is { } parent && parent.Type != typeof(Shape) ? parent.Id : null),
        ("closed", shape.Closed),
        ("ignoredProperties", shape.IgnoredProperties is { Count: > 0 } ignored ? List(ignored) : null),
        ("dependent", Flag(shape.Dependent)),
        ("sharedTargetClass", Flag(shape.SharedTargetClass)),
        ("labels", List(shape.AllProperties.Select(p => p.Label))),
        ("propertyShapes", new JsonArray([.. shape.Properties.Select(Describe)])));

    private static JsonObject Describe(PropertyMetadata property) => Object(
        ("id", property.Id),
        ("label", property.Label),
        ("path", Describe(property.Path)),
        ("name", property.Name),
        ("description", property.Description),
        ("minCount", property.MinCount),
        ("maxCount", property.MaxCount),
        ("nodeKind", NodeKinds.Iri(property.NodeKind)),
        ("datatype", property.Datatype),
        ("class", property.Class),
        ("valueShape", property.ValueShape),
        ("contains", Flag(property.Contains)),
        ("list", Flag(property.List)),
        ("listMemberKind", NodeKinds.Iri(property.ListMemberKind)),
        ("in", property.In is { } choices ? List(choices) : null),
        ("defaultValue", Value(property.DefaultValue)),
        ("hasValueConstraint", Value(property.HasValue)),
        ("equalsConstraint", property.EqualTo),
        ("disjoint", property.Disjoint),
        ("lessThan", property.LessThan),
        ("lessThanOrEquals", property.LessThanOrEquals),
        ("pattern", property.Pattern),
        ("patternFlags", property.PatternFlags),
        ("languageIn", property.LanguageIn is { } languages ? List(languages) : null),
        ("uniqueLang", property.UniqueLang),
        ("minLength", property.MinLength),
        ("maxLength", property.MaxLength),
        ("minInclusive", property.MinInclusive),
        ("maxInclusive", property.MaxInclusive),
        ("minExclusive", property.MinExclusive),
        ("maxExclusive", property.MaxExclusive),
        ("order", property.Order),
        ("group", property.Group),
        ("displayRank", property.DisplayRank),
        ("displayHidden", property.DisplayHidden),
        ("deactivated", property.Deactivated),
        ("sortBy", property.SortBy is { } sort ? Describe(sort) : null));

    private static JsonNode Describe(PropertyPath path) => path.Kind switch
    {
        PathKind.Predicate => path.Iri!,
        PathKind.Sequence => Object(("seq", Steps(path))),
        PathKind.Alternative => Object(("alt", Steps(path))),
        PathKind.NegatedSet => Object(("negatedPropertySet", Steps(path))),
        PathKind.Inverse => Object(("inv", Describe(path.Items[0]))),
        PathKind.ZeroOrMore => Object(("zeroOrMore", Describe(path.Items[0]))),
        PathKind.OneOrMore => Object(("oneOrMore", Describe(path.Items[0]))),
        _ => Object(("zeroOrOne", Describe(path.Items[0]))),
    };

    private static JsonArray Steps(PropertyPath path) => new([.. path.Items.Select(Describe)]);

    private static JsonNode? Value(object? value) => value switch
    {
        null => null,
        NodeId node => node.Value,
        string text => text,
        DateTime date => Object(("@date", date.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", System.Globalization.CultureInfo.InvariantCulture))),
        _ => JsonSerializer.SerializeToNode(value),
    };

    private static JsonArray List(IEnumerable<object> values) => new([.. values.Select(Value)]);

    private static JsonNode? Flag(bool value) => value ? true : null;

    private static JsonObject Object(params (string Key, JsonNode? Value)[] members) =>
        new(members.Where(m => m.Value is not null).Select(m => KeyValuePair.Create(m.Key, m.Value)));

    /// <summary>Key order does not matter in metadata, and <c>{"id": iri}</c> means the IRI.</summary>
    private static string Sorted(JsonNode? node, string key = "") => node switch
    {
        JsonObject { Count: 1 } reference when reference.ContainsKey("id") => Sorted(reference["id"]),

        // A sequence of one step is that step.
        JsonObject { Count: 1 } path when path["seq"] is JsonArray { Count: 1 } steps => Sorted(steps[0]),
        JsonObject members => $"{{{string.Join(",\n", members.OrderBy(m => m.Key, StringComparer.Ordinal).Select(m => $"{m.Key}: {Sorted(m.Value, m.Key)}"))}}}",
        JsonArray items => $"[{string.Join(", ", items.Select(i => Sorted(i, key)))}]",
        JsonValue text when text.TryGetValue(out string? value) => $"\"{value}\"",
        JsonValue flag when flag.TryGetValue(out bool _) => flag.ToJsonString(),
        JsonValue number => double.Parse(number.ToJsonString(), System.Globalization.CultureInfo.InvariantCulture)
            .ToString(System.Globalization.CultureInfo.InvariantCulture),
        _ => "null",
    };
}

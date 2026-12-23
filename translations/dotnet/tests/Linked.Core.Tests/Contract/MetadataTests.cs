using System.Text.Json;
using System.Text.Json.Nodes;

namespace Linked.Tests.Contract;

/// <summary>The metadata of the fixtures and the built-in shapes, against <c>shapes.json</c>.</summary>
public class MetadataTests
{
    private static readonly JsonElement Contract = ContractFiles.Read("shapes.json");

    static MetadataTests() => ContractTests.Prepare();

    public static TheoryData<string> Ids() => [.. Contract.GetProperty("shapes").EnumerateArray().Select(s => s.GetProperty("id").GetString()!)];

    [Theory]
    [MemberData(nameof(Ids))]
    public void Shape(string id)
    {
        var expected = JsonNode.Parse(Contract.GetProperty("shapes").EnumerateArray()
            .Single(s => s.GetProperty("id").GetString() == id).GetRawText())!.AsObject();
        expected.Remove("ts");
        expected.Remove("builtIn");

        Assert.Equal(Sorted(expected), Sorted(Describe(Shapes.Get(id))));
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
        ("closed", Flag(shape.Closed)),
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
        ("minLength", property.MinLength),
        ("maxLength", property.MaxLength),
        ("minInclusive", property.MinInclusive),
        ("maxInclusive", property.MaxInclusive),
        ("minExclusive", property.MinExclusive),
        ("maxExclusive", property.MaxExclusive),
        ("languageIn", property.LanguageIn is { } languages ? List(languages) : null),
        ("uniqueLang", Flag(property.UniqueLang)),
        ("order", property.Order),
        ("group", property.Group),
        ("displayRank", property.DisplayRank),
        ("displayHidden", Flag(property.DisplayHidden)),
        ("deactivated", Flag(property.Deactivated)),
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
        JsonObject members => $"{{{string.Join(",\n", members.OrderBy(m => m.Key, StringComparer.Ordinal).Select(m => $"{m.Key}: {Sorted(m.Value, m.Key)}"))}}}",
        JsonArray items => $"[{string.Join(", ", items.Select(i => Sorted(i, key)))}]",
        JsonValue text when text.TryGetValue(out string? value) => $"\"{value}\"",
        JsonValue number => double.Parse(number.ToJsonString() is "true" ? "1" : number.ToJsonString(), System.Globalization.CultureInfo.InvariantCulture)
            .ToString(System.Globalization.CultureInfo.InvariantCulture),
        _ => "null",
    };
}

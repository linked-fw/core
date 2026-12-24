using System.Reflection;
using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>ontologies</c>: the vocabularies, the names of terms, registration and prefixes.</summary>
[Collection(ProcessCollection.Name)]
public sealed class OntologyTests : IDisposable
{
    /// <summary>What the compiler refuses.</summary>
    private static readonly HashSet<string> NotExpressible =
    [
        "ontologies.register/no-list", "ontologies.register/data-text", "ontologies.register/data-without-base", "prefixes.load/namespace-number",
    ];

    private readonly IReadOnlyDictionary<string, string> _prefixes = Prefix.ToMap();

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("ontologies");

    public void Dispose() => Prefix.Load(_prefixes);

    [Theory]
    [MemberData(nameof(Cases))]
    public void Case(string id)
    {
        if (!ContractFiles.Layer("ontologies").TryGetValue(id, out var expected) || NotExpressible.Contains(id))
        {
            return;
        }

        if (expected.TryGetProperty("names", out var names))
        {
            Name(expected, names);
        }
        else if (expected.TryGetProperty("register", out var calls))
        {
            Register(expected, calls);
        }
        else
        {
            LoadPrefixes(expected);
        }
    }

    [Fact]
    public void The_vocabularies_have_the_terms_of_core()
    {
        if (ContractFiles.Find("ontologies.json") is not { } file)
        {
            return;
        }

        foreach (var expected in file.GetProperty("vocabularies").EnumerateArray())
        {
            var name = expected.GetProperty("name").GetString()!;
            var type = typeof(Rdf).Assembly.GetTypes().Single(t => t.Namespace == "Linked.Ontologies" && t.Name.Equals(name == "core" ? "LinkedCore" : name, StringComparison.OrdinalIgnoreCase));
            var terms = type.GetFields().Where(f => f.IsLiteral).ToDictionary(f => f.Name, f => (string)f.GetRawConstantValue()!);

            // The contract has the node of OWL itself here, which is written without the #.
            var iri = expected.GetProperty("namespace").GetString()! + (name == "owl" ? "#" : "");
            Assert.True(terms.Remove("Namespace", out var given));
            Assert.Equal(iri, given);
            Assert.Equal(
                expected.GetProperty("terms").EnumerateArray().Select(t => (NameSpace.TermName(t.GetProperty("name").GetString()!), t.GetProperty("iri").GetString()!)).Order(),
                terms.Select(t => (t.Key, t.Value)).Order());
            Assert.Equal(iri + "x", ((Func<string, string>)type.GetField("Ns")!.GetValue(null)!)("x"));

            var registered = type.GetCustomAttribute<OntologyAttribute>();
            Assert.Equal(expected.GetProperty("registered").GetBoolean(), registered is not null);
            Assert.True(registered is null || registered.SuggestedPrefix == expected.GetProperty("suggestedPrefix").GetString());
        }

        Assert.Equal(
            file.GetProperty("graphs").EnumerateArray().Select(g => (g.GetProperty("name").GetString()!.ToUpperInvariant(), g.GetProperty("iri").GetString()!)).Order(),
            typeof(Graphs).GetFields().Where(f => f.IsLiteral).Select(f => (f.Name.ToUpperInvariant(), (string)f.GetRawConstantValue()!)).Order());
    }

    private static void Name(JsonElement expected, JsonElement names)
    {
        var named = names.EnumerateArray().Select(n => (Local: n.GetString()!, Name: NameSpace.TermName(n.GetString()!))).ToList();
        if (expected.TryGetProperty("named", out var wanted))
        {
            Assert.Equal(wanted.EnumerateArray().Select(n => n.GetString()!), named.Select(n => n.Name));
        }
        else
        {
            // Two constants with one name do not compile.
            Assert.Equal(
                expected.GetProperty("clashes").EnumerateArray()
                    .Select(c => c.GetProperty("name").GetString() + ": " + string.Join(", ", c.GetProperty("localNames").EnumerateArray().Select(n => n.GetString()))),
                named.GroupBy(n => n.Name, n => n.Local).Where(g => g.Count() > 1).Select(g => g.Key + ": " + string.Join(", ", g)));
        }
    }

    private static void Register(JsonElement expected, JsonElement calls)
    {
        var packages = calls.EnumerateArray().Select(c => c.GetProperty("package").GetString()!).ToHashSet();
        var error = Record.Exception(() =>
        {
            foreach (var call in calls.EnumerateArray())
            {
                Ontology.Register(call.GetProperty("package").GetString()!, call.GetProperty("ontologies").EnumerateArray().Select(Read));
            }
        });

        Assert.Equal(expected.TryGetProperty("error", out _), error is ArgumentException);
        var known = Ontology.All.Where(o => packages.Contains(o.Package)).ToList();
        Assert.Equal(
            expected.GetProperty("registered").EnumerateArray().Select(o => $"{Text(o, "package")} {Text(o, "name")} {Text(o, "namespace")} {JsonSerializer.Serialize(o.GetProperty("data"))} {Terms(o.GetProperty("terms"))}"),
            known.Select(o => $"{o.Package} {o.Name} {o.Namespace} {JsonSerializer.Serialize(o.Data ?? [])} {Terms(JsonSerializer.SerializeToElement(o.Terms))}"));
        Assert.Equal(
            expected.GetProperty("suggested").EnumerateArray().Select(o => (Text(o, "name"), Text(o, "prefix"))),
            known.Where(o => o.SuggestedPrefix is not null).Select(o => ((string?)o.Name, o.SuggestedPrefix)));

        static string Terms(JsonElement terms) => string.Join(' ', terms.EnumerateObject().Select(t => $"{t.Name}={t.Value}").Order());

        static Ontology Read(JsonElement ontology) => new(Text(ontology, "name")!, Text(ontology, "namespace")!)
        {
            Terms = ontology.TryGetProperty("terms", out var terms) ? terms.EnumerateObject().ToDictionary(t => t.Name, t => Text(t.Value, "id")!) : new Dictionary<string, string>(),
            Data = ontology.TryGetProperty("data", out var data) ? [.. data.EnumerateArray().Select(d => d.GetString()!)] : null,
            SuggestedPrefix = Text(ontology, "suggestedPrefix"),
        };
    }

    private static void LoadPrefixes(JsonElement expected)
    {
        Prefix.Load(expected.TryGetProperty("before", out var before) ? Map(before) : []);
        var error = Record.Exception(() => Prefix.Load(Map(expected.GetProperty("prefixes"))));
        Assert.Equal(expected.TryGetProperty("error", out _), error is ArgumentException);
        foreach (var call in expected.GetProperty("calls").EnumerateArray())
        {
            var value = Text(call, "value")!;
            if (call.TryGetProperty("unknownPrefix", out var unknown))
            {
                var refused = Assert.Throws<UnknownPrefixException>(() => Prefix.ToFull(value));
                Assert.Equal((Text(unknown, "prefix"), Text(unknown, "value")), (refused.Name, refused.Value));
                continue;
            }

            object? result = Text(call, "call") switch
            {
                "toFull" => Prefix.ToFull(value),
                "toPrefixed" => Prefix.ToPrefixed(value),
                "isFullIri" => Prefix.IsFullIri(value),
                var other => throw new InvalidOperationException(other),
            };
            Assert.Equal(call.GetProperty("result").ToString(), result?.ToString() ?? "");
        }

        Assert.Equal(Map(expected.GetProperty("loaded")), Prefix.ToMap());

        static IEnumerable<KeyValuePair<string, string>> Map(JsonElement map) => map.EnumerateObject().Select(p => KeyValuePair.Create(p.Name, p.Value.GetString()!));
    }

    private static string? Text(JsonElement element, string key) => element.TryGetProperty(key, out var text) ? text.GetString() : null;
}

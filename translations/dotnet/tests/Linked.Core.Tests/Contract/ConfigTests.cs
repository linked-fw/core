using System.Text.Json;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>config</c>: the file that names the stores.</summary>
public class ConfigTests
{
    /// <summary>Core lets <c>"config": null</c> through, by an oversight; the contract leaves it to the library.</summary>
    private const string NullConfig = "config.refused/config-null";

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("config");

    [Theory]
    [MemberData(nameof(Cases))]
    public void Case(string id)
    {
        if (!ContractFiles.Layer("config").TryGetValue(id, out var expected))
        {
            return;
        }

        var variables = expected.GetProperty("env").EnumerateObject().ToDictionary(v => v.Name, v => v.Value.GetString()!);
        if (id.StartsWith("config.graph-targets/", StringComparison.Ordinal))
        {
            Targets(expected, variables);
            return;
        }

        var file = expected.GetProperty("file").GetRawText();
        if (expected.TryGetProperty("error", out _) || id == NullConfig)
        {
            Assert.Throws<DatasetException>(() => DatasetsConfig.Parse(file, variables));
            return;
        }

        var config = DatasetsConfig.Parse(file, variables);
        var result = expected.GetProperty("result");
        var datasets = result.GetProperty("datasets").EnumerateObject().ToList();
        Assert.Equal(datasets.Select(d => (d.Name, d.Value.GetProperty("store").GetString())), config.Datasets.Select(d => (d.Key, (string?)d.Value.Store)));
        Assert.All(datasets, d => Same(d.Value.GetProperty("config"), config.Datasets[d.Name].Config));
        foreach (var section in result.EnumerateObject().Where(s => s.Name != "datasets"))
        {
            Same(section.Value, config.Json.GetProperty(section.Name));
        }
    }

    private static void Targets(JsonElement expected, Dictionary<string, string> variables)
    {
        if (expected.TryGetProperty("error", out var error))
        {
            // As core does, the message says which variable is wrong.
            var message = Assert.Throws<DatasetException>(() => GraphTargets.FromVariables(variables)).Message;
            Assert.All(variables.Where(v => error.GetProperty("message").GetString()!.Contains(v.Key, StringComparison.Ordinal)), v => Assert.StartsWith(v.Key, message, StringComparison.Ordinal));
            return;
        }

        var targets = GraphTargets.FromVariables(variables);
        Assert.Equal((Expected("shapeGraph"), Expected("ontologyGraph")), (targets.Shapes, targets.Ontologies));

        string? Expected(string key) => expected.GetProperty("result").TryGetProperty(key, out var target) ? target.GetString() : GraphTargets.Package;
    }

    private static void Same(JsonElement expected, JsonElement actual) => Assert.Equal(JsonSerializer.Serialize(expected), JsonSerializer.Serialize(actual));
}

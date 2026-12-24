using System.Text.Json;
using System.Text.RegularExpressions;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>sync</c> as far as it is about ontologies, and the layer <c>turtle</c>, which that sync needs.</summary>
[Collection(ProcessCollection.Name)]
public partial class OntologyGraphTests
{
    static OntologyGraphTests() => ContractTests.Prepare();

    public static TheoryData<string> TurtleCases() => ContractFiles.LayerIds("turtle");

    public static TheoryData<string> SyncCases() =>
        [.. ContractFiles.Layer("sync").Where(c => c.Value.GetProperty("sync").ValueEquals("ontologies")).Select(c => c.Key).DefaultIfEmpty("none")];

    [Theory]
    [MemberData(nameof(TurtleCases))]
    public void Turtle(string id)
    {
        if (!ContractFiles.Layer("turtle").TryGetValue(id, out var expected))
        {
            return;
        }

        var files = expected.GetProperty("files").EnumerateArray().Select((text, i) => ($"file {i + 1}", text.GetString()!)).ToList();
        Assert.Equal(expected.GetProperty("hash").GetString(), new OntologyPackage("birds", files).Hash);

        // A graph in braces is no Turtle. Core skips it, and a library may refuse it.
        if (expected.TryGetProperty("refused", out _) || id == "turtle.other/graph")
        {
            Assert.StartsWith("file ", Assert.Throws<FormatException>(() => TurtleReader.ToNTriples(files)).Message, StringComparison.Ordinal);
        }
        else
        {
            Assert.Equal(expected.GetProperty("nTriples").GetString(), TurtleReader.ToNTriples(files));
        }
    }

    [Theory]
    [MemberData(nameof(SyncCases))]
    public async Task Sync(string id)
    {
        if (!ContractFiles.Layer("sync").TryGetValue(id, out var expected))
        {
            return;
        }

        var registry = new ShapeRegistry();
        foreach (var name in expected.TryGetProperty("registered", out var registered) ? Texts(registered) : [])
        {
            registry.Add(ShapesLayerTests.FixturesByName[name]);
        }

        var ontologies = expected.TryGetProperty("ontologies", out var given) ? given.EnumerateArray().Select(Read).ToList() : [];
        var exchanges = new Queue<JsonElement>();
        var stores = expected.GetProperty("stores").EnumerateObject().ToDictionary(s => s.Name, s => new Store(s.Name, exchanges, s.Value));
        var pins = new List<Type>();
        using var warnings = new Warnings();
        try
        {
            if (expected.TryGetProperty("routed", out var routed))
            {
                LinkedStorage.SetDefaultDataset(routed.GetProperty("default").GetString() is { } first ? stores[first] : null);
                foreach (var pin in routed.GetProperty("pins").EnumerateObject())
                {
                    var shapes = Texts(pin.Value).Select(ShapeGraphTests.ShapeCalled).ToArray();
                    LinkedStorage.SetDatasetForShapes(stores[pin.Name], shapes);
                    pins.AddRange(shapes);
                }

                var places = OntologyRouting.Of(ontologies, registry);
                Assert.Equal(
                    expected.GetProperty("goesTo").GetProperty("ontologies").EnumerateObject().Select(p => $"{p.Name}: {string.Join(' ', Texts(p.Value))}"),
                    places.Select(p => $"{p.Key}: {string.Join(' ', LinkedStorage.GetDatasets().Where(p.Value.Contains))}"));
            }

            foreach (var run in expected.GetProperty("runs").EnumerateArray())
            {
                run.GetProperty("exchanges").EnumerateArray().ToList().ForEach(exchanges.Enqueue);
                warnings.Texts.Clear();
                object? result = null;
                var options = new Func<OntologyGraphSyncOptions>(() => Options(run, expected, ontologies, registry));
                var error = await Record.ExceptionAsync(async () => result = routed.ValueKind == JsonValueKind.Object
                    ? await LinkedStorage.SyncOntologiesAsync(options())
                    : await stores["main"].SyncOntologiesAsync(options()));
                Assert.True(exchanges.Count == 0, error?.ToString() ?? "More should be sent.");
                Assert.True((run.TryGetProperty("warnings", out var texts) ? texts.GetArrayLength() : 0) == warnings.Texts.Count, string.Join('\n', warnings.Texts));
                if (run.TryGetProperty("error", out _))
                {
                    Assert.True(error is IOException or DatasetException, error?.ToString());
                    continue;
                }

                Assert.Null(error);
                if (result is RoutedSyncResult<OntologyGraphSyncResult> all)
                {
                    ShapeGraphTests.Same(run.GetProperty("result"), all, Same);
                }
                else
                {
                    Same(run.GetProperty("result"), (OntologyGraphSyncResult)result!);
                }
            }
        }
        finally
        {
            LinkedStorage.SetDefaultDataset(null);
            pins.ForEach(LinkedStorage.UnsetDatasetForShape);
        }
    }

    private static Ontology Read(JsonElement ontology)
    {
        var files = ontology.TryGetProperty("files", out var given) && given.ValueKind == JsonValueKind.Object
            ? given.EnumerateObject().ToDictionary(f => f.Name, f => f.Value.GetString())
            : [];
        return new(ontology.GetProperty("name").GetString()!, ontology.GetProperty("namespace").GetString()!)
        {
            Package = ontology.GetProperty("package").GetString()!,
            Data = files.Count == 0 ? null : [.. files.Keys],
            ReadData = file => ontology.TryGetProperty("unreadable", out _) ? throw new IOException("no such file") : files[file]!,
        };
    }

    private static OntologyGraphSyncOptions Options(JsonElement run, JsonElement contractCase, IReadOnlyList<Ontology> ontologies, ShapeRegistry registry)
    {
        var options = run.GetProperty("options");
        Assert.All(options.EnumerateObject(), o => Assert.Contains(o.Name, new[] { "packages", "force", "orphanScope", "prune" }));
        return new()
        {
            Ontologies = ontologies,
            Registry = registry,
            Targets = contractCase.TryGetProperty("targets", out var targets) ? new(ontologies: targets.GetProperty("ontologyGraph").GetString()!) : new(),
            Packages = options.TryGetProperty("packages", out var packages) ? Texts(packages) : null,
            Force = options.TryGetProperty("force", out var force) && force.GetBoolean(),
            DropOrphans = options.TryGetProperty("orphanScope", out var scope) && scope.ValueEquals("all"),
            DropMoved = !options.TryGetProperty("prune", out var prune) || prune.GetBoolean(),
        };
    }

    private static void Same(JsonElement expected, OntologyGraphSyncResult actual)
    {
        Assert.Equal(expected.GetProperty("target").GetString(), actual.Target);
        Assert.Equal(Texts(expected.GetProperty("written")), actual.Written);
        Assert.Equal(Texts(expected.GetProperty("skipped")), actual.Unchanged.Concat(actual.Unreadable).Order(StringComparer.Ordinal));
        Assert.Equal(Texts(expected.GetProperty("pruned")), actual.Dropped);
    }

    private static List<string> Texts(JsonElement list) => [.. list.EnumerateArray().Select(t => t.GetString()!)];

    /// <summary>Answers as the case says. The name of the trial is a random one, which the case has as <c>{token}</c>.</summary>
    private sealed partial class Store(string name, Queue<JsonElement> exchanges, JsonElement holds) : TestDataset, IDataset
    {
        // As in ShapeGraphTests: core sees that a store has no method for graphs, and sends it nothing.
        private readonly bool _isWithoutGraphs = holds.TryGetProperty("graphQueries", out var kind) && kind.ValueEquals("missing");
        private string _token = "{token}";

        public string? DataRoot { get; } = holds.TryGetProperty("dataRoot", out var root) ? root.GetString() : null;

        public override string ToString() => name;

        public override Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) => _isWithoutGraphs
            ? Task.FromException<JsonElement>(GraphQueryException.NotSupported(query, "it has no method for them"))
            : base.GraphQueryAsync(query, cancellationToken);

        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
        {
            if (_isWithoutGraphs)
            {
                return Task.FromResult(Json("[]"));
            }

            if (NewTrial().Match(query) is { Success: true } trial)
            {
                _token = trial.Groups[1].Value;
            }

            Assert.True(exchanges.TryDequeue(out var exchange), $"Nothing more should be sent, but this was: {name}.{method} {query}");
            Assert.Equal((exchange.TryGetProperty("store", out var store) ? store.GetString() : name, exchange.GetProperty("method").GetString()), (name, method));
            Assert.Equal(exchange.GetProperty("wire").GetString()!.Replace("{token}", _token, StringComparison.Ordinal), query);
            return exchange.TryGetProperty("fails", out var failure)
                ? Task.FromException<JsonElement>(failure.TryGetProperty("code", out var code)
                    ? new GraphQueryException(code.GetString()!, failure.GetProperty("message").GetString()!)
                    : new IOException(failure.GetProperty("message").GetString()))
                : Task.FromResult(exchange.TryGetProperty("answer", out var answer) ? answer : Json("null"));
        }

        [GeneratedRegex("graph_create.*?linked-inference-probe-([a-z0-9]+)-data\"")]
        private static partial Regex NewTrial();
    }
}

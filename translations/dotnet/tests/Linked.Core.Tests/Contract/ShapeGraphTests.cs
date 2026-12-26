using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>sync</c>, as far as it is about shapes: what a sync of shape graphs sends to which store, and what it says it did.</summary>
[Collection(ProcessCollection.Name)]
public class ShapeGraphTests
{
    static ShapeGraphTests() => ContractTests.Prepare();

    public static TheoryData<string> Cases() =>
        [.. ContractFiles.Layer("sync").Where(c => c.Value.GetProperty("sync").ValueEquals("shapes")).Select(c => c.Key).DefaultIfEmpty("none")];

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task Case(string id)
    {
        if (!ContractFiles.Layer("sync").TryGetValue(id, out var expected))
        {
            return;
        }

        var registry = new ShapeRegistry();
        foreach (var name in expected.GetProperty("registered").EnumerateArray())
        {
            registry.Add(ShapesLayerTests.FixturesByName[name.GetString()!]);
        }

        var exchanges = new Queue<JsonElement>();
        var stores = expected.GetProperty("stores").EnumerateObject().ToDictionary(s => s.Name, s => new Store(s.Name, exchanges, s.Value));
        var pins = new List<Type>();
        using var warnings = new Warnings();
        try
        {
            if (expected.TryGetProperty("routed", out var routed))
            {
                LinkedStorage.SetDefaultDataset(stores[routed.GetProperty("default").GetString()!]);
                foreach (var pin in routed.GetProperty("pins").EnumerateObject())
                {
                    var shapes = pin.Value.EnumerateArray().Select(s => ShapeCalled(s.GetString()!)).ToArray();
                    LinkedStorage.SetDatasetForShapes(stores[pin.Name], shapes);
                    pins.AddRange(shapes);
                }

                GoesTo(expected.GetProperty("goesTo"), ShapeGraphRouting.Of(registry)!);
            }

            foreach (var run in expected.GetProperty("runs").EnumerateArray())
            {
                run.GetProperty("exchanges").EnumerateArray().ToList().ForEach(exchanges.Enqueue);
                warnings.Texts.Clear();
                object? result = null;
                var error = await Record.ExceptionAsync(async () => result = pins.Count > 0 || routed.ValueKind == JsonValueKind.Object
                    ? await LinkedStorage.SyncShapeGraphsAsync(Options(run, expected, registry))
                    : await stores["main"].SyncShapeGraphsAsync(Options(run, expected, registry)));
                Assert.True(exchanges.Count == 0, error?.ToString() ?? "More should be sent.");
                Assert.True((run.TryGetProperty("warnings", out var texts) ? texts.GetArrayLength() : 0) == warnings.Texts.Count, string.Join('\n', warnings.Texts));
                if (run.TryGetProperty("error", out _))
                {
                    Assert.True(error is IOException or GraphQueryException, error?.ToString());
                    continue;
                }

                Assert.Null(error);
                var expectedResult = run.GetProperty("result");
                if (result is RoutedSyncResult<ShapeGraphSyncResult> all)
                {
                    Same(expectedResult, all, Same);
                }
                else
                {
                    Same(expectedResult, (ShapeGraphSyncResult)result!);
                }
            }
        }
        finally
        {
            LinkedStorage.SetDefaultDataset(null);
            pins.ForEach(LinkedStorage.UnsetDatasetForShape);
        }
    }

    internal static Type ShapeCalled(string name) => ShapesLayerTests.FixturesByName.GetValueOrDefault(name) ?? typeof(Shape).Assembly.GetType("Linked." + name, throwOnError: true)!;

    private static ShapeGraphSyncOptions Options(JsonElement run, JsonElement contractCase, ShapeRegistry registry)
    {
        var options = run.GetProperty("options");
        Assert.All(options.EnumerateObject(), o => Assert.Contains(o.Name, new[] { "packages", "appShapes", "force", "orphanScope", "prune" }));
        return new()
        {
            Registry = registry,
            Targets = contractCase.TryGetProperty("targets", out var targets) && targets.TryGetProperty("shapeGraph", out var target) ? new(target.GetString()!) : new(),
            Packages = options.TryGetProperty("packages", out var packages) ? Texts(packages) : null,
            AppGraph = options.TryGetProperty("appShapes", out var app)
                ? new(app.GetProperty("graph").GetString()!, app.TryGetProperty("package", out var package) ? package.GetString() : null)
                : null,
            Force = options.TryGetProperty("force", out var force) && force.GetBoolean(),
            DropOrphans = options.TryGetProperty("orphanScope", out var scope) && scope.ValueEquals("all"),
            DropMoved = !options.TryGetProperty("prune", out var prune) || prune.GetBoolean(),
        };
    }

    private static void GoesTo(JsonElement expected, ShapeGraphRouting routing)
    {
        Assert.Equal(Texts(expected.GetProperty("stores")), Names(routing.Datasets));
        Assert.Equal(Texts(expected.GetProperty("appShapes")), Names(routing.Datasets.Where(routing.App.Contains)));
        Assert.Equal(expected.GetProperty("shapes").EnumerateObject().Select(p => p.Name), routing.Packages.Keys);
        Assert.All(expected.GetProperty("shapes").EnumerateObject(), p => Assert.Equal(Texts(p.Value), Names(routing.Datasets.Where(routing.Packages[p.Name].Contains))));

        static IEnumerable<string> Names(IEnumerable<IDataset> datasets) => datasets.Select(d => d.ToString()!);
    }

    internal static void Same<T>(JsonElement expected, RoutedSyncResult<T> actual, Action<JsonElement, T> same)
    {
        var targets = expected.GetProperty("targets").EnumerateArray().ToList();
        Assert.Equal(targets.Select(Name), actual.Synced.Select(s => s.Dataset.ToString()));
        Assert.All(targets.Zip(actual.Synced), t => same(t.First.GetProperty("result"), t.Second.Result));
        Graphs("pruned", actual.Dropped);
        Graphs("leftovers", actual.Leftovers);
        Assert.Equal(expected.GetProperty("failed").EnumerateArray().Select(Name), actual.Failed.Select(f => f.Dataset.ToString()));

        void Graphs(string key, IReadOnlyList<MisplacedGraph> graphs) => Assert.Equal(
            expected.GetProperty(key).EnumerateArray().Select(g => (Name(g), g.GetProperty("package").GetString()!, g.GetProperty("graph").GetString()!)),
            graphs.Select(g => (g.Dataset.ToString()!, g.Package, g.Graph)));

        // Core writes: Store "a".
        static string Name(JsonElement entry) => entry.GetProperty("dataset").GetString()!.Split('"')[1];
    }

    private static void Same(JsonElement expected, ShapeGraphSyncResult actual)
    {
        Assert.Equal(expected.GetProperty("target").GetString(), actual.Target);
        Assert.Equal(Texts(expected.GetProperty("written")), actual.Written);
        Assert.Equal(Texts(expected.GetProperty("skipped")), actual.Unchanged);
        Assert.Equal(Texts(expected.GetProperty("pruned")), actual.Dropped);
        Assert.Equal(expected.GetProperty("cleaned").GetInt32(), actual.Cleaned);
        Assert.Equal(expected.TryGetProperty("appGraph", out var app) ? app.ValueEquals("written") : null, actual.AppGraphWritten);
        Assert.Equal(expected.TryGetProperty("defaultGraph", out var count) ? count.GetInt32() : null, actual.WrittenToDefaultGraph);
        Assert.Equal(expected.TryGetProperty("fallback", out _), actual.IsFallback);
    }

    private static List<string> Texts(JsonElement list) => [.. list.EnumerateArray().Select(t => t.GetString()!)];

    /// <summary>Answers as the case says, whichever store is asked.</summary>
    private sealed class Store(string name, Queue<JsonElement> exchanges, JsonElement holds) : TestDataset
    {
        // Core sees that a store has no method for graphs, and sends it nothing about them. Here every store has the method, and one
        // that leaves it out refuses. So this one is asked for the records first, which the case does not have.
        private readonly bool _isWithoutGraphs = holds.TryGetProperty("graphQueries", out var kind) && kind.ValueEquals("missing");

        public override string ToString() => name;

        public override Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) => _isWithoutGraphs
            ? Task.FromException<JsonElement>(GraphQueryException.NotSupported(query, "it has no method for them"))
            : base.GraphQueryAsync(query, cancellationToken);

        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
        {
            if (_isWithoutGraphs && query.Contains("/ShapesGraph\"", StringComparison.Ordinal) && !query.Contains("\"subjects\"", StringComparison.Ordinal))
            {
                return Task.FromResult(Json("[]"));
            }

            Assert.True(exchanges.TryDequeue(out var exchange), $"Nothing more should be sent, but this was: {name}.{method} {query}");
            Assert.Equal((exchange.TryGetProperty("store", out var store) ? store.GetString() : name, exchange.GetProperty("method").GetString()), (name, method));
            Assert.Equal(exchange.GetProperty("wire").GetString(), query);
            return exchange.TryGetProperty("fails", out var failure)
                ? Task.FromException<JsonElement>(failure.TryGetProperty("code", out var code)
                    ? new GraphQueryException(code.GetString()!, failure.GetProperty("message").GetString()!)
                    : new IOException(failure.GetProperty("message").GetString()))
                : Task.FromResult(exchange.TryGetProperty("answer", out var answer) ? answer : Json("""{"id":"urn:node"}"""));
        }
    }
}

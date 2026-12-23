using System.Text;
using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>Every case of the shapes layer: what a registry answers, the exact Turtle, the hash, and what a sync sends.</summary>
public class ShapesLayerTests
{
    private static readonly Dictionary<string, Type> FixturesByName = typeof(Topic).Assembly.GetTypes()
        .Where(t => t.Namespace == typeof(Topic).Namespace && t.IsSubclassOf(typeof(Shape)))
        .ToDictionary(t => Shapes.IriOf(t)[(Shapes.IriOf(t).LastIndexOf('/') + 1)..]);

    private static readonly JsonElement UsualFixtures = ContractFiles.Read("shapes-layer.json").GetProperty("registered").GetProperty("fixtures");

    public static TheoryData<string> Written() => [.. Corpus.ShapesCases.Keys];

    [Theory]
    [MemberData(nameof(Written))]
    public async Task Case(string id)
    {
        Assert.True(ContractFiles.ShapesCases.TryGetValue(id, out var expected), $"The contract has no case {id}.");
        var registry = RegistryOf(expected);
        if (expected.TryGetProperty("plan", out _))
        {
            await Sync(Corpus.ShapesCases[id](registry)!, expected, registry);
        }
        else if (expected.TryGetProperty("error", out _))
        {
            // A sync that is refused before it sends anything has no exchanges in its case.
            var error = await Record.ExceptionAsync(async () =>
            {
                if (Corpus.ShapesCases[id](registry) is (SyncAll or SyncOne) and var sync)
                {
                    await Run(sync, new ScriptedDataset(), registry);
                }
            });
            Assert.True(error is ShapeException or ShapeValidationException, $"Core refuses this; here it gives {error?.ToString() ?? "an answer"}");
        }
        else if (expected.TryGetProperty("result", out var result))
        {
            Assert.Equal(JsonSerializer.Serialize(result), JsonSerializer.Serialize(Corpus.ShapesCases[id](registry)));
        }
        else if (expected.TryGetProperty("turtle", out var turtle))
        {
            Same(turtle.GetString(), (string?)Corpus.ShapesCases[id](registry));
        }
        else
        {
            var data = Corpus.ShapesCases[id](registry) switch
            {
                ShapeMetadata shape => shape.ToNodeData(),
                var given => (NodeData)given!,
            };
            Same(expected.GetProperty("canonical").GetString(), ShapeHash.Canonical(data));
            Same(expected.GetProperty("hash").GetString(), ShapeHash.Of(data));
        }
    }

    /// <summary>The registry a case is about: with its own fixtures, or the usual ones.</summary>
    private static ShapeRegistry RegistryOf(JsonElement contractCase)
    {
        var registry = new ShapeRegistry();
        foreach (var name in (contractCase.TryGetProperty("registered", out var own) ? own : UsualFixtures).EnumerateArray())
        {
            registry.Add(FixturesByName[name.GetString()!]);
        }

        return registry;
    }

    private static Task Run(object sync, ILinkedDataset dataset, ShapeRegistry registry) => sync is SyncOne one
        ? one.Run(dataset, new ShapeSyncOptions { Registry = registry, Force = one.Force })
        : dataset.PlanShapeSyncAsync(((SyncAll)sync).Options with { Registry = registry });

    private static async Task Sync(object sync, JsonElement expected, ShapeRegistry registry)
    {
        var dataset = new ScriptedDataset();
        dataset.Expect(expected.GetProperty("plan"));
        if (expected.TryGetProperty("error", out _))
        {
            var error = await Assert.ThrowsAnyAsync<Exception>(() => Run(sync, dataset, registry));
            Assert.True(error is ShapeException or IOException, error.ToString());
            dataset.ExpectNothingMore();
            return;
        }

        var steps = expected.GetProperty("tasks").EnumerateArray().ToList();
        if (sync is SyncOne)
        {
            await Step(() => Run(sync, dataset, registry), Assert.Single(steps));
            return;
        }

        var options = ((SyncAll)sync).Options with { Registry = registry };
        var tasks = await dataset.PlanShapeSyncAsync(options);
        Assert.Equal(steps.Count, tasks.Count);
        foreach (var (task, step) in tasks.Zip(steps))
        {
            await Step(() => task.RunAsync(), step);
        }

        // The same, all at once.
        if (!steps.Exists(s => s.TryGetProperty("rejects", out _)))
        {
            dataset.Expect(JsonSerializer.SerializeToElement(
                expected.GetProperty("plan").EnumerateArray().Concat(steps.SelectMany(s => s.GetProperty("exchanges").EnumerateArray()))));
            Assert.Equal(steps.Count, (await dataset.SyncShapesAsync(options)).Count);
            dataset.ExpectNothingMore();
        }

        async Task Step(Func<Task> run, JsonElement step)
        {
            dataset.Expect(step.GetProperty("exchanges"));
            var error = await Record.ExceptionAsync(run);
            if (step.TryGetProperty("rejects", out _))
            {
                Assert.True(error is ShapeException or IOException, error?.ToString() ?? "The step should fail.");
            }
            else
            {
                Assert.Null(error);
            }

            dataset.ExpectNothingMore();
        }
    }

    private static void Same(string? expected, string? actual)
    {
        Assert.Equal(expected, actual);
        if (expected is not null)
        {
            Assert.Equal(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(actual!));
        }
    }
}

using System.Reflection;
using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the contract leaves to the library: registries in .NET, cancelling a sync, and clear refusals.</summary>
public class ShapeToolTests
{
    private static readonly Assembly Fixtures = typeof(Topic).Assembly;

    [Fact]
    public void Two_shapes_with_one_IRI_are_refused_by_name()
    {
        var assembly = Assert.Throws<ShapeException>(() => new ShapeRegistry().Add(Fixtures));
        Assert.Contains("Linked.PathNode and Linked.Tests.Fixtures.PathNodeShape", assembly.Message, StringComparison.Ordinal);

        var one = Assert.Throws<ShapeException>(() => new ShapeRegistry().Add<PathNodeShape>());
        Assert.Contains("Linked.PathNode and Linked.Tests.Fixtures.PathNodeShape", one.Message, StringComparison.Ordinal);

        var turtle = Assert.Throws<ShapeException>(() => ShapeTurtle.Write([Shapes.Get<PathNode>(), Shapes.Get<PathNodeShape>()]));
        Assert.Contains("Linked.PathNode and Linked.Tests.Fixtures.PathNodeShape", turtle.Message, StringComparison.Ordinal);

        Assert.Throws<ShapeException>(() => ShapeTurtle.Write([new NodeData("urn:s") { { "label", "a" } }, new NodeData("urn:s") { { "label", "b" } }]));
    }

    [Fact]
    public void An_assembly_that_loads_in_part_is_refused()
    {
        // With only the types that load, a sync that removes orphans would delete the shapes of the others.
        var error = Assert.Throws<ShapeException>(() => new ShapeRegistry().Add(new LoadsInPart()));
        Assert.Contains("Halved", error.Message, StringComparison.Ordinal);
        Assert.Contains("Missing.Dependency", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Replacing_a_shape_keeps_its_place()
    {
        var registry = new ShapeRegistry();
        var place = registry.All.ToList().IndexOf(Shapes.Get<PathNode>());
        registry.Replace<PathNodeShape>();
        Assert.Same(Shapes.Get<PathNodeShape>(), registry.All[place]);
        Assert.Equal(13, registry.All.Count);
    }

    [Fact]
    public void Adding_twice_changes_nothing()
    {
        var registry = new ShapeRegistry().Add<Topic>().Add<Topic>().Add<Section>();
        Assert.Equal([Shapes.Get<Topic>(), Shapes.Get<Section>()], registry.All.Skip(13));
    }

    [Fact]
    public async Task A_registry_can_be_read_while_shapes_are_added()
    {
        var registry = new ShapeRegistry();
        await Task.WhenAll(
            Task.Run(() => Enumerable.Range(0, 500).Sum(_ => registry.All.Count)),
            Task.Run(() => registry.Add<Topic>().Add<Section>().Add<Article>().Add<Part>()),
            Task.Run(() => registry.Add<Part>().Add<Article>().Add<Section>().Add<Topic>()));
        Assert.Equal(17, registry.All.Count);
    }

    [Fact]
    public void Text_that_is_no_Unicode_has_no_Turtle() =>
        Assert.Throws<ShapeException>(() => ShapeTurtle.Write([new NodeData("urn:s") { { "label", "a\ud800b" } }]));

    [Fact]
    public void A_path_can_be_as_long_as_it_needs()
    {
        // Every step is a list cell within the one before.
        var path = PathCell(20);
        var shape = new NodeData("urn:s") { { "properties", new[] { new NodeData("urn:s.a") { { "path", path }, { "label", "a" } } } } };
        Assert.Contains("(" + string.Concat(Enumerable.Repeat(" <urn:p>", 20)) + " )", ShapeTurtle.Write([shape]), StringComparison.Ordinal);

        static object PathCell(int steps) => new NodeData(typeof(List))
        {
            { "first", Node.Ref("urn:p") },
            { "rest", steps == 1 ? Node.Ref("http://www.w3.org/1999/02/22-rdf-syntax-ns#nil") : PathCell(steps - 1) },
        };
    }

    [Fact]
    public void What_says_nothing_in_a_shape_given_as_data_changes_neither_hash_nor_Turtle()
    {
        const string iri = "https://x.org/S";
        static NodeData Property(string label) => new($"{iri}.{label}") { { "path", Node.Ref("https://x.org/" + label) }, { "label", label } };

        var blank = new NodeData(iri)
        {
            { "description", "" }, { "name", "" }, { "dependent", false }, { "sharedTargetClass", false }, { "closed", false },
            { "ignoredProperties", Array.Empty<Shape>() }, { "targetSubjectsOf", Array.Empty<Shape>() }, { "message", Array.Empty<string>() },
            { "andShapes", Node.List([]) }, { "xoneShapes", Node.List([]) }, { "deactivated", false },
            {
                "properties", new[]
                {
                    With(Property("a"), ("name", ""), ("description", ""), ("flags", ""), ("pattern", "a/b"), ("defaultValue", ""), ("hasValue", ""),
                        ("contains", false), ("uniqueLang", false), ("displayHidden", false), ("message", Array.Empty<string>()),
                        ("properties", Array.Empty<NodeData>()), ("in", Array.Empty<string>()), ("minCount", 0)),
                    With(Property("b"), ("pattern", ""), ("message", new[] { "" }), ("in", new[] { "" })),
                }
            },
        };
        var stated = new NodeData(iri)
        {
            { "closed", false }, { "deactivated", false },
            {
                "properties", new[]
                {
                    With(Property("a"), ("pattern", @"a\/b"), ("defaultValue", ""), ("hasValue", ""), ("uniqueLang", false),
                        ("displayHidden", false), ("in", Array.Empty<string>()), ("minCount", 0)),
                    With(Property("b"), ("pattern", "(?:)"), ("message", new[] { "" }), ("in", new[] { "" })),
                }
            },
        };

        // The hash is the one core gives the first.
        Assert.Equal("3c979c1152c5ab45f49bbf48b6c123fd60f27fb9de21cfc0849f12dce466f608", ShapeHash.Of(blank));
        Assert.Equal(ShapeHash.Of(stated), ShapeHash.Of(blank));
        Assert.Equal(ShapeTurtle.Write([stated]), ShapeTurtle.Write([blank]));

        static NodeData With(NodeData data, params (string Label, object Value)[] values)
        {
            foreach (var (label, value) in values)
            {
                data.Add(label, value);
            }

            return data;
        }
    }

    [Fact]
    public async Task Removing_all_other_shapes_needs_shapes_of_your_own()
    {
        var dataset = new RecordingDataset();
        var error = await Assert.ThrowsAsync<ShapeException>(() => dataset.SyncShapesAsync(new() { Registry = new ShapeRegistry(), Orphans = OrphanScope.All }));
        Assert.Contains("Shapes.Register", error.Message, StringComparison.Ordinal);
        Assert.Empty(dataset.Envelopes);

        // The others do what core does, and delete no orphan.
        foreach (var orphans in new[] { OrphanScope.None, OrphanScope.OwnedNamespaces })
        {
            var plan = await dataset.PlanShapeSyncAsync(new() { Registry = new ShapeRegistry(), Orphans = orphans });
            Assert.Equal(13, plan.Count);
            Assert.DoesNotContain(plan, step => step.IsRemoval);
        }
    }

    [Fact]
    public async Task A_cancelled_sync_leaves_no_shape_half_written()
    {
        using var stop = new CancellationTokenSource();
        var dataset = new CancellingDataset(stop);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => dataset.SyncShapesAsync(new() { Registry = new ShapeRegistry().Add<Topic>(), Force = true }, stop.Token));
        Assert.Collection(
            dataset.Operations,
            first => Assert.Equal("deleteQuery", first),
            second => Assert.Equal("createQuery", second));
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("[]")]
    public async Task A_store_may_answer_nothing(string answer)
    {
        var dataset = new AnsweringDataset(answer);
        Assert.Equal(14, (await dataset.PlanShapeSyncAsync(new() { Registry = new ShapeRegistry().Add<Topic>(), Orphans = OrphanScope.All })).Count);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("[1]")]
    [InlineData("""[{"shapeHash":"x"}]""")]
    public async Task Another_answer_is_refused(string answer) =>
        await Assert.ThrowsAsync<AnswerException>(() => new AnsweringDataset(answer).SyncShapeAsync<Topic>());

    /// <summary>Cancels while it deletes.</summary>
    private sealed class CancellingDataset(CancellationTokenSource stop) : TestDataset
    {
        public List<string> Operations { get; } = [];

        protected override async Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Operations.Add(method);
            await stop.CancelAsync();
            return method == "deleteQuery" ? Json("""{"deleted":[],"count":0}""") : Json("""{"id":"urn:a"}""");
        }
    }

    private sealed class AnsweringDataset(string answer) : TestDataset
    {
        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken) =>
            Task.FromResult(answer.Length == 0 ? default : Json(answer));
    }

    private sealed class LoadsInPart : Assembly
    {
        public override AssemblyName GetName() => new("Halved");

        public override Type[] GetTypes() => throw new ReflectionTypeLoadException(
            [typeof(Topic), null], [new FileNotFoundException("Could not load file or assembly 'Missing.Dependency'.")]);
    }
}

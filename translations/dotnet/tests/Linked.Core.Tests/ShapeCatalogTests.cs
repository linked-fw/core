using System.Text.Json;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the cases of the contract do not say about catalogs, and shapes given as data.</summary>
public class ShapeCatalogTests
{
    private const string Task_ = "https://example.org/shape/Task";

    private static readonly ShapeCatalog Main = ShapeCatalog.FromJson(
        """
        {"a": {"id": "https://example.org/shape/Task", "label": "Task", "targetClass": {"id": "https://example.org/Task"}, "propertyShapes": [
          {"id": "https://example.org/shape/Task/title", "label": "title", "path": {"id": "https://example.org/title"}, "minCount": 1, "maxCount": 1, "maxLength": 5,
           "pattern": "^\\S", "datatype": {"id": "http://www.w3.org/2001/XMLSchema#string"}},
          {"label": "state", "path": "ex:state", "maxCount": 1, "in": ["open", "done"]},
          {"label": "owner", "path": {"seq": [{"id": "https://example.org/a"}, {"inv": {"id": "https://example.org/b"}}]}, "maxCount": 1, "valueShape": {"id": "https://linked.cm/shape/core/Person"}},
          {"label": "lost", "path": {"id": "https://example.org/lost"}, "valueShape": {"id": "https://example.org/shape/Lost"}},
          {"label": "steps", "path": {"id": "https://example.org/steps"}, "class": {"id": "https://example.org/Task"}}]},
         "b": {"id": "https://linked.cm/shape/core/Person", "label": "Person", "propertyShapes": [{"label": "name", "path": {"id": "https://example.org/name"}, "maxCount": 1}]}}
        """,
        "main");

    static ShapeCatalogTests() => ContractTests.Prepare();

    [Fact]
    public async Task A_scope_stays_in_its_task_and_thread()
    {
        var started = new TaskCompletionSource();
        var inside = ShapeCatalog.With(Main, async () =>
        {
            Assert.Same(Main, ShapeCatalog.Current);
            started.SetResult();
            await Task.Delay(20);
            Assert.Same(Main, ShapeCatalog.Current);
            await Task.Run(() => Assert.Same(Main, ShapeCatalog.Current));
            return Shapes.Open(Task_).Select(["title"]).ToJson();
        });

        Assert.Null(ShapeCatalog.Current);
        await Task.WhenAll(Enumerable.Range(0, 50).Select(i => Task.Run(async () =>
        {
            Assert.Null(ShapeCatalog.Current);
            var other = ShapeCatalog.FromJson("[]", $"other-{i}");
            await ShapeCatalog.With(other, async () =>
            {
                await Task.Yield();
                Assert.Same(other, ShapeCatalog.Current);
                Assert.Throws<ShapeException>(() => Shapes.Open(Task_));
            });
            Assert.Null(ShapeCatalog.Current);
        })));
        await started.Task;
        Assert.Contains("title", await inside, StringComparison.Ordinal);

        Assert.Throws<InvalidOperationException>(() => ShapeCatalog.With(Main, () => throw new InvalidOperationException()));
        Assert.Null(ShapeCatalog.Current);
    }

    [Fact]
    public void A_class_with_the_iri_of_a_shape_of_the_catalog_is_refused_inside_it()
    {
        ShapeCatalog.With(Main, () =>
        {
            Assert.Contains("'main'", Assert.Throws<ShapeException>(() => Person.Select(p => p.Hobby)).Message, StringComparison.Ordinal);
            Assert.Throws<ShapeException>(() => FieldSet.For<Person>("hobby"));
            Assert.Contains("hobby", ShapeCatalog.With(null, () => Person.Select(p => p.Hobby)).ToJson(), StringComparison.Ordinal);

            // Another class is what it is everywhere.
            Assert.Equal(ShapeCatalog.With(null, () => Pet.Select(p => p.BestFriend)).ToJson(), Pet.Select(p => p.BestFriend).ToJson());
        });
    }

    [Fact]
    public void Queries_have_the_same_form_as_on_a_class()
    {
        var task = Main.Open(Task_);
        Assert.Equal(
            """{"v":"1.10","shape":"https://example.org/shape/Task","fields":["title",{"owner":["name"]}],"where":{"state":"open"}}""",
            task.Select(t => new object?[] { t.Get<string>("title"), t.Get<Shape>("owner").Select(o => o.Get<string>("name")) })
                .Where(t => t.Get<string>("state") == "open").ToJson());
        Assert.Equal(["title", "owner.name"], FieldSet.For(task.Metadata, "title", "owner.name").Paths);
        Assert.Equal("""{"v":"1.10","shape":"https://example.org/shape/Task","fields":["lost"]}""", task.Select(["lost"]).ToJson());
        Assert.Contains("shape/Lost", Assert.Throws<QueryException>(() => task.Select(t => t.Get<Shape>("lost").Get<string>("name"))).Message, StringComparison.Ordinal);
        Assert.Contains("no class", Assert.Throws<QueryException>(() => task.Select(t => ((Person)t.Get<Shape>("owner")).Name)).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Data_is_checked_by_the_shape_of_the_catalog()
    {
        var task = Main.Open(Task_);
        Assert.Equal(
            """{"v":"1.10","op":"create","shape":"https://example.org/shape/Task","data":{"title":"abc","owner":{"name":"Moa"}}}""",
            task.Create(new NodeData { { "title", "abc" }, { "owner", new NodeData { { "name", "Moa" } } } }).ToJson());
        foreach (var wrong in new NodeData[]
        {
            [], new() { { "title", "abcdef" } }, new() { { "title", " a" } }, new() { { "title", 1 } }, new() { { "title", "a" }, { "state", "gone" } },
            new() { { "title", "a" }, { "owner", new NodeData { { "hobby", "x" } } } }, new() { { "title", "a" }, { "owner", new Person { Name = "Moa" } } },
        })
        {
            Assert.Throws<ShapeValidationException>(() => task.Create(wrong).ToJson());
        }
    }

    [Fact]
    public async Task An_answer_is_read_by_the_shape_of_the_catalog()
    {
        await using var server = new TestServer("""[{"id":"urn:a","title":"x","owner":{"id":"urn:moa","name":"Moa"}}]""");
        var row = Assert.Single(await Main.Open(Task_).Select(["title", "owner.name"]).ExecAsync(new RemoteDataset(server.Url)));
        Assert.Equal(("urn:a", "x", "Moa"), (row.Id, row.Get<string>("title"), row.Get<Row>("owner")!.Get<string>("name")));
    }

    [Fact]
    public async Task A_sync_does_not_run_in_a_catalog() => await ShapeCatalog.With(Main, async () =>
    {
        await Assert.ThrowsAsync<ShapeException>(() => new RecordingDataset().SyncShapesAsync());
        await Assert.ThrowsAsync<ShapeException>(() => new RecordingDataset().SyncShapeAsync<Pet>());
        Assert.Throws<ShapeException>(() => Main.Open(Task_).Metadata.ToNodeData());
    });

    [Theory]
    [InlineData("nope")]
    [InlineData("1")]
    [InlineData("[1]")]
    [InlineData("[{}]")]
    [InlineData("""[{"id": 1}]""")]
    [InlineData("""[{"id": "\ud800"}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": {}}]""")]
    [InlineData("""[{"id": "urn:a", "extends": {"id": "urn:a"}}]""")]
    [InlineData("""[{"id": "urn:a", "extends": {"id": "urn:b"}}, {"id": "urn:b", "extends": {"id": "urn:a"}}]""")]
    [InlineData("""[{"id": "urn:a", "extends": "urn:b"}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"path": {"id": "urn:p"}}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "$id", "path": {"id": "urn:p"}}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p"}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"id": "urn:p> ?x"}}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": "ex:a/ex:b"}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"seq": []}}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"other": {"id": "urn:p"}}}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"id": "urn:p"}, "pattern": "("}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"id": "urn:p"}, "maxCount": 1.5}]}]""")]
    [InlineData("""[{"id": "urn:a", "propertyShapes": [{"label": "p", "path": {"id": "urn:p"}}, {"label": "p", "path": {"id": "urn:q"}}]}]""")]
    public void Shapes_that_cannot_be_used(string json) => Assert.Throws<ShapeException>(() => ShapeCatalog.FromJson(json));

    [Fact]
    public void Shapes_that_extend_each_other_without_end()
    {
        var many = Enumerable.Range(0, 5000).Select(i => new { id = $"urn:{i}", extends = new { id = $"urn:{i + 1}" } });
        Assert.Throws<ShapeException>(() => ShapeCatalog.FromJson(JsonSerializer.Serialize(many)));
    }

    /// <summary>The case shape-hash.shapes/Sparse of the next contract: move it to the other cases once the pinned one has it.</summary>
    [Fact]
    public void A_shape_given_as_data_that_says_little() =>
        Assert.Equal("67cf6e1d89358795a98911b07033f2dac8da1b85bebbb5f14cc4be4e5ce1b708", ShapeHash.Of(GivenAsData.Sparse));
}

using System.Text.Json;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the cases of the contract leave open about the sync of shapes as graphs.</summary>
[Collection(ProcessCollection.Name)]
public sealed class ShapeGraphSyncTests : IDisposable
{
    private const string NoGraphs = """{"error":"no graphs here","code":"unsupported-query-kind"}""";
    private const string KeepIncoming = """{"error":"keepIncoming is not for clients"}""";
    private const string Made = """{"id":"urn:made","graph":"urn:made","changed":true}""";

    private readonly Warnings _warnings = new();
    private readonly ShapeRegistry _registry = new();

    static ShapeGraphSyncTests() => ContractTests.Prepare();

    public ShapeGraphSyncTests() => _registry.Add<Metric>().Add<Topic>();

    public void Dispose()
    {
        LinkedStorage.SetDefaultDataset(null);
        LinkedStorage.UnsetDatasetForShape(typeof(Topic));
        _warnings.Dispose();
    }

    [Fact]
    public void A_shape_given_as_data_that_no_node_can_conform_to_gives_a_warning()
    {
        using var warnings = new Warnings();
        ShapeCatalog.FromJson(
            """
            [{"id": "urn:Base", "label": "Base", "propertyShapes": [
               {"label": "name", "path": {"id": "urn:name"}, "minCount": 1}, {"label": "old", "path": {"id": "urn:old"}, "minCount": 1, "deactivated": true}]},
             {"id": "urn:Between", "label": "Between", "extends": {"id": "urn:Base"}, "propertyShapes": [{"label": "name", "path": {"id": "urn:name"}}]},
             {"id": "urn:Sub", "label": "Sub", "extends": {"id": "urn:Between"}, "propertyShapes": [
               {"label": "name", "path": {"id": "urn:name"}, "maxCount": 0}, {"label": "old", "path": {"id": "urn:old"}, "maxCount": 0}]}]
            """,
            "main");

        Assert.Equal(
            "No node can conform to the property 'name' of the shape <urn:Sub>: MaxCount 0 is below the MinCount 1 of Base, which requires the property. " +
            "Make it optional in Base, or do not extend Base.", Assert.Single(warnings.Texts));
    }

    [Fact]
    public async Task Through_a_data_server_old_shapes_stay_with_a_warning()
    {
        var stored = Shapes.Get<Metric>().Id;
        await using var server = new TestServer(request => Task.FromResult(
            request.Line.Contains("deleteQuery", StringComparison.Ordinal) ? new Reply(400, KeepIncoming)
            : !request.Line.Contains("readQuery", StringComparison.Ordinal) ? Made
            : request.Body.Contains("contentHash", StringComparison.Ordinal) ? "[]"
            : $$"""[{"id":"{{stored}}","shapeHash":"old"}]"""));
        var result = await new RemoteDataset(server.Url).SyncShapeGraphsAsync(new() { Registry = _registry });
        Assert.Equal(_registry.Packages, result.Written);
        Assert.Equal(0, result.Cleaned);
        Assert.Contains($"<{stored}>", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        Assert.Single(server.Received, r => r.Line.Contains("deleteQuery", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_store_that_wrote_a_graph_is_not_given_the_shapes_one_by_one()
    {
        var graphs = 0;
        await using var server = new TestServer(request => Task.FromResult<Reply>(
            request.Line.Contains("readQuery", StringComparison.Ordinal) ? "[]"
            : request.Line.Contains("graphQuery", StringComparison.Ordinal) && graphs++ == 0 ? Made
            : new Reply(501, NoGraphs)));
        Assert.True(_registry.Packages.Count > 1);
        var error = await Assert.ThrowsAsync<GraphQueryException>(() => new RemoteDataset(server.Url).SyncShapeGraphsAsync(new() { Registry = _registry }));
        Assert.Equal(GraphQueryException.Unsupported, error.Code);
        Assert.DoesNotContain(server.Received, r => r.Line.Contains("createQuery", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Without_graphs_a_data_server_says_what_to_do()
    {
        await using var server = new TestServer(request => Task.FromResult<Reply>(
            request.Line.Contains("readQuery", StringComparison.Ordinal) ? "[]"
            : request.Line.Contains("graphQuery", StringComparison.Ordinal) ? new Reply(501, NoGraphs)
            : new Reply(400, KeepIncoming)));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        var result = await LinkedStorage.SyncShapeGraphsAsync(new() { Registry = _registry });
        Assert.Empty(result.Synced);
        var error = Assert.Throws<DatasetException>(() => result.ThrowIfFailed());
        Assert.Contains("use a dataset that talks to the store itself", error.Message, StringComparison.Ordinal);
        Assert.Contains(server.Url, error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_dataset_that_fails_does_not_stop_the_others()
    {
        await using var server = new TestServer(request => Task.FromResult<Reply>(request.Line.Contains("readQuery", StringComparison.Ordinal) ? "[]" : Made));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(TestServer.ClosedUrl()));
        LinkedStorage.SetDatasetForShapes(new RemoteDataset(server.Url), typeof(Topic));
        var result = await LinkedStorage.SyncShapeGraphsAsync(new() { Registry = _registry });
        Assert.IsType<RemoteDatasetUnreachableException>(Assert.Single(result.Failed).Error);
        Assert.Equal([Packages.FieldNotes], Assert.Single(result.Synced).Result.Written);
        Assert.Throws<DatasetException>(() => result.ThrowIfFailed());
    }

    [Fact]
    public async Task What_cannot_be_meant_is_refused_before_anything_is_sent()
    {
        await using var server = new TestServer();
        var dataset = new RemoteDataset(server.Url);
        foreach (var graph in new[] { "shapes", "urn:x-arq:DefaultGraph", "https://linked.cm/pkg/people/graph/shapes" })
        {
            await Assert.ThrowsAsync<DatasetException>(() => dataset.SyncShapeGraphsAsync(new() { Registry = _registry, AppGraph = new(graph) }));
        }

        // Nothing is known, so every graph of another program would be an orphan.
        await Assert.ThrowsAsync<ShapeException>(() => dataset.SyncShapeGraphsAsync(new() { Registry = new(), DropOrphans = true }));
        Assert.Empty(server.Received);
    }

    [Fact]
    public async Task A_package_can_bring_its_own_text()
    {
        const string Text = "<urn:s> a <http://www.w3.org/ns/shacl#NodeShape> .\n";
        await using var server = new TestServer(request => Task.FromResult<Reply>(request.Line.Contains("readQuery", StringComparison.Ordinal) ? "[]" : Made));
        var own = Packages.Core;
        await new RemoteDataset(server.Url).SyncShapeGraphsAsync(new() { Registry = _registry, Packages = [own], TurtleOf = name => name == own ? Text : null });
        Assert.Contains(JsonSerializer.Serialize(Text)[1..^1].Replace("\\u003C", "<", StringComparison.Ordinal).Replace("\\u003E", ">", StringComparison.Ordinal),
            Assert.Single(server.Received, r => r.Line.Contains("graphQuery", StringComparison.Ordinal)).Body, StringComparison.Ordinal);
    }
}

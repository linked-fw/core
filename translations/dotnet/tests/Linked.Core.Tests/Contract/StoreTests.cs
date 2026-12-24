using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>store</c>: what a data server is sent, and what its answers become. The server is a real one, on this machine.</summary>
[Collection(ProcessCollection.Name)]
public partial class StoreTests
{
    static StoreTests() => ContractTests.Prepare();

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("store");

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task Case(string id)
    {
        if (!ContractFiles.Layer("store").TryGetValue(id, out var expected))
        {
            return;
        }

        var steps = expected.GetProperty("steps").EnumerateArray().ToList();
        var (exchanges, closed) = (new Queue<JsonElement>(), TestServer.ClosedUrl());
        string? url = null;
        await using var server = new TestServer(_ => Task.FromResult(ReplyOf(exchanges.Dequeue().GetProperty("answer"), url!)));
        url = server.Url;
        var dataset = Dataset(expected, server.Url, closed);
        foreach (var step in steps)
        {
            exchanges = new(step.GetProperty("exchanges").EnumerateArray());
            var sent = exchanges.Select(e => e.GetProperty("request")).ToList();
            JsonElement answer = default;
            using var user = step.TryGetProperty("contexts", out var contexts) && contexts.TryGetProperty("user", out var node)
                ? QueryContext.Set("user", node.GetString()!) : null;
            var error = await Record.ExceptionAsync(async () => answer = await CallAsync(dataset, step));

            // Where core is silent or says less, the contract has a rule for libraries.
            var rule = step.TryGetProperty("library", out var library) ? library.GetString() : null;
            if (rule is "unknown" or "rolledBack")
            {
                Assert.Equal(rule == "unknown", Assert.IsAssignableFrom<RemoteDatasetException>(error).MayHaveRun);
            }

            if (step.TryGetProperty("error", out var wrong))
            {
                Assert.NotNull(error);
                Same(wrong, error, server.Url, closed);
            }
            else if (rule is "unknown" or "error")
            {
                Assert.IsType<RemoteDatasetException>(error);
            }
            else
            {
                Assert.Null(error);
                Assert.True(
                    step.TryGetProperty("nothing", out _) ? answer.ValueKind is JsonValueKind.Undefined : JsonNode.DeepEquals(Json(step.GetProperty("value")), JsonNode.Parse(answer.GetRawText())),
                    $"Got {answer}");
            }

            Assert.Equal(sent.Count, server.Received.Count);
            Assert.All(sent, request => Same(request, server.Received.TryDequeue(out var received) ? received : null));
            Assert.Equal(step.GetProperty("supports").EnumerateArray().Select(s => s.GetString()), dataset.Supports);
        }
    }

    private static RemoteDataset Dataset(JsonElement expected, string url, string closed)
    {
        var config = expected.GetProperty("config");
        var at = config.GetProperty("url").GetString()!.Replace("{base}", url, StringComparison.Ordinal).Replace("{closed}", closed, StringComparison.Ordinal);
        Func<Uri, CancellationToken, Task<UserToken?>>? userToken = null;
        if (expected.TryGetProperty("userToken", out var given) && !config.TryGetProperty("forwardUserToken", out _) && given.GetProperty("context").GetString() == "http")
        {
            // A program that asks nobody, and one that is told not to, sets no hook.
            userToken = (_, _) => given.TryGetProperty("throws", out var _) ? throw new IOException("no token")
                : Task.FromResult(given.GetProperty("answers") is { ValueKind: JsonValueKind.Object } answers
                    ? new UserToken(answers.GetProperty("x-linked-user-token").GetString()!, answers.TryGetProperty("DPoP", out var proof) ? proof.GetString()! : "")
                    : null);
        }

        return new(at, config.TryGetProperty("token", out var token) ? token.GetString() : null) { UserToken = userToken };
    }

    private static async Task<JsonElement> CallAsync(RemoteDataset dataset, JsonElement step)
    {
        string Argument() => step.GetProperty("args")[0].GetString()!;
        switch (step.GetProperty("call").GetString())
        {
            case "init":
                await Task.WhenAll(Enumerable.Range(0, step.TryGetProperty("together", out var times) ? times.GetInt32() : 1).Select(_ => dataset.InitAsync()));
                return dataset.Info!.Value;
            case "beginTransaction":
                return JsonSerializer.SerializeToElement(await dataset.BeginTransactionAsync());
            case "commit":
                await dataset.CommitAsync(Argument());
                return default;
            case "rollback":
                await dataset.RollbackAsync(Argument());
                return default;
            default:
                // The store sends what it is given; what a query may be sent to is the router's to say.
                var query = step.GetProperty("query").GetString()!;
                var wire = ContractFiles.Cases[query].Wire!;
                return await (Method(wire) switch
                {
                    "create" => dataset.CreateQueryAsync(wire),
                    "update" or "upsert" => dataset.UpdateQueryAsync(wire),
                    "delete" => dataset.DeleteQueryAsync(wire),
                    "graph" => dataset.GraphQueryAsync(wire),
                    _ => dataset.ReadQueryAsync(wire),
                });
        }
    }

    private static string Method(string wire)
    {
        var query = JsonSerializer.Deserialize<JsonElement>(wire);
        return query.TryGetProperty("kind", out var kind) ? kind.GetString()!.StartsWith("graph_", StringComparison.Ordinal) ? "graph" : "read"
            : query.TryGetProperty("op", out var op) ? op.GetString()! : "read";
    }

    private static Reply ReplyOf(JsonElement answer, string url) => answer.ValueKind == JsonValueKind.String
        ? answer.GetString() switch { "closed" => Reply.Closed, "closed-in-headers" => Reply.ClosedInHeaders, var other => throw new NotSupportedException(other) }
        : new(
        answer.GetProperty("status").GetInt32(),
        answer.TryGetProperty("body", out var body) ? body.GetString() : null,
        answer.TryGetProperty("headers", out var headers)
            ? headers.EnumerateObject().ToDictionary(h => h.Name, h => h.Value.GetString()!.Replace("{base}", url, StringComparison.Ordinal))
            : null)
        {
            Cut = answer.TryGetProperty("cut", out var cut) && cut.GetBoolean(),
        };

    /// <summary>The store hands on the JSON of the server; that it is read as a date is the matter of <see cref="ResultTests"/>.</summary>
    private static JsonNode? Json(JsonElement value) => JsonNode.Parse(DateValue().Replace(value.GetRawText(), "{\"__dt\":$1}"));

    [GeneratedRegex("""\{\s*"@type":\s*"xsd:dateTime",\s*"@value":\s*("[^"]*")\s*\}""")]
    private static partial Regex DateValue();

    private static void Same(JsonElement expected, Received? received)
    {
        Assert.NotNull(received);
        Assert.Equal($"{expected.GetProperty("method").GetString()} {expected.GetProperty("path").GetString()} HTTP/1.1", received.Line);
        Assert.Equal(expected.GetProperty("body").GetString(), received.Body);
        var recorded = ContractFiles.Find("store.json")!.Value.GetProperty("headers").EnumerateArray().Select(h => h.GetString()!).ToHashSet();
        Assert.Equal(
            expected.GetProperty("headers").EnumerateObject().Select(h => (h.Name, h.Value.GetString()!)).Order(),
            received.Headers.Where(h => recorded.Contains(h.Key)).Select(h => (h.Key, h.Value)).Order());
    }

    private static void Same(JsonElement expected, Exception error, string url, string closed)
    {
        string? Text(string key) => expected.TryGetProperty(key, out var text)
            ? text.GetString()!.Replace("{base}", url, StringComparison.Ordinal).Replace("{closed}", closed, StringComparison.Ordinal) : null;
        Assert.Equal(expected.GetProperty("name").GetString() switch
        {
            "RemoteDatasetError" => typeof(RemoteDatasetException),
            "RemoteDatasetUnauthorizedError" => typeof(RemoteDatasetUnauthorizedException),
            "RemoteDatasetUnreachableError" => typeof(RemoteDatasetUnreachableException),
            "GraphQueryError" => typeof(GraphQueryException),
            "UnresolvedContextError" => typeof(UnresolvedContextException),
            _ => typeof(DatasetException),
        }, error.GetType());
        if (error is UnresolvedContextException unset)
        {
            Assert.Equal("user", unset.Name);
        }
        else if (error is DatasetException { InnerException: null } && Text("message") is { } path && path.Contains("query context", StringComparison.Ordinal))
        {
            Assert.Contains("Read the value first", error.Message, StringComparison.Ordinal);
        }
        else if (Text("message") is { } message)
        {
            Assert.StartsWith(message, error.Message, StringComparison.Ordinal);
            Assert.True(message == error.Message || error is RemoteDatasetException { MayHaveRun: true }, error.Message);
        }
        else if (error is RemoteDatasetException { Status: 0 })
        {
            // The words are the library's own: "cannot reach" would be untrue of a server that has the request.
            Assert.Contains(url, error.Message.Replace(closed, url, StringComparison.Ordinal), StringComparison.Ordinal);
        }
        else
        {
            Assert.StartsWith(Text("messageStart")!, error.Message, StringComparison.Ordinal);
        }

        if (error is RemoteDatasetException remote)
        {
            Assert.Equal((Text("url"), Text("code")), (remote.Url, remote.Code));
            Assert.Equal(expected.GetProperty("status").GetInt32(), remote.Status);
        }
        else if (error is GraphQueryException graph)
        {
            Assert.Equal((Text("graph"), Text("code")), (graph.Graph, graph.Code));
            Assert.Equal(expected.GetProperty("cause").GetProperty("status").GetInt32(), Assert.IsType<RemoteDatasetException>(graph.InnerException).Status);
        }
    }
}

using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>routing</c>: which store gets which query, and what a transaction does.</summary>
[Collection(ProcessCollection.Name)]
public class RoutingTests
{
    static RoutingTests() => ContractTests.Prepare();

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("routing");

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task Case(string id)
    {
        if (!ContractFiles.Layer("routing").TryGetValue(id, out var expected))
        {
            return;
        }

        using var run = new Run(expected.GetProperty("stores"));
        await run.StepsAsync(expected.GetProperty("steps"));
    }

    private sealed class Run : IDisposable
    {
        private readonly List<(string Store, string Method, string Query)> _sent = [];
        private readonly Queue<JsonElement> _answers = new();
        private readonly Dictionary<string, Store> _stores;
        private readonly Dictionary<string, LinkedTransaction> _transactions = [];
        private readonly Warnings _warnings = new();

        public Run(JsonElement stores)
        {
            _stores = stores.EnumerateObject().ToDictionary(s => s.Name, s => new Store(s.Name, this, s.Value.TryGetProperty("without", out _))
            {
                Supports = [.. s.Value.GetProperty("supports").EnumerateArray().Select(f => f.GetString()!)],
            });
        }

        public void Dispose()
        {
            LinkedStorage.SetDefaultDataset(null);
            foreach (var shape in new[] { "Person", "Metric", "Employee", "Pet", "NamedGraph", "OntologyGraph" })
            {
                LinkedStorage.UnsetDatasetForShape(ShapeCalled(shape));
            }

            _warnings.Dispose();
        }

        public async Task StepsAsync(JsonElement steps)
        {
            foreach (var step in steps.EnumerateArray())
            {
                await StepAsync(step);
            }
        }

        private static Type ShapeCalled(string name) =>
            typeof(Person).Assembly.GetType($"Linked.Tests.Fixtures.{name}") ?? typeof(Shape).Assembly.GetType($"Linked.{name}", throwOnError: true)!;

        private async Task StepAsync(JsonElement step)
        {
            string? Text(string key) => step.TryGetProperty(key, out var text) ? text.GetString() : null;
            var exchanges = step.GetProperty("sent").EnumerateArray().ToList();
            exchanges.ForEach(_answers.Enqueue);
            _sent.Clear();
            _warnings.Texts.Clear();
            var transaction = (Text("tx") ?? Text("in")) is { } tx ? _transactions.GetValueOrDefault(tx) : null;
            object? value = null;
            var hasValue = step.TryGetProperty("value", out var expected);
            var error = await Record.ExceptionAsync(async () =>
            {
                switch (Text("do"))
                {
                    case "default":
                        LinkedStorage.SetDefaultDataset(Text("store") is { } name ? _stores[name] : null);
                        break;
                    case "pin":
                        LinkedStorage.SetDatasetForShapes(_stores[Text("store")!], [.. step.GetProperty("shapes").EnumerateArray().Select(s => ShapeCalled(s.GetString()!))]);
                        break;
                    case "unpin":
                        LinkedStorage.UnsetDatasetForShape(ShapeCalled(Text("shape")!));
                        break;
                    case "stores":
                        value = LinkedStorage.GetDatasets().Select(d => d.ToString()!);
                        break;
                    case "storeOf":
                        value = LinkedStorage.GetDatasetForShapeClass(ShapeCalled(Text("shape")!))?.ToString();
                        break;
                    case "begin":
                        _transactions[Text("tx")!] = transaction = LinkedStorage.Begin();
                        break;
                    case "commit":
                        await transaction!.CommitAsync();
                        break;
                    case "rollback":
                        await transaction!.RollbackAsync();
                        break;
                    case "nest":
                        // A transaction has no method that begins one.
                        Assert.DoesNotContain(typeof(LinkedTransaction).GetMethods(), m => m.ReturnType.ToString().Contains(nameof(LinkedTransaction), StringComparison.Ordinal));
                        break;
                    case "transaction":
                        value = await LinkedStorage.TransactionAsync(async begun =>
                        {
                            _transactions[Text("tx")!] = transaction = begun;
                            _answers.Clear();
                            await StepsAsync(step.GetProperty("steps"));
                            _warnings.Texts.Clear();
                            exchanges.ForEach(_answers.Enqueue);
                            _sent.Clear();
                            return Text("throws") is { } reason ? throw new IOException(reason) : hasValue ? expected.GetString() : null;
                        });
                        break;
                    default:
                        var query = (LinkedQuery)Corpus.Cases[Text("query")!]();
                        (hasValue, value) = await ResultTests.AnswerAsync(query, q => Text("in") is not null ? q.ExecAsync(transaction!)
                            : Text("to") is { } to ? q.ExecAsync(_stores[to])
                            : q.ExecAsync()) is { HasAnswer: true, Value: var answer } ? (hasValue, answer) : (false, null);
                        break;
                }
            });

            if (hasValue && expected.ValueKind == JsonValueKind.Null && exchanges.Exists(e => e.TryGetProperty("unset", out _)))
            {
                // Core's "not ready". The type is a list here, so it is an empty one.
                Assert.Null(error);
                Assert.Empty(Assert.IsAssignableFrom<System.Collections.IEnumerable>(value));
            }
            else if (step.TryGetProperty("error", out var wrong) && Text("do") != "nest")
            {
                Assert.NotNull(error);
                Same(wrong, exchanges, error);
            }
            else
            {
                Assert.Null(error);
                if (hasValue)
                {
                    if (value is IReadOnlyList<Triple> triples)
                    {
                        Assert.Equal(expected.EnumerateArray().Select(t => t.GetProperty("s").GetString()), triples.Select(t => t.Subject));
                        return;
                    }

                    Values.Same(expected, value);
                }
            }

            Assert.Equal(exchanges.Select(e => (e.GetProperty("store").GetString()!, e.GetProperty("method").GetString()!, Sent(e))), _sent);
            // Core says nothing when a function sends a query past its transaction; this library does.
            _warnings.Texts.RemoveAll(text => text.StartsWith("A query was run inside TransactionAsync", StringComparison.Ordinal));
            Assert.True((step.TryGetProperty("warnings", out var warnings) ? warnings.GetArrayLength() : 0) == _warnings.Texts.Count, string.Join('\n', _warnings.Texts));

            Assert.Equal(
                step.TryGetProperty("error", out var failed) && failed.TryGetProperty("outcomeUnknown", out var unknown) && unknown.GetBoolean(),
                error is DatasetException { MayHaveRun: true });
            if (Text("state") is { } state)
            {
                Assert.Equal(state, transaction!.State.ToString(), ignoreCase: true);
            }

            static string Sent(JsonElement exchange) => exchange.TryGetProperty("wire", out var wire) ? wire.GetString()!
                : exchange.TryGetProperty("txId", out var tx) ? tx.GetString()! : "";
        }

        /// <summary>What a store said is passed on as it is; the rest is the library's to put in words.</summary>
        private static void Same(JsonElement expected, List<JsonElement> exchanges, Exception error)
        {
            var message = expected.GetProperty("message").GetString()!;
            if (exchanges.Any(e => e.TryGetProperty("fails", out var fails) && fails.GetString() == message) || message == "no")
            {
                // An error of the function itself cannot say that a write may last, so the library puts one around it that does.
                error = message == "no" && error is TransactionEndedException { MayHaveRun: true, InnerException: { } own } ? own : error;
                Assert.Equal(message, error.Message);
                Assert.True(error.GetType() == typeof(IOException) || error.GetType() == typeof(DatasetException), error.ToString());
                return;
            }

            if (expected.GetProperty("name").GetString() is "TransactionEndedError")
            {
                Assert.IsType<TransactionEndedException>(error);
            }
            else if (expected.TryGetProperty("code", out var code))
            {
                Assert.Equal(code.GetString(), Assert.IsType<GraphQueryException>(error).Code);
            }
            else
            {
                Assert.True(expected.GetProperty("name").GetString() switch
                {
                    "ShapeValidationError" => error is ShapeValidationException,
                    "UnresolvedContextError" => error is UnresolvedContextException { Name: "user" },
                    _ => true,
                }, error.ToString());
                Assert.True(error is DatasetException or AnswerException or QueryException or ShapeValidationException, error.ToString());
            }

            if (expected.TryGetProperty("cause", out var cause))
            {
                Assert.Equal(cause.GetString(), error.InnerException!.Message);
            }
        }

        private sealed class Store(string name, Run run, bool withoutGraphs) : TestDataset
        {
            public override string ToString() => name;

            public override Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) =>
                withoutGraphs ? ((IDataset)new Least()).GraphQueryAsync(query, cancellationToken) : base.GraphQueryAsync(query, cancellationToken);

            protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
            {
                run._sent.Add((name, method, query));
                Assert.True(run._answers.TryDequeue(out var exchange), $"Nothing more should be sent, but this was: {name}.{method} {query}");
                if (exchange.TryGetProperty("unset", out var unset))
                {
                    // As RemoteDataset does: a read has no answer yet, and a write fails.
                    return method == "readQuery" ? Task.FromResult(Json("null")) : Task.FromException<JsonElement>(new UnresolvedContextException(unset.GetString()!));
                }

                return exchange.TryGetProperty("fails", out var failure) ? Task.FromException<JsonElement>(
                        exchange.TryGetProperty("outcomeUnknown", out var unknown) && unknown.GetBoolean()
                            ? new DatasetException(failure.GetString()!) { MayHaveRun = true } : new IOException(failure.GetString()))
                    : !exchange.TryGetProperty("answer", out var answer) ? Task.FromResult<JsonElement>(default)

                    // The case uses {"s": "a"} for a triple, and this library reads whole ones.
                    : Task.FromResult(!query.Contains("\"triples\"", StringComparison.Ordinal) ? answer : Json("[" + string.Join(",", answer.EnumerateArray().Select(t =>
                        """{"subject":{"id":"*"},"predicate":{"id":"urn:p"},"object":{"id":"urn:o"}}""".Replace("*", t.GetProperty("s").GetString(), StringComparison.Ordinal))) + "]"));
            }
        }

        /// <summary>A dataset with no more than it must have.</summary>
        private sealed class Least : IDataset
        {
            public IReadOnlyCollection<string> Supports => [];

            public Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default) => throw new NotSupportedException();

            public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => throw new NotSupportedException();

            public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) => throw new NotSupportedException();

            public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => throw new NotSupportedException();
        }
    }
}

using System.Reflection;
using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>results</c>: the JSON of an answer, read as what the query says.</summary>
public class ResultTests
{
    static ResultTests() => ContractTests.Prepare();

    /// <summary>What the answer has and the row of C# does not: the types of a node are no member of its class, and an empty array holds no id.</summary>
    private static readonly Dictionary<string, string[]> Unasked = new()
    {
        ["results.fields/all"] = ["type"],
        ["results.fields/all-datatypes"] = ["type"],
        ["results.nested/empty"] = ["friends"],
    };

    /// <summary>Queries the pinned contract does not have yet. With it they go to the corpus.</summary>
    private static readonly Dictionary<string, Func<LinkedQuery>> Coming = new()
    {
        ["values.dates/date-only-local"] = () => Metric.Create(new NodeData(Nodes.Entity("m3").Id!) { { "joinedOn", new DateTime(2024, 12, 30, 22, 0, 0, DateTimeKind.Utc) } }),
        ["where.equals/date-only-local"] = () => Metric.Select(m => m.Count).Where(m => m.Get<DateTime>("joinedOn") == new DateTime(2024, 2, 28, 22, 0, 0, DateTimeKind.Utc)),
    };

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("results");

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task Case(string id)
    {
        if (!ContractFiles.Layer("results").TryGetValue(id, out var expected))
        {
            return;
        }

        var query = Assert.IsAssignableFrom<LinkedQuery>((Corpus.Cases.GetValueOrDefault(expected.GetProperty("query").GetString()!) ?? Coming[expected.GetProperty("query").GetString()!])());
        var dataset = new AnsweringDataset(expected.GetProperty("answer").GetString()!);
        if (expected.TryGetProperty("misfit", out var field))
        {
            Assert.Equal(field.GetString(), (await Assert.ThrowsAsync<AnswerException>(() => query.ExecAsync(dataset))).Field);
        }
        else if (await AnswerAsync(query, q => q.ExecAsync(dataset)) is { HasAnswer: true, Value: var value })
        {
            Values.Same(id == "results.writes/create-local-day" ? AsDay(expected.GetProperty("value")) : expected.GetProperty("value"), value, Unasked.GetValueOrDefault(id, []));
        }
        else
        {
            // The answer to a write of many says nothing.
            Assert.Contains(query.GetType().Name.Split('`')[0], new[] { "UpdateQuery", "DeleteManyQuery" });
        }
    }

    /// <summary>The property is a <see cref="DateOnly"/>: the time of the answer has no place in it.</summary>
    private static JsonElement AsDay(JsonElement value) =>
        JsonSerializer.Deserialize<JsonElement>(value.GetRawText().Replace("T22:00:00.000Z", "T00:00:00.000Z", StringComparison.Ordinal));

    /// <summary>Awaits a query whose type is known only when the test runs.</summary>
    internal static async Task<(bool HasAnswer, object? Value)> AnswerAsync(LinkedQuery query, Func<LinkedQuery, Task> exec)
    {
        var task = exec(query);
        await task;
        return query.GetType().GetMethods().Any(m => m.Name == nameof(LinkedQuery.ExecAsync) && m.ReturnType.IsGenericType)
            ? (true, task.GetType().GetProperty("Result", BindingFlags.Public | BindingFlags.Instance)!.GetValue(task))
            : (false, null);
    }

    private sealed class AnsweringDataset(string answer) : TestDataset
    {
        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken) => Task.FromResult(Json(answer));
    }
}

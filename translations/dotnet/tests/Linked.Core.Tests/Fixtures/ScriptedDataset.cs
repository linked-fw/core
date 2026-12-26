using System.Text.Json;

namespace Linked.Tests.Fixtures;

/// <summary>A dataset that expects the exchanges of a contract case, one after the other, and answers as the case says.</summary>
internal sealed class ScriptedDataset : TestDataset
{
    private readonly Queue<JsonElement> _expected = new();

    public void Expect(JsonElement exchanges)
    {
        Assert.Empty(_expected);
        foreach (var exchange in exchanges.EnumerateArray())
        {
            _expected.Enqueue(exchange);
        }
    }

    public void ExpectNothingMore() => Assert.Empty(_expected);

    protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
    {
        Assert.True(_expected.TryDequeue(out var exchange), $"Nothing more should be sent, but this was: {query}");
        Assert.Equal(exchange.GetProperty("wire").GetString(), query);
        return exchange.TryGetProperty("fails", out var failure) ? Task.FromException<JsonElement>(new IOException(failure.GetString()))
            : Task.FromResult(exchange.TryGetProperty("answer", out var answer) ? answer : Json("""{"id":"urn:node","deleted":[],"count":0}"""));
    }
}

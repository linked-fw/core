using System.Text.Json;

namespace Linked.Tests.Fixtures;

/// <summary>A dataset that expects the exchanges of a contract case, one after the other, and answers as the case says.</summary>
internal sealed class ScriptedDataset : ILinkedDataset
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

    public Task<string> SendAsync(string envelope, CancellationToken cancellationToken = default)
    {
        Assert.True(_expected.TryDequeue(out var exchange), $"Nothing more should be sent, but this was: {envelope}");
        Assert.Equal(exchange.GetProperty("wire").GetString(), envelope);
        return exchange.TryGetProperty("fails", out var failure) ? Task.FromException<string>(new IOException(failure.GetString()))
            : Task.FromResult(exchange.TryGetProperty("answer", out var answer) ? answer.GetRawText() : "");
    }
}

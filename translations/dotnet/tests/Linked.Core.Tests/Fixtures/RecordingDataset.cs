using System.Text.Json;

namespace Linked.Tests.Fixtures;

/// <summary>A dataset that remembers what it was sent, and answers with something that fits any query of its kind.</summary>
internal sealed class RecordingDataset : TestDataset
{
    public List<string> Envelopes { get; } = [];

    protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
    {
        Envelopes.Add(query);
        var isOne = Json(query).TryGetProperty("one", out _) || Json(query).TryGetProperty("subject", out _);
        return Task.FromResult(Json(method switch
        {
            "readQuery" when query.Contains("\"op\":\"count\"", StringComparison.Ordinal) => "0",
            "readQuery" when query.Contains("\"op\":\"ask\"", StringComparison.Ordinal) => "false",
            "readQuery" => isOne && !query.Contains("\"kind\":\"triples", StringComparison.Ordinal) ? "null" : "[]",
            "deleteQuery" => """{"deleted":[],"count":0}""",
            "graphQuery" => """{"graph":"urn:graph","changed":true}""",
            _ => """{"id":"urn:node"}""",
        }));
    }
}

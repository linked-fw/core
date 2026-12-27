using System.Text.Json;

namespace Linked.Tests.Fixtures;

/// <summary>A dataset with one answer to everything.</summary>
internal sealed class AnsweringDataset(string answer) : TestDataset
{
    protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken) => Task.FromResult(Json(answer));
}

using System.Text.Json;

namespace Linked.Tests.Fixtures;

/// <summary>A dataset that supports everything and has one answer for all kinds of queries.</summary>
internal abstract class TestDataset : IDataset
{
    public virtual IReadOnlyCollection<string> Supports { get; init; } =
    [
        QueryFeatures.GroupBy, QueryFeatures.Min, QueryFeatures.Max, QueryFeatures.ShapelessDelete, QueryFeatures.TriplesPattern, QueryFeatures.Ask,
        QueryFeatures.Triples, QueryFeatures.TriplesTerms, QueryFeatures.Transactions, QueryFeatures.SharedNodes,
    ];

    public virtual Task InitAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;

    public Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default) => AnswerAsync("readQuery", query, cancellationToken);

    public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => AnswerAsync("createQuery", query, cancellationToken);

    public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) => AnswerAsync("updateQuery", query, cancellationToken);

    public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => AnswerAsync("deleteQuery", query, cancellationToken);

    public virtual Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) => AnswerAsync("graphQuery", query, cancellationToken);

    public async Task<string> BeginTransactionAsync(CancellationToken cancellationToken = default) =>
        (await AnswerAsync("beginTransaction", "", cancellationToken)).GetString()!;

    public Task CommitAsync(string transactionId, CancellationToken cancellationToken = default) => AnswerAsync("commit", transactionId, cancellationToken);

    public Task RollbackAsync(string transactionId, CancellationToken cancellationToken = default) => AnswerAsync("rollback", transactionId, cancellationToken);

    protected static JsonElement Json(string json) => JsonSerializer.Deserialize<JsonElement>(json);

    /// <param name="method">The method that was called.</param>
    /// <param name="query">The query, or the id of a transaction.</param>
    /// <param name="cancellationToken">Stops it.</param>
    protected abstract Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken);
}

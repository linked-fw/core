using System.Text.Json;

namespace Linked;

/// <summary>
/// A store that answers queries. <see cref="RemoteDataset"/> is one; write another for a store of your own, or for a test. A
/// query comes as DSL-JSON, and the answer goes back as the JSON <c>SparqlDataset</c> of <c>@_linked/core</c> gives.
/// </summary>
/// <remarks>A <see cref="JsonElement"/> that nobody has set, <c>default</c>, is no answer at all.</remarks>
public interface IDataset
{
    /// <summary>
    /// What it can do beyond the queries every store answers, of <see cref="QueryFeatures"/>. A query that needs more is
    /// refused before it is sent.
    /// </summary>
    IReadOnlyCollection<string> Supports => [];

    /// <summary>
    /// The start of the IRIs of its own data, as <c>https://data.example.org</c>. The sync of ontologies puts the graphs of its trial under
    /// it. Unless given, the variable <c>DATA_ROOT</c>, else <c>https://linked.cm</c>.
    /// </summary>
    string? DataRoot => null;

    /// <summary>Gets ready: for a store on another machine, asks whether it is there.</summary>
    Task InitAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;

    /// <summary>Answers a select, a count, an ask, or a read of triples.</summary>
    Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default);

    /// <summary>Creates a node, and answers with it.</summary>
    Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default);

    /// <summary>Changes nodes, or changes or creates one, and answers with what was given.</summary>
    Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default);

    /// <summary>Deletes nodes, and answers which.</summary>
    Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default);

    /// <summary>Creates, changes or deletes a whole graph.</summary>
    /// <exception cref="GraphQueryException">The store refuses it. Without a method of its own, always.</exception>
    Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) => Task.FromException<JsonElement>(
        GraphQueryException.NotSupported(query, "it has no GraphQueryAsync of its own"));

    /// <summary>Begins a transaction. Called only on a store that supports <see cref="QueryFeatures.Transactions"/>, as the two below.</summary>
    /// <returns>The id its queries carry.</returns>
    Task<string> BeginTransactionAsync(CancellationToken cancellationToken = default) => throw WithoutTransactions();

    /// <summary>Makes the writes of a transaction last.</summary>
    Task CommitAsync(string transactionId, CancellationToken cancellationToken = default) => throw WithoutTransactions();

    /// <summary>Takes the writes of a transaction back.</summary>
    Task RollbackAsync(string transactionId, CancellationToken cancellationToken = default) => throw WithoutTransactions();

    private NotSupportedException WithoutTransactions() => new($"{GetType().Name} has no transactions.");
}

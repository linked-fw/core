using System.Runtime.CompilerServices;
using System.Text.Json;

namespace Linked;

/// <summary>Any query. Queries never change: every method gives a new one. A query runs when it is awaited.</summary>
public abstract class LinkedQuery
{
    private protected LinkedQuery()
    {
    }

    /// <summary>The shape that decides which dataset the query goes to; null when it has none.</summary>
    internal virtual ShapeMetadata? Route => null;

    /// <summary>What a dataset must support to be sent the query, of <see cref="QueryFeatures"/>.</summary>
    internal virtual IReadOnlyList<string> Features => [];

    /// <summary>The answer is known without asking a dataset.</summary>
    internal virtual bool IsAnswered => false;

    /// <summary>The query as DSL-JSON, the text a dataset reads.</summary>
    /// <exception cref="QueryException">The query is not complete.</exception>
    /// <exception cref="ShapeValidationException">The data does not fit the shape.</exception>
    public abstract string ToJson();

    /// <summary>Runs the query on the dataset <see cref="LinkedStorage"/> has for its shape. Awaiting the query does the same.</summary>
    /// <exception cref="QueryException">The query is not complete.</exception>
    /// <exception cref="ShapeValidationException">The data does not fit the shape. Nothing is sent.</exception>
    /// <exception cref="DatasetException">No dataset is set, or it cannot answer the query, or its answer does not fit.</exception>
    public virtual Task ExecAsync(CancellationToken cancellationToken = default)
    {
        LinkedTransaction.WarnOfPassing(this);
        return RunAsync(null, cancellationToken);
    }

    /// <summary>Runs the query on this dataset, whichever its shape belongs to.</summary>
    /// <inheritdoc cref="ExecAsync(CancellationToken)"/>
    public virtual Task ExecAsync(IDataset dataset, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        return RunAsync(dataset, cancellationToken);
    }

    /// <summary>Runs the query as part of a transaction, on the dataset <see cref="LinkedStorage"/> has for its shape.</summary>
    /// <exception cref="TransactionEndedException">The transaction has ended.</exception>
    /// <inheritdoc cref="ExecAsync(CancellationToken)"/>
    public virtual Task ExecAsync(LinkedTransaction transaction, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(transaction);
        return transaction.RunAsync(this, cancellationToken);
    }

    /// <summary>Lets a query be awaited.</summary>
    public TaskAwaiter GetAwaiter() => ExecAsync().GetAwaiter();

    /// <inheritdoc cref="ToJson"/>
    public override string ToString() => ToJson();

    /// <summary>Runs the query on a dataset, or on the one it is routed to, and reads the answer.</summary>
    internal abstract Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken);

    /// <summary>Sends the query to one dataset, after checking that it can answer it.</summary>
    private protected async Task<JsonElement> SendAsync(
        IDataset? dataset, Func<IDataset, string, CancellationToken, Task<JsonElement>> method, CancellationToken cancellationToken)
    {
        var json = ToJson();
        dataset ??= LinkedStorage.RequireDataset(Route);
        QueryFeatures.Require(dataset, this is ITransactional { TransactionId: not null } ? [.. Features, QueryFeatures.Transactions] : Features);

        // A dataset that makes queries of its own makes them of its own shapes.
        return await ShapeCatalog.With(null, () => method(dataset, json, cancellationToken)).ConfigureAwait(false);
    }
}

/// <summary>A query with an answer.</summary>
/// <typeparam name="TResult">The answer.</typeparam>
public abstract class LinkedQuery<TResult> : LinkedQuery
{
    private protected LinkedQuery()
    {
    }

    /// <inheritdoc/>
    public override Task<TResult> ExecAsync(CancellationToken cancellationToken = default)
    {
        LinkedTransaction.WarnOfPassing(this);
        return Typed(RunAsync(null, cancellationToken));
    }

    /// <inheritdoc/>
    public override Task<TResult> ExecAsync(IDataset dataset, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        return Typed(RunAsync(dataset, cancellationToken));
    }

    /// <inheritdoc/>
    public override Task<TResult> ExecAsync(LinkedTransaction transaction, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(transaction);
        return Typed(transaction.RunAsync(this, cancellationToken));
    }

    /// <summary>Lets a query be awaited.</summary>
    public new TaskAwaiter<TResult> GetAwaiter() => ExecAsync().GetAwaiter();

    private static async Task<TResult> Typed(Task<object?> answer) => (TResult)(await answer.ConfigureAwait(false))!;
}

/// <summary>A query that can take part in a transaction: every read of a shape, and every write but those of whole graphs.</summary>
public interface ITransactional
{
    internal string? TransactionId { get; }

    internal LinkedQuery WithTransaction(string id);
}

/// <summary>Joining a transaction a store has opened.</summary>
public static class TransactionExtensions
{
    /// <summary>
    /// The same query, as part of the transaction a store knows by this id: for a program that talks to the store itself.
    /// With <see cref="LinkedStorage.Begin"/> it is not needed. It comes last: the result cannot be built on.
    /// </summary>
    public static TQuery InTransaction<TQuery>(this TQuery query, string transactionId)
        where TQuery : LinkedQuery, ITransactional
    {
        ArgumentNullException.ThrowIfNull(query);
        return (TQuery)Join(query, transactionId);
    }

    internal static LinkedQuery Join(LinkedQuery query, string transactionId)
    {
        ArgumentNullException.ThrowIfNull(transactionId);
        return transactionId.Length == 0 ? throw new QueryException("A transaction id cannot be empty.")
            : query is not ITransactional { TransactionId: var current } joining ? throw new QueryException("Graph queries and triples reads do not run in a transaction.")
            : current is null || current == transactionId ? joining.WithTransaction(transactionId)
            : throw new QueryException($"This query already runs in transaction \"{current}\"; it cannot be sent in \"{transactionId}\" as well.");
    }

    /// <summary>A model to make another query from. In core such a query leaves the transaction without a word.</summary>
    internal static SelectModel Open(this SelectModel model) => Open(model, model.TransactionId);

    internal static WriteModel Open(this WriteModel model) => Open(model, model.TransactionId);

    private static TModel Open<TModel>(TModel model, string? transactionId) => transactionId is null
        ? model
        : throw new QueryException("InTransaction comes last: finish the query first.");
}

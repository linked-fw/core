namespace Linked;

/// <summary>Whatever runs the queries: a store, or a client that sends them to one.</summary>
public interface ILinkedDataset
{
    /// <summary>Runs one query.</summary>
    /// <param name="envelope">The query, as DSL-JSON.</param>
    /// <param name="cancellationToken">Stops waiting for the answer.</param>
    /// <returns>The answer, as JSON.</returns>
    Task<string> SendAsync(string envelope, CancellationToken cancellationToken = default);
}

/// <summary>Any query. Queries never change: every method gives a new one.</summary>
public abstract class LinkedQuery
{
    private protected LinkedQuery()
    {
    }

    /// <summary>The query as DSL-JSON, the text a store reads.</summary>
    /// <exception cref="QueryException">The query is not complete.</exception>
    /// <exception cref="ShapeValidationException">The data does not fit the shape.</exception>
    public abstract string ToJson();

    /// <summary>Sends the query and gives the answer as JSON.</summary>
    /// <exception cref="QueryException">The query is not complete.</exception>
    /// <exception cref="ShapeValidationException">The data does not fit the shape.</exception>
    public virtual Task<string> SendAsync(ILinkedDataset dataset, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        return dataset.SendAsync(ToJson(), cancellationToken);
    }

    /// <inheritdoc cref="ToJson"/>
    public override string ToString() => ToJson();
}

/// <summary>A query that can take part in a transaction.</summary>
public abstract class TransactionalQuery : LinkedQuery
{
    private protected TransactionalQuery()
    {
    }

    private protected abstract string? TransactionId { get; }

    internal TransactionalQuery Join(string transactionId)
    {
        ArgumentNullException.ThrowIfNull(transactionId);
        if (transactionId.Length == 0)
        {
            throw new QueryException("A transaction id cannot be empty.");
        }

        return TransactionId is null || TransactionId == transactionId
            ? WithTransaction(transactionId)
            : throw new QueryException($"This query already runs in transaction \"{TransactionId}\"; it cannot be sent in \"{transactionId}\" as well.");
    }

    private protected abstract TransactionalQuery WithTransaction(string transactionId);

    /// <summary>The model, to make another query from it. In core such a query leaves the transaction without a word.</summary>
    private protected TModel Open<TModel>(TModel model) => TransactionId is null
        ? model
        : throw new QueryException("InTransaction comes last: finish the query first.");
}

/// <summary>What every query with a transaction can do.</summary>
public static class TransactionExtensions
{
    /// <summary>The same query, as part of an open transaction. This comes last: the result cannot be built on.</summary>
    public static TQuery InTransaction<TQuery>(this TQuery query, string transactionId)
        where TQuery : TransactionalQuery
    {
        ArgumentNullException.ThrowIfNull(query);
        return (TQuery)query.Join(transactionId);
    }
}

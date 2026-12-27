namespace Linked;

/// <summary>A query that cannot be built: the message says what to write instead.</summary>
public class QueryException : InvalidOperationException
{
    /// <summary>Creates the exception.</summary>
    public QueryException(string message)
        : base(message)
    {
    }

    /// <summary>Creates the exception with its cause.</summary>
    public QueryException(string message, Exception inner)
        : base(message, inner)
    {
    }
}

/// <summary>A shape class whose declaration is wrong.</summary>
public class ShapeException : InvalidOperationException
{
    /// <summary>Creates the exception.</summary>
    public ShapeException(string message)
        : base(message)
    {
    }

    /// <summary>Creates the exception with its cause.</summary>
    public ShapeException(string message, Exception inner)
        : base(message, inner)
    {
    }
}

/// <summary>Mutation data that does not fit its shape. Holds everything that is wrong, not only the first.</summary>
public class ShapeValidationException : InvalidOperationException
{
    /// <summary>Creates the exception from the violations found.</summary>
    public ShapeValidationException(IReadOnlyList<string> errors)
        : base(string.Join('\n', errors)) => Errors = errors;

    /// <summary>One message per violation, in the order found.</summary>
    public IReadOnlyList<string> Errors { get; }
}

/// <summary>A prefixed name whose prefix is not in the map of <see cref="Prefix"/>.</summary>
public class UnknownPrefixException : QueryException
{
    internal UnknownPrefixException(string prefix, string value)
        : base($"Unknown prefix \"{prefix}\" in \"{value}\": write the full IRI, or give the prefix with Prefix.Load or Prefix.Add.") => (Name, Value) = (prefix, value);

    /// <summary>The prefix that is not known.</summary>
    public string Name { get; }

    /// <summary>The text it was read from.</summary>
    public string Value { get; }
}

/// <summary>A query that a dataset did not answer: none is set, it cannot, it failed, or its answer does not fit.</summary>
public class DatasetException : InvalidOperationException
{
    private bool _mayHaveRun;

    /// <summary>Creates the exception.</summary>
    public DatasetException(string message)
        : base(message)
    {
    }

    /// <summary>Creates the exception with its cause.</summary>
    public DatasetException(string message, Exception? inner)
        : base(message, inner)
    {
    }

    /// <summary>
    /// Whether a write may have been carried out all the same: it was sent, and no answer of the store itself came back. That goes for a
    /// create, an update, an upsert, a delete, a query of a whole graph and a commit. Nothing is sent again by itself, so read back what
    /// is stored. False when the store refused it, when there was no connection, and for a read. A dataset of your own can set it.
    /// </summary>
    public bool MayHaveRun { get => _mayHaveRun; init => _mayHaveRun = value; }

    /// <summary>
    /// What a transaction knows better than the store that gave the error: a write that got lost in a transaction is taken back with it.
    /// </summary>
    internal void Settle(bool mayHaveRun) => _mayHaveRun = mayHaveRun;

    /// <summary>Whether what failed may be stored. Any other error of a dataset is a refusal.</summary>
    internal static bool MayBeStored(Exception error) => error is OperationCanceledException or AnswerException or DatasetException { MayHaveRun: true };
}

/// <summary>An answer that does not fit the query it is for.</summary>
public class AnswerException : DatasetException
{
    internal AnswerException(string message, string field)
        : base(message) => Field = field;

    /// <summary>The name of the field that does not fit; empty when it is the answer itself. The message says in which row.</summary>
    public string Field { get; }
}

/// <summary>A query of a whole graph that a dataset refuses.</summary>
public class GraphQueryException : DatasetException
{
    /// <summary>The code when a dataset has no queries of whole graphs.</summary>
    public const string Unsupported = "unsupported-query-kind";

    /// <summary>Creates the exception.</summary>
    /// <param name="code">Why: <c>unsupported-query-kind</c>, <c>graph-not-registered</c>, <c>graph-name-read-only</c>, <c>graph-not-routed</c> or <c>graph-exists</c>.</param>
    /// <param name="message">The same in words.</param>
    /// <param name="graph">The graph the query is about.</param>
    /// <param name="inner">The cause.</param>
    public GraphQueryException(string code, string message, string? graph = null, Exception? inner = null)
        : base(message, inner) => (Code, Graph) = (code, graph);

    /// <summary>Why the query was refused.</summary>
    public string Code { get; }

    /// <summary>The graph the query is about.</summary>
    public string? Graph { get; }

    internal static GraphQueryException NotSupported(string query, string reason, Exception? inner = null)
    {
        var graph = QueryText.Read(query, "graph");
        return new(Unsupported, $"This dataset does not support graph queries ({QueryText.Read(query, "kind")} on <{graph}>): {reason}", graph, inner);
    }
}

/// <summary>A transaction that was used after it ended.</summary>
public class TransactionEndedException : DatasetException
{
    internal TransactionEndedException(string message, Exception? cause)
        : base(message, cause)
    {
    }
}

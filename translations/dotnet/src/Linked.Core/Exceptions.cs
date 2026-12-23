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

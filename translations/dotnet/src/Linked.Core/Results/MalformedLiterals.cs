namespace Linked;

/// <summary>Says in a warning that an answer has literals its types cannot read: once for a read, however many there are.</summary>
internal sealed class MalformedLiterals : IDisposable
{
    // An answer is read by one thread, without waiting for anything.
    [ThreadStatic]
    private static MalformedLiterals? _current;

    private int _count;
    private string? _first;

    private MalformedLiterals()
    {
    }

    /// <summary>Collects them until it is disposed.</summary>
    public static MalformedLiterals? Collect() => _current is null ? _current = new() : null;

    public static TypedLiteral Report(TypedLiteral literal, Place place)
    {
        var found = _current ?? new();
        found._count++;
        found._first ??= $"{place} is a <{literal.Datatype}> literal that {literal.GetType().Name} cannot read";
        if (_current is null)
        {
            found.Write();
        }

        return literal;
    }

    public void Dispose()
    {
        _current = null;
        Write();
    }

    private void Write()
    {
        if (_first is not null)
        {
            var others = _count == 1 ? "" : $" ({_count - 1} more like it)";
            Warning.Write($"The answer has a malformed literal: {_first}{others}. It has IsMalformed, and the text as Value.");
        }
    }
}

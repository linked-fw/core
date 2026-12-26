using System.Collections.Concurrent;
using System.Reflection;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// A literal of a datatype the library has no C# type for: its text, and the IRI of the datatype. Both are sent as they are given, so
/// no prefix is expanded.
/// </summary>
/// <remarks>
/// A property can hold one, and a query compares it: <c>b.Code == new TypedLiteral("A-1", Notes.code)</c>. Give a datatype a type of its
/// own by deriving a record that is made of the text alone; the properties of that type then need no <c>Datatype</c>:
/// <code>
/// [Datatype(Notes.span)]
/// public sealed record Span(string Value) : TypedLiteral(Value);
/// </code>
/// A literal of the store that such a type cannot read is still an instance of it, with <see cref="IsMalformed"/>.
/// </remarks>
public record TypedLiteral
{
    private static readonly ConcurrentDictionary<Type, Func<string, TypedLiteral>?> Makers = new();

    /// <summary>A literal of any datatype.</summary>
    /// <param name="value">The text, which may be empty.</param>
    /// <param name="datatype">The IRI of the datatype.</param>
    public TypedLiteral(string value, string datatype)
    {
        ArgumentNullException.ThrowIfNull(value);
        (Value, Datatype) = (value, !string.IsNullOrEmpty(datatype) ? datatype : throw new QueryException("A typed literal needs the IRI of its datatype."));
    }

    /// <summary>For a type of its own: the datatype is that of its <see cref="DatatypeAttribute"/>.</summary>
    /// <param name="value">The text.</param>
    protected TypedLiteral(string value)
    {
        ArgumentNullException.ThrowIfNull(value);
        Value = value;
        Datatype = DatatypeOf(GetType()) ?? throw new QueryException($"{GetType().Name} does not say its datatype: give the class [Datatype(iri)].");
    }

    /// <summary>The text.</summary>
    public string Value { get; private set; }

    /// <summary>The IRI of the datatype.</summary>
    public string Datatype { get; private set; }

    /// <summary>
    /// The store holds a literal that this type cannot read: its constructor refuses the text, or it stands for another datatype. One such
    /// literal does not fail the read. <see cref="Value"/> and <see cref="Datatype"/> are what the store has; what the type works out of
    /// its text is not there, so ask this before you use it. <see cref="LinkedStorage.OnWarning"/> is told as well.
    /// </summary>
    public bool IsMalformed { get; private set; }

    /// <summary>The text.</summary>
    public sealed override string ToString() => Value;

    /// <summary>The datatype a class stands for.</summary>
    internal static string? DatatypeOf(Type type) => type.GetCustomAttribute<DatatypeAttribute>(inherit: false)?.Iri;

    /// <summary>Makes a literal of a type from its text and datatype. Null when the type is for another datatype, or refuses the text.</summary>
    internal static TypedLiteral? Make(Type type, string value, string datatype)
    {
        if (datatype.Length == 0)
        {
            return null;
        }

        if (type == typeof(TypedLiteral))
        {
            return new TypedLiteral(value, datatype);
        }

        var make = Makers.GetOrAdd(type, MakerOf) ?? throw new QueryException($"{type.Name} cannot be read: it needs a public constructor that takes the text alone.");
        if (DatatypeOf(type) is { } own && own != datatype)
        {
            return null;
        }

        try
        {
            return make(value);
        }
        catch (Exception error) when (error is not (OutOfMemoryException or InsufficientExecutionStackException))
        {
            // What the type thinks of a text is its own business; that it does not fit is the answer.
            return null;
        }
    }

    /// <summary>What stands for a literal the type cannot read. Its constructor has not run, as that is what refuses the text.</summary>
    internal static TypedLiteral Malformed(Type type, string value, string datatype)
    {
        var literal = (TypedLiteral)RuntimeHelpers.GetUninitializedObject(type);
        (literal.Value, literal.Datatype, literal.IsMalformed) = (value, datatype, true);
        return literal;
    }

    private static Func<string, TypedLiteral>? MakerOf(Type type) => type.GetConstructor([typeof(string)]) is { } constructor && !type.IsAbstract
        ? value => (TypedLiteral)constructor.Invoke(BindingFlags.DoNotWrapExceptions, null, [value], null)
        : null;
}

/// <summary>The datatype whose literals a class derived from <see cref="TypedLiteral"/> stands for.</summary>
/// <param name="iri">The IRI of the datatype.</param>
[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public sealed class DatatypeAttribute(string iri) : Attribute
{
    /// <summary>The IRI of the datatype.</summary>
    public string Iri { get; } = iri;

    /// <summary>The query extension with the functions of these values: a static class with <see cref="QueryExtensionAttribute"/>.</summary>
    public Type? Extension { get; set; }
}

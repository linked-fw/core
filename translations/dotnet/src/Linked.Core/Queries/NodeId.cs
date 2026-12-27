using System.Diagnostics.CodeAnalysis;

namespace Linked;

/// <summary>
/// Names a node where a query takes one: a string (<c>"https://…"</c> or a prefixed name), a <see cref="Shape"/>
/// instance or a <see cref="Row"/>, which all convert to it. The id of an instance is taken as it is; a prefix in a string is expanded.
/// </summary>
public sealed record NodeId
{
    /// <summary>Names a node by its IRI or a prefixed name.</summary>
    public NodeId(string value)
        : this(value, isReference: false)
    {
    }

    internal NodeId(string value, bool isReference, string? contextName = null)
    {
        ArgumentNullException.ThrowIfNull(value);
        Value = value;
        IsReference = isReference;
        ContextName = contextName;
    }

    /// <summary>The IRI or prefixed name, as given.</summary>
    public string Value { get; }

    /// <summary>The id comes from a node and is not resolved again.</summary>
    internal bool IsReference { get; }

    internal string? ContextName { get; }

    /// <summary>Names a node by its IRI or a prefixed name.</summary>
    [return: NotNullIfNotNull(nameof(value))]
    public static implicit operator NodeId?(string? value) => value is null ? null : new NodeId(value);

    /// <summary>Names the node an instance stands for.</summary>
    [return: NotNullIfNotNull(nameof(node))]
    public static implicit operator NodeId?(Shape? node) => FromShape(node);

    /// <summary>Names a node by each of these.</summary>
    internal static IEnumerable<NodeId> All(IEnumerable<string> ids)
    {
        ArgumentNullException.ThrowIfNull(ids);
        return ids.Select(id => new NodeId(id));
    }

    /// <summary>Names the node a row is of.</summary>
    [return: NotNullIfNotNull(nameof(row))]
    public static implicit operator NodeId?(Row? row) => FromRow(row);

    /// <summary>Names the node a row is of.</summary>
    [return: NotNullIfNotNull(nameof(row))]
    public static NodeId? FromRow(Row? row) => row is null ? null : new NodeId(row.Id, isReference: true);

    /// <summary>Names the node an instance stands for.</summary>
    [return: NotNullIfNotNull(nameof(node))]
    public static NodeId? FromShape(Shape? node) =>
        node is null ? null
        : node.ContextName is { } context ? new NodeId(context, isReference: true, context)
        : new NodeId(node.Id ?? throw new QueryException($"This {node.GetType().Name} has no Id, so it names no node."), isReference: true);

    /// <inheritdoc/>
    public override string ToString() => Value;

    /// <summary>The node a select, update or upsert is about: a context gives its id once it has one (SPEC section 15).</summary>
    internal Term ToSubject(Func<string, string> resolve) =>
        ContextName is null ? new ReferenceTerm(IsReference ? Value : resolve(Value))
        : QueryContext.Find(ContextName) is { } id ? new ReferenceTerm(id)
        : new ContextTerm(ContextName);

    /// <summary>The node as a value: a context stays a context.</summary>
    internal Term ToTerm(Func<string, string> resolve) =>
        ContextName is not null ? new ContextTerm(ContextName)
        : new ReferenceTerm(IsReference ? Value : resolve(Value));

    /// <summary>The IRI of the node, where the wire has no place for a context.</summary>
    internal string ToIri(Func<string, string> resolve) =>
        ToSubject(resolve) is ReferenceTerm node
            ? node.Id
            : throw new QueryException($"The context \"{ContextName}\" has no value yet, and this place needs one: set it with QueryContext.Set.");
}

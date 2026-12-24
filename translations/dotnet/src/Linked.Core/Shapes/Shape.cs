using System.Diagnostics.CodeAnalysis;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// The base of every shape class. An instance stands for one node: it carries the node's id, and the values
/// given to a create or update.
/// </summary>
[Shape(Package = "@_linked/core")]
[SuppressMessage("Usage", "CA2225", Justification = "The method for the conversion is Node.Ref.")]
public class Shape
{
    /// <summary>For the shapes that derive from this class.</summary>
    protected Shape()
    {
    }

    /// <summary>
    /// The IRI of the node. In a query it stands for the node itself: <c>p.Id == "https://example.org/moa"</c> compares the node.
    /// </summary>
    /// <exception cref="QueryException">The node is the one of a context: it is known by name, and has no IRI here.</exception>
    public string? Id
    {
        get => ContextName is null
            ? field
            : throw new QueryException($"The node of the context \"{ContextName}\" has no Id to read: use the node itself in a query, as in p == {ContextName}.");
        set;
    }

    /// <summary>Set when the instance stands for a node known by name where the query runs.</summary>
    internal string? ContextName { get; set; }

    /// <summary>Set when the instance is only a reference: it holds no values to read.</summary>
    internal bool IsReference { get; set; }

    /// <summary>Whether the values of the properties are those of the store. A plain reference does not know them.</summary>
    internal bool HasValues { get; set; }

    /// <summary>
    /// The node with this IRI, so that a term of an ontology stands where a node is wanted: <c>Status = Notes.Published</c>. The
    /// IRI is taken as it is; a prefix is not expanded.
    /// </summary>
    /// <exception cref="QueryException">The text is no IRI.</exception>
    [return: NotNullIfNotNull(nameof(iri))]
    public static implicit operator Shape?(string? iri) => iri is null ? null : Node.Ref(Iris.RequireAbsolute(iri, "A text in the place of a node"));

    /// <summary>Whether a node is the one with this IRI: <c>p.Status == Notes.Published</c>. Two nodes are compared as objects are.</summary>
    public static bool operator ==(Shape? node, string? iri) => iri is null ? node is null : node?.Id == iri;

    /// <summary>Whether a node is another than the one with this IRI.</summary>
    public static bool operator !=(Shape? node, string? iri) => !(node == iri);

    /// <inheritdoc/>
    public override bool Equals(object? obj) => ReferenceEquals(this, obj);

    /// <inheritdoc/>
    public override int GetHashCode() => RuntimeHelpers.GetHashCode(this);

    /// <summary>The id of the node, for messages and logs.</summary>
    public override string ToString() => $"{GetType().Name}({(ContextName is null ? Id : "context " + ContextName)})";
}

/// <summary>A reference to a node of unknown shape.</summary>
internal sealed class UntypedNode : Shape;

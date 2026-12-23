namespace Linked;

/// <summary>
/// The base of every shape class. An instance stands for one node: it carries the node's id, and the values
/// given to a create or update.
/// </summary>
[Shape(Package = "@_linked/core")]
public class Shape
{
    /// <summary>For the shapes that derive from this class.</summary>
    protected Shape()
    {
    }

    /// <summary>
    /// The IRI of the node. In a query it stands for the node itself: <c>p.Id == "https://example.org/moa"</c> compares the node.
    /// </summary>
    public string? Id { get; set; }

    /// <summary>Set when the instance stands for a node known by name where the query runs.</summary>
    internal string? ContextName { get; set; }

    /// <summary>Set when the instance is only a reference: it holds no values to read.</summary>
    internal bool IsReference { get; set; }

    /// <summary>The id of the node, for messages and logs.</summary>
    public override string ToString() => $"{GetType().Name}({(ContextName is null ? Id : "context " + ContextName)})";
}

/// <summary>A reference to a node of unknown shape.</summary>
internal sealed class UntypedNode : Shape;

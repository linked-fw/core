using System.Runtime.CompilerServices;
using Linked.Ontologies;

namespace Linked;

/// <summary>Nodes, whatever their shape: references to them.</summary>
public static class Node
{
    /// <summary>
    /// Marks a string in an attribute as the IRI of a node, where a plain string would be a literal:
    /// <c>In = ["none", Node.Iri + "https://example.org/other"]</c>.
    /// </summary>
    public const string Iri = "\0iri:";

    /// <summary>A reference to an existing node, to compare with or to use as a value.</summary>
    /// <param name="iri">The IRI of the node, taken as it is.</param>
    public static T Ref<T>(string iri)
        where T : Shape
    {
        ArgumentNullException.ThrowIfNull(iri);
        var node = Blank<T>();
        node.Id = iri;
        return node;
    }

    /// <summary>A reference to an existing node of any shape.</summary>
    /// <param name="iri">The IRI of the node, taken as it is.</param>
    public static Shape Ref(string iri)
    {
        ArgumentNullException.ThrowIfNull(iri);
        return new UntypedNode { Id = iri, IsReference = true };
    }

    /// <summary>
    /// Whether only the id of the node is known: the nodes a relation of a loaded one leads to. Its other properties are null, empty or 0
    /// and say nothing of what is stored.
    /// </summary>
    public static bool IsReference(Shape node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return node is { IsReference: true, HasValues: false };
    }

    /// <summary>
    /// Describes an ordered list by its cells, for a property that is not declared as a list. A property declared with
    /// <see cref="PropertyAttribute.List"/> takes its members directly.
    /// </summary>
    /// <param name="items">The members: literals and nodes.</param>
    /// <param name="baseIri">When given, the cells get the IRIs <c>{baseIri}.0</c>, <c>{baseIri}.1</c>, …</param>
    public static Shape List(IEnumerable<object> items, string? baseIri = null)
    {
        ArgumentNullException.ThrowIfNull(items);
        var members = items.ToArray();
        Shape cell = Ref(Rdf.nil);
        for (var i = members.Length - 1; i >= 0; i--)
        {
            cell = new List
            {
                Id = baseIri is null ? null : $"{baseIri}.{i}",
                First = members[i],
                Rest = cell as List ?? Ref<List>(cell.Id!),
            };
        }

        return cell;
    }

    // A shape may have required members or no public constructor, and a reference has no values anyway.
    internal static T Blank<T>()
        where T : Shape
    {
        if (typeof(T) == typeof(Shape))
        {
            return (T)(Shape)new UntypedNode { IsReference = true };
        }

        var node = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        node.IsReference = true;
        return node;
    }
}

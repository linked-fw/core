using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>Nodes, whatever their shape: references to them, and the queries that need no shape.</summary>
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
    /// A node known by name where the query runs, whether or not it has a value here (see <see cref="LinkedContext"/>). Its
    /// properties can be compared with: <c>p.Name == user.Name</c>.
    /// </summary>
    public static T Context<T>(string name)
        where T : Shape
    {
        ArgumentException.ThrowIfNullOrEmpty(name);
        var node = Blank<T>();
        node.ContextName = name;
        return node;
    }

    /// <summary>A node of any shape known by name where the query runs.</summary>
    public static Shape Context(string name)
    {
        ArgumentException.ThrowIfNullOrEmpty(name);
        return new UntypedNode { ContextName = name, IsReference = true };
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
        Shape cell = Ref(Iris.RdfNil);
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

    /// <summary>Whether a node exists, under any type.</summary>
    public static AskQuery Exists(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return new AskQuery(null, new SelectModel(Shapes.Root) { Subject = node.ToSubject(Iris.Resolve) });
    }

    /// <summary>Deletes nodes, whatever their type.</summary>
    public static DeleteQuery Delete(params NodeId[] nodes) => DeleteQuery.OfNodes(null, nodes);

    // A shape may have required members or no public constructor, and a reference has no values anyway.
    private static T Blank<T>()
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

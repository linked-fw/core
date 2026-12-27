using System.Collections;
using System.Diagnostics.CodeAnalysis;

namespace Linked;

/// <summary>
/// A node described by labels, for data known only when the program runs: <c>new NodeData { { "name", "Moa" } }</c>. The order
/// in which properties are added is the order of the JSON. A value is anything a property can hold, another
/// <see cref="NodeData"/>, a list of them, or a <see cref="SetChange"/>; <c>null</c> removes the values.
/// </summary>
[SuppressMessage("Naming", "CA1710", Justification = "It is a description of a node that happens to be written as a collection.")]
public sealed class NodeData : IEnumerable<KeyValuePair<string, object?>>
{
    private readonly List<KeyValuePair<string, object?>> _properties = [];

    /// <summary>A new node.</summary>
    public NodeData()
    {
    }

    /// <summary>A node with a chosen IRI. Without properties it is a reference to an existing node.</summary>
    public NodeData(string id) => Id = id;

    /// <summary>A node of another shape than the property it is given to declares, or where that declares none.</summary>
    public NodeData(Type shape) => Shape = shape;

    /// <summary>A node with a chosen IRI and a shape.</summary>
    public NodeData(string id, Type shape) => (Id, Shape) = (id, shape);

    /// <summary>The IRI of the node.</summary>
    public string? Id { get; }

    /// <summary>The shape class, when it is not the one the property declares.</summary>
    public Type? Shape { get; }

    /// <summary>The value given for a label. Giving another replaces it.</summary>
    public object? this[string label]
    {
        get => _properties.Find(p => p.Key == label).Value;
        set
        {
            var index = _properties.FindIndex(p => p.Key == label);
            if (index < 0)
            {
                Add(label, value);
            }
            else
            {
                _properties[index] = new(label, value);
            }
        }
    }

    /// <summary>Gives a property its value.</summary>
    /// <exception cref="ArgumentException">The property has one already.</exception>
    public void Add(string label, object? value)
    {
        ArgumentNullException.ThrowIfNull(label);
        if (_properties.Exists(p => p.Key == label))
        {
            throw new ArgumentException($"The property '{label}' is given twice.", nameof(label));
        }

        _properties.Add(new(label, value));
    }

    /// <inheritdoc/>
    public IEnumerator<KeyValuePair<string, object?>> GetEnumerator() => _properties.GetEnumerator();

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

/// <summary>
/// Values to add to and remove from a relation, for <see cref="NodeData"/>. In an expression, <c>p.Friends.Add(…).Remove(…)</c>
/// says the same.
/// </summary>
public sealed class SetChange
{
    /// <summary>A node or a list of nodes to add: references, or descriptions of new ones.</summary>
    public object? Add { get; init; }

    /// <summary>A reference to a node, or a list of them, to remove.</summary>
    public object? Remove { get; init; }
}

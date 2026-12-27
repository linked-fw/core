namespace Linked;

/// <summary>
/// What an update answers for a set it added to or removed from: <c>row.Get&lt;ChangedSet&gt;("friends").Added</c>. The other members
/// are not in the answer. The values are those a <see cref="Row"/> has for the property: a node is a <see cref="Row"/>.
/// </summary>
public sealed class ChangedSet
{
    internal ChangedSet(IReadOnlyList<object?> added, IReadOnlyList<object?> removed) => (Added, Removed) = (added, removed);

    /// <summary>What the update added; empty when it was nothing.</summary>
    public IReadOnlyList<object?> Added { get; }

    /// <summary>What the update removed; empty when it was nothing.</summary>
    public IReadOnlyList<object?> Removed { get; }
}

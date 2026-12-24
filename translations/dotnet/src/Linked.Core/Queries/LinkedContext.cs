using System.Collections.Immutable;

namespace Linked;

/// <summary>
/// The values of contexts: nodes a query names without knowing them, such as the signed-in user.
/// <see cref="Node.Context{T}(string)"/> gives the reference; a value set here travels with the async flow, so requests
/// that run at the same time do not see each other's.
/// </summary>
public static class LinkedContext
{
    private static readonly AsyncLocal<ImmutableList<Scope>?> Open = new();

    /// <summary>Gives a context a value until the result is disposed.</summary>
    public static IDisposable Set(string name, NodeId node)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(node);
        var scope = new Scope(name, node.ToIri(iri => iri));
        Open.Value = (Open.Value ?? []).Add(scope);
        return scope;
    }

    internal static string? Find(string name) => Open.Value?.FindLast(scope => scope.Name == name)?.Id;

    /// <summary>A value while it holds. Scopes may end in any order, so each takes away its own value only.</summary>
    private sealed class Scope(string name, string id) : IDisposable
    {
        public string Name { get; } = name;

        public string Id { get; } = id;

        public void Dispose() => Open.Value = Open.Value?.Remove(this);
    }
}

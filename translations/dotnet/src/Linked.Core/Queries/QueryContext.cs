using System.Collections.Immutable;

namespace Linked;

/// <summary>
/// The values of contexts: nodes a query names without knowing them, such as the signed-in user.
/// <see cref="Get{T}(string)"/> gives the reference; a value set here travels with the async flow, so requests
/// that run at the same time do not see each other's.
/// </summary>
public static class QueryContext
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

    /// <summary>
    /// A node known by name where the query runs, whether or not it has a value here. Its properties can be compared with:
    /// <c>p.Name == user.Name</c>.
    /// </summary>
    public static T Get<T>(string name)
        where T : Shape
    {
        ArgumentException.ThrowIfNullOrEmpty(name);
        var node = Node.Blank<T>();
        node.ContextName = name;
        return node;
    }

    /// <summary>A node of any shape known by name where the query runs.</summary>
    public static Shape Get(string name) => Get<Shape>(name);

    /// <summary>
    /// Whether a context has a value here. Without one a select over a <see cref="RemoteDataset"/> finds nothing, as if there were no
    /// match, and nothing is sent; this tells the two apart.
    /// </summary>
    public static bool HasValue(string name)
    {
        ArgumentException.ThrowIfNullOrEmpty(name);
        return Find(name) is not null;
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

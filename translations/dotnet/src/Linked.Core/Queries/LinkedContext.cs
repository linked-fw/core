using System.Collections.Immutable;

namespace Linked;

/// <summary>
/// The values of contexts: nodes a query names without knowing them, such as the signed-in user.
/// <see cref="Node.Context{T}(string)"/> gives the reference; a value set here travels with the async flow, so requests
/// that run at the same time do not see each other's.
/// </summary>
public static class LinkedContext
{
    private static readonly AsyncLocal<ImmutableDictionary<string, string>?> Values = new();

    /// <summary>Gives a context a value until the result is disposed.</summary>
    public static IDisposable Set(string name, NodeId node)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(node);
        var before = Values.Value;
        Values.Value = (before ?? ImmutableDictionary<string, string>.Empty).SetItem(name, node.ToIri(Iris.Resolve));
        return new Scope(before);
    }

    internal static string? Find(string name) => Values.Value?.GetValueOrDefault(name);

    private sealed class Scope(ImmutableDictionary<string, string>? before) : IDisposable
    {
        public void Dispose() => Values.Value = before;
    }
}

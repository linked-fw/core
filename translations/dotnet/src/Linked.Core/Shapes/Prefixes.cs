using System.Collections.Concurrent;

namespace Linked;

/// <summary>
/// The prefixes known to this process. Ids given as strings may use them: <c>.For("ex:moa")</c>. The paths of
/// shapes keep their prefixed names as written.
/// </summary>
public static class Prefixes
{
    private static readonly ConcurrentDictionary<string, string> Known = new(StringComparer.Ordinal);

    /// <summary>Loads a prefix, replacing the namespace it had.</summary>
    public static void Add(string prefix, string iri)
    {
        ArgumentNullException.ThrowIfNull(prefix);
        ArgumentNullException.ThrowIfNull(iri);
        Known[prefix] = iri;
    }

    internal static bool TryGet(string prefix, out string iri) => Known.TryGetValue(prefix, out iri!);
}

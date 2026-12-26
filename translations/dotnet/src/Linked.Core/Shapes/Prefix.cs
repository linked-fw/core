using System.Collections.Immutable;
using System.Diagnostics.CodeAnalysis;

namespace Linked;

/// <summary>
/// The prefixes in use: <c>ex</c> for <c>https://example.org/</c>. Ids given as strings may use them, <c>.For("ex:moa")</c>. The
/// paths of shapes keep their prefixed names as written. No ontology adds its prefix by itself: the application says which it uses.
/// </summary>
public static class Prefix
{
    private static readonly object Gate = new();

    // In the order they were added: of two namespaces that fit, the first counts.
    private static volatile ImmutableList<KeyValuePair<string, string>> _known = [];

    /// <summary>Puts these prefixes in the place of all others.</summary>
    /// <exception cref="ArgumentException">A prefix is not valid in SPARQL, or a namespace is empty. The prefixes in use stay.</exception>
    public static void Load(IEnumerable<KeyValuePair<string, string>> prefixes)
    {
        ArgumentNullException.ThrowIfNull(prefixes);
        var loaded = ImmutableList<KeyValuePair<string, string>>.Empty;
        foreach (var (prefix, iri) in prefixes)
        {
            loaded = With(loaded, prefix, iri);
        }

        lock (Gate)
        {
            _known = loaded;
        }
    }

    /// <summary>Adds a prefix. It replaces the namespace the prefix had.</summary>
    /// <exception cref="ArgumentException">The prefix is not valid in SPARQL, or the namespace is empty.</exception>
    public static void Add(string prefix, string iri)
    {
        lock (Gate)
        {
            _known = With(_known, prefix, iri);
        }
    }

    /// <summary>Takes a prefix away.</summary>
    public static void Remove(string prefix)
    {
        lock (Gate)
        {
            _known = _known.RemoveAll(p => p.Key == prefix);
        }
    }

    /// <summary>The prefixes in use, each with its namespace.</summary>
    public static IReadOnlyDictionary<string, string> ToMap() => _known.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);

    /// <summary>The full IRI of a prefixed name. A full IRI stays as it is.</summary>
    /// <exception cref="UnknownPrefixException">The prefix is not in use. A name without a colon is read as a prefix alone.</exception>
    public static string ToFull(string value)
    {
        ArgumentNullException.ThrowIfNull(value);
        if (IsFullIri(value))
        {
            return value;
        }

        var colon = value.IndexOf(':', StringComparison.Ordinal);
        var prefix = colon < 0 ? value : value[..colon];
        return colon >= 0 && _known.Find(p => p.Key == prefix).Value is { } iri
            ? iri + value[(colon + 1)..]
            : throw new UnknownPrefixException(prefix, value);
    }

    /// <summary>The prefixed name of an IRI, or null when no prefix fits or what is left cannot be written after a prefix.</summary>
    public static string? ToPrefixed(string iri)
    {
        ArgumentNullException.ThrowIfNull(iri);
        var known = _known;
        var match = known.Find(p => iri.StartsWith(p.Value, StringComparison.Ordinal));
        if (match.Key is null)
        {
            return null;
        }

        // Of two prefixes for one namespace the last counts.
        var local = iri[match.Value.Length..];
        return IsLocalName(local) ? $"{known.FindLast(p => p.Value == match.Value).Key}:{local}" : null;
    }

    /// <summary>Whether a text is a full IRI and not a prefixed name.</summary>
    [SuppressMessage("Globalization", "CA1308", Justification = "Schemes are written in lower case.")]
    public static bool IsFullIri(string value)
    {
        ArgumentNullException.ThrowIfNull(value);
        var colon = value.IndexOf(':', StringComparison.Ordinal);
        return value.Contains("://", StringComparison.Ordinal)
            || (colon > 0 && value[..colon].ToLowerInvariant() is "http" or "https" or "urn" or "mailto" or "did" or "file" or "data");
    }

    /// <summary>Whether a text can be a prefix in SPARQL and Turtle: ASCII letters, digits, <c>_</c>, <c>-</c> and dots inside.</summary>
    internal static bool IsValid(string prefix) => prefix.Length == 0
        || (char.IsAsciiLetter(prefix[0]) && prefix[^1] != '.' && prefix.All(c => char.IsAsciiLetterOrDigit(c) || c is '_' or '-' or '.'));

    private static ImmutableList<KeyValuePair<string, string>> With(ImmutableList<KeyValuePair<string, string>> known, string prefix, string iri)
    {
        ArgumentNullException.ThrowIfNull(prefix);
        ArgumentException.ThrowIfNullOrEmpty(iri);
        if (!IsValid(prefix))
        {
            throw new ArgumentException($"\"{prefix}\" is no valid prefix: letters, digits, '_', '-' and '.', a letter first and no '.' last.", nameof(prefix));
        }

        var place = known.FindIndex(p => p.Key == prefix);
        return place < 0 ? known.Add(new(prefix, iri)) : known.SetItem(place, new(prefix, iri));
    }

    private static bool IsLocalName(string local) => local.Length == 0
        || (local[0] is not ('.' or '-') && local[^1] != '.' && local.All(c => char.IsAsciiLetterOrDigit(c) || c is '_' or ':' or '.' or '-'));
}

namespace Linked;

/// <summary>Reading and resolving IRIs.</summary>
internal static class Iris
{
    public const string Rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
    public const string RdfType = Rdf + "type";
    public const string RdfFirst = Rdf + "first";
    public const string RdfRest = Rdf + "rest";
    public const string RdfNil = Rdf + "nil";

    private static readonly HashSet<string> KnownSchemes =
        new(StringComparer.OrdinalIgnoreCase) { "http", "https", "urn", "mailto", "did", "file", "data" };

    /// <summary>The length of the scheme (<c>https</c> is 5), or -1 without one.</summary>
    public static int SchemeLength(string iri)
    {
        var colon = iri.IndexOf(':', StringComparison.Ordinal);
        if (colon < 1 || !char.IsAsciiLetter(iri[0]))
        {
            return -1;
        }

        foreach (var c in iri.AsSpan(0, colon))
        {
            if (!char.IsAsciiLetterOrDigit(c) && c is not ('+' or '.' or '-'))
            {
                return -1;
            }
        }

        return colon;
    }

    /// <summary>Whether the IRI holds no character SPARQL would misread.</summary>
    public static bool IsSafe(string iri)
    {
        foreach (var c in iri)
        {
            // U+FEFF is white space to core, and not to .NET.
            if (c <= ' ' || char.IsWhiteSpace(c) || c == '\ufeff' || "<>\"{}|^\\`".Contains(c))
            {
                return false;
            }
        }

        return true;
    }

    public static bool IsAbsolute(string iri) => SchemeLength(iri) > 0 && IsSafe(iri);

    /// <summary>Resolves an id given as a string: an IRI stays, a prefixed name is expanded (SPEC section 7).</summary>
    public static string Resolve(string id)
    {
        var colon = id.IndexOf(':', StringComparison.Ordinal);
        if (id.Contains("://", StringComparison.Ordinal) || (colon > 0 && KnownSchemes.Contains(id[..colon])))
        {
            return id;
        }

        var prefix = colon < 0 ? id : id[..colon];
        return colon >= 0 && Prefixes.TryGet(prefix, out var ns)
            ? ns + id[(colon + 1)..]
            : throw new QueryException(
                $"Unknown prefix \"{prefix}\" in \"{id}\": write the full IRI, or load the prefix with Prefixes.Add(\"{prefix}\", …).");
    }

    /// <summary>The same for the id of a mutation, which may also be a plain name or a blank node (SPEC section 13).</summary>
    public static string ResolveTarget(string id) =>
        !id.Contains(':', StringComparison.Ordinal) || id.StartsWith("_:", StringComparison.Ordinal) ? id : Resolve(id);

    public static string RequireAbsolute(string iri, string what) =>
        IsAbsolute(iri) ? iri : throw new QueryException($"{what} must be an absolute IRI; got \"{iri}\".");
}

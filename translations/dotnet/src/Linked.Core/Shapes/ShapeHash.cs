using System.Security.Cryptography;
using System.Text;

namespace Linked;

/// <summary>
/// The hash a sync stores with a shape and compares the next time. It is the same in every language, whatever the order in
/// which properties, or the values of one, are given.
/// </summary>
public static class ShapeHash
{
    /// <summary>The version of the algorithm (SPEC section 23), part of what is hashed.</summary>
    private const int Version = 6;

    /// <summary>The hash of a shape class.</summary>
    /// <exception cref="ShapeException">The path of a property has no form in SHACL.</exception>
    public static string Of(ShapeMetadata shape)
    {
        ArgumentNullException.ThrowIfNull(shape);
        return Of(shape.ToNodeData());
    }

    /// <summary>The hash of a shape given as data, as <see cref="ShapeMetadata.ToNodeData"/> gives it.</summary>
    /// <exception cref="ShapeException">The data has no id, or holds what no shape can.</exception>
    public static string Of(NodeData shape) => Sha256(Canonical(shape));

    /// <summary>The hash the record of a graph of shapes has, which <see cref="ShapeGraphSync"/> compares.</summary>
    /// <param name="turtle">The content of the graph, as <see cref="ShapeTurtle"/> writes it.</param>
    public static string OfGraph(string turtle)
    {
        ArgumentNullException.ThrowIfNull(turtle);
        return Sha256("linked-shape-graph/1\n" + turtle);
    }

    /// <summary>The same for a graph of several packages.</summary>
    /// <param name="packages">The name and the hash of each.</param>
    /// <param name="app">The hash of the shapes that belong to none.</param>
    internal static string OfParts(IEnumerable<string> packages, string app) =>
        Sha256($"linked-shape-graph-shared/1\n{string.Join('\n', packages)}\n\n{app}");

    /// <summary>The text that is hashed.</summary>
    internal static string Canonical(NodeData shape)
    {
        ArgumentNullException.ThrowIfNull(shape);
        var id = shape.Id ?? throw new ShapeException("A shape given as data needs its IRI: new NodeData(\"https://…\").");
        var data = ShapeData.Given(shape);
        return $"linked-shape-sync/{Version}\n{{\"data\":{Text(data with { Id = null, Shape = null })},\"iri\":{Quoted(id)}}}";
    }

    private static string Text(Term value, bool isOrdered = false) => value switch
    {
        LiteralTerm { Value: string text } => Quoted(text),
        LiteralTerm { Value: bool flag } => flag ? "b:true" : "b:false",
        LiteralTerm { Value: double number } => "n:" + new JsonWriter().Number(number),
        DateTerm date => "d:" + new JsonWriter().Date(date.Utc).ToString().Trim('"'),
        NothingTerm => "null",
        ReferenceTerm node => $"{{\"id\":{Quoted(node.Id)}}}",
        ListTerm { Items: var items } when isOrdered => $"({string.Join(',', items.Select(i => Text(i)))})",
        ListTerm { Items: var items } => $"[{string.Join(',', items.Select(i => Text(i)).Order(StringComparer.Ordinal))}]",
        DescriptionTerm node => $"{{{string.Join(',', Members(node).OrderBy(m => m.Key, StringComparer.Ordinal).Select(m => Quoted(m.Key) + ":" + m.Value))}}}",
        _ => throw new ShapeException("A shape given as data holds strings, numbers, booleans, dates, nodes and lists of them."),
    };

    private static IEnumerable<(string Key, string Value)> Members(DescriptionTerm node)
    {
        if (node.Id is { } id)
        {
            yield return ("__id", Quoted(id));
        }

        if (node.Shape is { } shape)
        {
            yield return ("shape", "c:" + Quoted(shape.Id));
        }

        foreach (var (label, value) in node.Properties)
        {
            // The two properties whose value is a list; the values of all others are sets.
            yield return (label, Text(value, isOrdered: label is "in" or "ignoredProperties"));
        }
    }

    private static string Sha256(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();

    private static string Quoted(string text) => new JsonWriter().String(text).ToString();
}

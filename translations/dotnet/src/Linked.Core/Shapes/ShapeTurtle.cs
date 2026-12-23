using System.Text.RegularExpressions;

namespace Linked;

/// <summary>What a Turtle file starts with.</summary>
public sealed record TurtleOptions
{
    /// <summary>
    /// Prefixes besides <c>core</c>, <c>rdf</c>, <c>rdfs</c>, <c>sh</c> and <c>xsd</c>, which are always there: name to
    /// namespace. All are written, whether or not they are used.
    /// </summary>
    public IReadOnlyDictionary<string, string> Prefixes { get; init; } = new Dictionary<string, string>();

    /// <summary>The namespace of the empty prefix: <c>:Person</c>.</summary>
    public string? OwnNamespace { get; init; }
}

/// <summary>
/// Writes shapes as Turtle, in SHACL. The same shapes give the same text, in whatever order they are given and in every
/// language, so the file can be kept in version control and compared.
/// </summary>
public static class ShapeTurtle
{
    /// <summary>Writes shapes as they are declared.</summary>
    /// <exception cref="ShapeException">A shape or an option cannot be written; the message says why.</exception>
    public static string Write(IEnumerable<ShapeMetadata> shapes, TurtleOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(shapes);
        var declared = shapes.ToList();
        ShapeRegistry.RequireDistinct(declared);
        return Write(declared.Select(ShapeData.Declared), options);
    }

    /// <summary>Writes shapes given as data: nodes of the shape <see cref="NodeShape"/>, each with its IRI.</summary>
    /// <exception cref="ShapeException">A shape or an option cannot be written; the message says why.</exception>
    /// <exception cref="ShapeValidationException">The data is no valid shape.</exception>
    public static string Write(IEnumerable<NodeData> shapes, TurtleOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(shapes);
        var writer = new TurtleWriter(options ?? new TurtleOptions());
        foreach (var shape in shapes)
        {
            writer.Add(shape);
        }

        return writer.ToString();
    }

    /// <summary>
    /// Writes the shapes that say that an owned node has one owner. A sync stores them with the shapes that own something;
    /// <see cref="Write(IEnumerable{ShapeMetadata}, TurtleOptions)"/> leaves them out, as nobody declared them.
    /// </summary>
    /// <returns>Null when the shapes own nothing.</returns>
    /// <exception cref="ShapeException">An option cannot be written; the message says why.</exception>
    public static string? WriteSingleOwners(IEnumerable<ShapeMetadata> shapes, TurtleOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(shapes);
        var declared = shapes.ToList();
        ShapeRegistry.RequireDistinct(declared);
        var generated = declared.SelectMany(shape => ShapeData.SingleOwners(shape).Select(data => (Owner: shape.Id, Data: data))).ToList();
        if (generated.Count == 0)
        {
            return null;
        }

        var writer = new TurtleWriter(options ?? new TurtleOptions());
        foreach (var (owner, data) in generated)
        {
            writer.AddGenerated(owner, data);
        }

        return writer.ToString();
    }

    /// <summary>Writes the shapes of a package, with their own namespace as the empty prefix.</summary>
    /// <param name="package">The name of the package.</param>
    /// <param name="options">More prefixes. <see cref="TurtleOptions.OwnNamespace"/> is the namespace of the package.</param>
    /// <param name="registry">Where to look for the shapes; <see cref="Shapes.Registry"/> unless given.</param>
    /// <returns>Null when the package has no shapes.</returns>
    /// <exception cref="ShapeException">A shape or an option cannot be written; the message says why.</exception>
    public static string? WritePackage(string package, TurtleOptions? options = null, ShapeRegistry? registry = null)
    {
        var shapes = (registry ?? Shapes.Registry).InPackage(package);
        return shapes is [var first, ..]
            ? Write(shapes, (options ?? new TurtleOptions()) with { OwnNamespace = first.Id[..^first.Name.Length] })
            : null;
    }
}

/// <summary>Collects statements by subject, and writes them (SPEC section 22).</summary>
internal sealed partial class TurtleWriter
{
    private const string GeneratedShape = "https://linked.cm/ont/core/generatedShape";

    private static readonly Dictionary<string, string> FixedPrefixes = new()
    {
        ["core"] = "https://linked.cm/ont/core/",
        ["rdf"] = Iris.Rdf,
        ["rdfs"] = "http://www.w3.org/2000/01/rdf-schema#",
        ["sh"] = "http://www.w3.org/ns/shacl#",
        ["xsd"] = Xsd.Namespace,
    };

    private static readonly ShapeMetadata Shape = Shapes.Get<NodeShape>();

    private readonly List<KeyValuePair<string, string>> _prefixes;
    private readonly List<KeyValuePair<string, string>> _longestFirst;
    private readonly SortedDictionary<string, Statements> _subjects = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _written = [];

    public TurtleWriter(TurtleOptions options)
    {
        var prefixes = new Dictionary<string, string>(FixedPrefixes);
        foreach (var (name, ns) in options.Prefixes)
        {
            if (!PrefixName().IsMatch(name))
            {
                throw new ShapeException($"\"{name}\" is no name for a prefix: use letters, digits, '_', '-' and '.', and start with a letter.");
            }

            if (ns is null || !Iris.IsAbsolute(ns))
            {
                throw new ShapeException($"The namespace \"{ns}\" of the prefix \"{name}\" is no absolute IRI.");
            }

            if (FixedPrefixes.TryGetValue(name, out var known) && known != ns)
            {
                throw new ShapeException($"The prefix \"{name}\" always means <{known}>: use another name for <{ns}>.");
            }

            prefixes[name] = ns;
        }

        if (options.OwnNamespace is { } own)
        {
            prefixes[""] = Iris.IsAbsolute(own) ? own : throw new ShapeException($"The own namespace \"{own}\" is no absolute IRI.");
        }

        _prefixes = [.. prefixes.OrderBy(p => p.Key, StringComparer.Ordinal)];
        _longestFirst = [.. _prefixes.OrderByDescending(p => p.Value.Length)];
    }

    /// <summary>Adds a shape given as data.</summary>
    public void Add(NodeData shape)
    {
        ArgumentNullException.ThrowIfNull(shape);
        // The hash refuses data without an IRI.
        var text = ShapeHash.Canonical(shape);
        if (!_written.TryAdd(shape.Id!, text))
        {
            // Of the same shape twice nothing new comes. Two that differ would be mixed into one that nobody declared.
            if (_written[shape.Id!] != text)
            {
                throw new ShapeException($"Two different shapes are <{shape.Id}>.");
            }

            return;
        }

        var data = Values.Describe(shape);
        if (data.Shape is { } other && other != Shape)
        {
            throw new ShapeException($"<{shape.Id}> is a {other.Name}. Only shapes, nodes of the shape NodeShape, are written.");
        }

        Validation.Check(data, Shape, isComplete: true);
        Subject(data, Shape);
    }

    public void AddGenerated(string owner, NodeData shape)
    {
        SubjectOf(owner).Add(GeneratedShape, Iri(GeneratedShape) + " " + Iri(shape.Id!));
        Add(shape);
    }

    public override string ToString()
    {
        var text = string.Concat(_prefixes.Select(p => $"@prefix {p.Key}: <{p.Value}> .\n"))
            + string.Concat(_subjects.Select(s => $"\n{Iri(s.Key)}\n  {string.Join(" ;\n  ", s.Value.InOrder())} .\n"));
        for (var i = 0; i < text.Length; i++)
        {
            if (char.IsHighSurrogate(text[i]) && i + 1 < text.Length && char.IsLowSurrogate(text[i + 1]))
            {
                i++;
            }
            else if (char.IsSurrogate(text[i]))
            {
                throw new ShapeException("A text of a shape holds half of a surrogate pair, which is no character: no file can hold it.");
            }
        }

        return text;
    }

    private Statements SubjectOf(string id)
    {
        if (!_subjects.TryGetValue(id, out var statements))
        {
            _subjects.Add(id, statements = new Statements());
        }

        return statements;
    }

    private void Subject(DescriptionTerm node, ShapeMetadata shape)
    {
        var statements = SubjectOf(node.Id!);
        if (shape.TargetClass is { } type)
        {
            statements.Add(Iris.RdfType, "a " + Iri(type));
        }

        Describe(statements, node, shape);
    }

    private void Describe(Statements statements, DescriptionTerm node, ShapeMetadata shape)
    {
        if (!ShapeRegistry.IsBuiltIn(shape.Id))
        {
            throw new ShapeException($"A shape given as data holds a {shape.Name}. Only the shapes that describe shapes can be written.");
        }

        foreach (var (label, value) in node.Properties)
        {
            var property = shape.Find(label)!;
            var predicate = property.Path.Iri!;
            var name = predicate == Iris.RdfType ? "a" : Iri(predicate);
            if (property.List && value is ListTerm list)
            {
                statements.Add(predicate, $"{name} {Cells(list, node.Id is null ? null : $"{node.Id}.{label}", property)}");
                continue;
            }

            foreach (var item in value is ListTerm set ? set.Items : [value])
            {
                if (item is not NothingTerm)
                {
                    statements.Add(predicate, $"{name} {Value(item, property)}", isBlank: item is DescriptionTerm { Id: null });
                }
            }
        }
    }

    private string Value(Term value, PropertyMetadata property)
    {
        switch (value)
        {
            case ReferenceTerm node:
                return Iri(node.Id);
            case LiteralTerm { Value: string text }:
                return Quoted(text);
            case LiteralTerm { Value: bool flag }:
                return Typed(flag ? "true" : "false", Xsd.Boolean);
            case LiteralTerm { Value: double number }:
                return Typed(new JsonWriter().Number(number).ToString(), property.Datatype switch
                {
                    Xsd.Integer or Xsd.Long or Xsd.Decimal or Xsd.Float or Xsd.Double => property.Datatype,
                    _ => double.IsInteger(number) ? Xsd.Integer : Xsd.Double,
                });
            case DateTerm date:
                return Typed(new JsonWriter().Date(date.Utc).ToString().Trim('"'), Xsd.DateTime);
            case DescriptionTerm node:
                // Validation has seen to it that there is a shape.
                var shape = node.Shape ?? Shapes.Get(property.ValueShapeType!);
                if (node.Id is null)
                {
                    return Blank(node, shape);
                }

                Subject(node, shape);
                return Iri(node.Id);
            default:
                throw new ShapeException($"The value of '{property.Label}' is computed or known by name only; a shape needs its value.");
        }
    }

    private string Blank(DescriptionTerm node, ShapeMetadata shape)
    {
        if (Items(node, shape) is { } items)
        {
            return $"( {string.Join(' ', items)} )";
        }

        var statements = new Statements();
        Describe(statements, node, shape);
        return statements.InOrder().ToList() is { Count: > 0 } lines ? $"[ {string.Join(" ; ", lines)} ]" : "[]";
    }

    /// <summary>The members of a list whose cells are all blank and hold nothing else; null for any other node.</summary>
    private List<string>? Items(DescriptionTerm node, ShapeMetadata shape)
    {
        var found = new List<(Term First, PropertyMetadata Property)>();
        while (true)
        {
            (Term Value, PropertyMetadata Property)? first = null, rest = null;
            foreach (var (label, value) in node.Properties)
            {
                var property = shape.Find(label)!;
                if (property.Path.Iri == Iris.RdfFirst && value is not ListTerm and not NothingTerm)
                {
                    first = (value, property);
                }
                else if (property.Path.Iri == Iris.RdfRest)
                {
                    rest = (value, property);
                }
                else
                {
                    return null;
                }
            }

            if (first is not { } member || rest is not { } next)
            {
                return null;
            }

            found.Add(member);
            switch (next.Value)
            {
                case ReferenceTerm { Id: Iris.RdfNil }:
                    return [.. found.Select(f => Value(f.First, f.Property))];
                case DescriptionTerm { Id: null } cell:
                    (node, shape) = (cell, cell.Shape ?? Shapes.Get(next.Property.ValueShapeType!));
                    break;
                default:
                    return null;
            }
        }
    }

    /// <summary>The cells of a list property, which have IRIs; gives the first.</summary>
    private string Cells(ListTerm list, string? baseIri, PropertyMetadata property)
    {
        if (baseIri is null)
        {
            throw new ShapeException($"The list '{property.Label}' of a node without an IRI cannot be written: its cells take their IRIs from the node.");
        }

        for (var i = 0; i < list.Items.Length; i++)
        {
            var cell = SubjectOf($"{baseIri}.{i}");
            cell.Add(Iris.RdfType, "a " + Iri(Iris.Rdf + "List"));
            cell.Add(Iris.RdfFirst, $"{Iri(Iris.RdfFirst)} {Value(list.Items[i], property)}");
            cell.Add(Iris.RdfRest, $"{Iri(Iris.RdfRest)} {Iri(i + 1 < list.Items.Length ? $"{baseIri}.{i + 1}" : Iris.RdfNil)}");
        }

        return Iri(list.Items.IsEmpty ? Iris.RdfNil : baseIri + ".0");
    }

    private string Iri(string iri)
    {
        foreach (var (name, ns) in _longestFirst)
        {
            if (iri.StartsWith(ns, StringComparison.Ordinal) && LocalName().IsMatch(iri.AsSpan(ns.Length)))
            {
                return $"{name}:{iri[ns.Length..]}";
            }
        }

        return Iris.IsSafe(iri) ? $"<{iri}>" : throw new ShapeException($"\"{iri}\" is no valid IRI.");
    }

    private string Typed(string text, string datatype) => $"\"{text}\"^^{Iri(datatype)}";

    private static string Quoted(string text) => "\"" + Special().Replace(text, m => m.Value switch
    {
        "\\" => "\\\\",
        "\"" => "\\\"",
        "\n" => "\\n",
        "\r" => "\\r",
        "\t" => "\\t",
        "\b" => "\\b",
        _ => "\\f",
    }) + "\"";

    [GeneratedRegex(@"\A[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?\z", RegexOptions.CultureInvariant)]
    private static partial Regex PrefixName();

    [GeneratedRegex(@"\A(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex LocalName();

    [GeneratedRegex("[\\\\\"\n\r\t\b\f]", RegexOptions.CultureInvariant)]
    private static partial Regex Special();

    /// <summary>The statements about one subject.</summary>
    private sealed class Statements
    {
        private readonly List<(string Predicate, string Text)> _statements = [];

        /// <param name="predicate">The IRI of the predicate, which gives the order.</param>
        /// <param name="text">The statement.</param>
        /// <param name="isBlank">The object is a blank node: another one like it is another node.</param>
        public void Add(string predicate, string text, bool isBlank = false)
        {
            if (isBlank || !_statements.Contains((predicate, text)))
            {
                _statements.Add((predicate, text));
            }
        }

        public IEnumerable<string> InOrder() => _statements
            .OrderByDescending(s => s.Predicate == Iris.RdfType)
            .ThenBy(s => s.Predicate, StringComparer.Ordinal)
            .ThenBy(s => s.Text, StringComparer.Ordinal)
            .Select(s => s.Text);
    }
}

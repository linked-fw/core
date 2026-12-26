using System.Text.Json;

namespace Linked;

/// <summary>What a <see cref="PropertyPath"/> is.</summary>
public enum PathKind
{
    /// <summary>One predicate.</summary>
    Predicate,

    /// <summary>One path after the other: <c>a/b</c>.</summary>
    Sequence,

    /// <summary>Either path: <c>a|b</c>.</summary>
    Alternative,

    /// <summary>The path backwards: <c>^a</c>.</summary>
    Inverse,

    /// <summary>Any number of times: <c>a*</c>.</summary>
    ZeroOrMore,

    /// <summary>At least once: <c>a+</c>.</summary>
    OneOrMore,

    /// <summary>At most once: <c>a?</c>.</summary>
    ZeroOrOne,

    /// <summary>Any predicate but these: <c>!(a|^b)</c>.</summary>
    NegatedSet,
}

/// <summary>A property path, parsed from the text a <see cref="PropertyAttribute"/> holds.</summary>
public sealed class PropertyPath
{
    private const string OperatorCharacters = "/|^*+?()!<";

    private PropertyPath(PathKind kind, string? iri, IReadOnlyList<PropertyPath> items)
    {
        Kind = kind;
        Iri = iri;
        Items = items;
    }

    /// <summary>The kind of the path.</summary>
    public PathKind Kind { get; }

    /// <summary>The IRI or prefixed name, as written, when the path is one predicate.</summary>
    public string? Iri { get; }

    /// <summary>The parts of the path; none when it is one predicate.</summary>
    public IReadOnlyList<PropertyPath> Items { get; }

    /// <summary>The path in SPARQL syntax.</summary>
    public override string ToString() => Kind switch
    {
        PathKind.Predicate => Iri!,
        PathKind.Sequence => string.Join('/', Items.Select(Grouped)),
        PathKind.Alternative => string.Join('|', Items.Select(Grouped)),
        PathKind.Inverse => "^" + Grouped(Items[0]),
        PathKind.ZeroOrMore => Grouped(Items[0]) + "*",
        PathKind.OneOrMore => Grouped(Items[0]) + "+",
        PathKind.ZeroOrOne => Grouped(Items[0]) + "?",
        _ => "!(" + string.Join('|', Items) + ")",
    };

    private static string Grouped(PropertyPath item) =>
        item.Kind is PathKind.Predicate ? item.ToString() : "(" + item + ")";

    /// <summary>Reads a path.</summary>
    /// <exception cref="ShapeException">The text is no property path, or a step is no IRI.</exception>
    public static PropertyPath Parse(string text)
    {
        ArgumentNullException.ThrowIfNull(text);
        if (IsBareIri(text) || text.AsSpan().IndexOfAny(OperatorCharacters) < 0)
        {
            return Step(text, text);
        }

        var parser = new Parser(text);
        return parser.ParseAll();
    }

    /// <summary>Reads a path as core writes it in JSON: <c>{"id": …}</c>, <c>{"seq": [ … ]}</c> and so on, or a text that is one step.</summary>
    /// <exception cref="ShapeException">It is no path, or a step is no IRI.</exception>
    internal static PropertyPath Read(JsonElement json, string at)
    {
        if (json.ValueKind == JsonValueKind.String && Parse(json.GetString()!) is { Kind: PathKind.Predicate } step)
        {
            return step;
        }

        if (json.ValueKind != JsonValueKind.Object || json.EnumerateObject().ToArray() is not [{ Name: var name, Value: var value }])
        {
            throw Wrong();
        }

        return name switch
        {
            "id" when value.ValueKind == JsonValueKind.String => Step(value.GetString()!, value.GetString()!),
            "seq" => Of(PathKind.Sequence, Items()),
            "alt" => Of(PathKind.Alternative, Items()),
            "inv" => Of(PathKind.Inverse, Read(value, at)),
            "zeroOrMore" => Of(PathKind.ZeroOrMore, Read(value, at)),
            "oneOrMore" => Of(PathKind.OneOrMore, Read(value, at)),
            "zeroOrOne" => Of(PathKind.ZeroOrOne, Read(value, at)),
            "negatedPropertySet" when Items() is var items
                && items.All(i => i.Kind == PathKind.Predicate || i is { Kind: PathKind.Inverse, Items: [{ Kind: PathKind.Predicate }] }) => Of(PathKind.NegatedSet, items),
            _ => throw Wrong(),
        };

        PropertyPath[] Items() => value.ValueKind == JsonValueKind.Array && value.GetArrayLength() > 0
            ? [.. value.EnumerateArray().Select(item => Read(item, at))]
            : throw Wrong();

        ShapeException Wrong() => new($"The path of <{at}> cannot be read.");
    }

    private static bool IsBareIri(string text)
    {
        var scheme = Iris.SchemeLength(text);
        if (scheme < 0)
        {
            return false;
        }

        return text.AsSpan(scheme + 1).StartsWith("//")
            ? text.AsSpan().IndexOfAny("|^*+?()!<> \t\r\n") < 0
            : text.AsSpan().IndexOfAny(OperatorCharacters) < 0;
    }

    private static PropertyPath Step(string iri, string text)
    {
        if (iri.Length == 0 || !iri.Contains(':', StringComparison.Ordinal) || !Iris.IsSafe(iri))
        {
            throw new ShapeException(
                $"Invalid step \"{iri}\" in the property path \"{text}\": a step is an absolute IRI " +
                "(https://example.org/name, <urn:x:name>) or a prefixed name (ex:name).");
        }

        return new PropertyPath(PathKind.Predicate, iri, []);
    }

    private static PropertyPath Of(PathKind kind, params PropertyPath[] items) => new(kind, null, items);

    /// <summary>The path grammar of SPEC section 2.</summary>
    private sealed class Parser(string text)
    {
        private int _position;

        public PropertyPath ParseAll()
        {
            var path = Alternative();
            SkipSpace();
            return _position == text.Length ? path : throw Error($"unexpected '{text[_position]}'");
        }

        private PropertyPath Alternative() => Joined(PathKind.Alternative, '|', Sequence);

        private PropertyPath Sequence() => Joined(PathKind.Sequence, '/', Unary);

        private PropertyPath Joined(PathKind kind, char separator, Func<PropertyPath> part)
        {
            var items = new List<PropertyPath> { part() };
            while (Take(separator))
            {
                items.Add(part());
            }

            return items.Count == 1 ? items[0] : Of(kind, [.. items]);
        }

        private PropertyPath Unary()
        {
            if (Take('^'))
            {
                return Of(PathKind.Inverse, Unary());
            }

            var primary = Primary();
            return Take('*') ? Of(PathKind.ZeroOrMore, primary)
                : Take('+') ? Of(PathKind.OneOrMore, primary)
                : Take('?') ? Of(PathKind.ZeroOrOne, primary)
                : primary;
        }

        private PropertyPath Primary()
        {
            if (Take('('))
            {
                var group = Alternative();
                Expect(')');
                return group;
            }

            if (!Take('!'))
            {
                return Predicate();
            }

            if (!Take('('))
            {
                return Of(PathKind.NegatedSet, NegatedItem());
            }

            var items = new List<PropertyPath> { NegatedItem() };
            while (Take('|'))
            {
                items.Add(NegatedItem());
            }

            Expect(')');
            return Of(PathKind.NegatedSet, [.. items]);
        }

        private PropertyPath NegatedItem() => Take('^') ? Of(PathKind.Inverse, Predicate()) : Predicate();

        private PropertyPath Predicate()
        {
            SkipSpace();
            var start = _position;
            if (Take('<'))
            {
                var end = text.IndexOf('>', _position);
                if (end < 0)
                {
                    throw Error("expected '>'");
                }

                var iri = text[_position..end];
                _position = end + 1;
                return Step(iri, text);
            }

            while (_position < text.Length && !char.IsWhiteSpace(text[_position]) && !"/|*+?()^!".Contains(text[_position]))
            {
                _position++;
            }

            return _position > start ? Step(text[start.._position], text) : throw Error("expected an IRI or a prefixed name");
        }

        private bool Take(char expected)
        {
            SkipSpace();
            if (_position >= text.Length || text[_position] != expected)
            {
                return false;
            }

            _position++;
            return true;
        }

        private void Expect(char expected)
        {
            if (!Take(expected))
            {
                throw Error($"expected '{expected}'");
            }
        }

        private void SkipSpace()
        {
            while (_position < text.Length && char.IsWhiteSpace(text[_position]))
            {
                _position++;
            }
        }

        private ShapeException Error(string problem) =>
            new($"The property path \"{text}\" cannot be read: {problem} at position {_position}.");
    }
}

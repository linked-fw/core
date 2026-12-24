using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.RegularExpressions;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Reads the data files of ontologies, Turtle 1.1, and gives their triples as N-Triples (SPEC section 30). An IRI keeps its spelling:
/// the readers there are for .NET pass it through <see cref="Uri"/>, which changes some, and then it is the name of another node.
/// </summary>
/// <remarks>What it does not know, it refuses with a <see cref="FormatException"/>. It skips nothing: the store would lack it.</remarks>
internal sealed partial class TurtleReader
{
    // The characters of names, from the grammar of Turtle. Beyond \uFFFF they are pairs.
    private const string NameStart = @"[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD]|[\uD800-\uDB7F][\uDC00-\uDFFF]";
    private const string NameMore = NameStart + @"|[-_0-9\u00B7\u0300-\u036F\u203F\u2040]";
    private const string Escaped = @"%[0-9A-Fa-f]{2}|\\[-_~.!$&'()*+,;=/?#@%]";

    private readonly string _source;
    private readonly string _text;
    private readonly Action<string, string, string> _emit;
    private readonly Dictionary<string, string> _prefixes = new(StringComparer.Ordinal);
    private string? _base;
    private int _at;
    private int _unnamed;

    private TurtleReader(string source, string text, Action<string, string, string> emit) => (_source, _text, _emit) = (source, text, emit);

    /// <summary>The triples of several files as one text, in their order, each once. A label stands for another node in each file.</summary>
    /// <exception cref="FormatException">A file is no Turtle. The message has its name and the line.</exception>
    public static string ToNTriples(IEnumerable<(string Name, string Text)> files)
    {
        var lines = new StringBuilder();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var labels = 0;
        foreach (var (name, text) in files)
        {
            // The labels are given in the order of the lines, so the same files give the same text.
            var known = new Dictionary<string, string>(StringComparer.Ordinal);
            new TurtleReader(name, text, (subject, predicate, value) =>
            {
                var line = $"{Label(subject)} {predicate} {Label(value)} .\n";
                if (seen.Add(line))
                {
                    lines.Append(line);
                }
            }).Read();

            string Label(string term)
            {
                if (!term.StartsWith("_:", StringComparison.Ordinal))
                {
                    return term;
                }

                if (!known.TryGetValue(term, out var label))
                {
                    known.Add(term, label = string.Create(CultureInfo.InvariantCulture, $"_:b{labels++}"));
                }

                return label;
            }
        }

        return lines.ToString();
    }

    private static string Iri(string iri) => $"<{iri}>";

    private static string Typed(string text, string datatype) => $"\"{text}\"^^<{datatype}>";

    private void Read()
    {
        _at = _text.StartsWith('\uFEFF') ? 1 : 0;
        while (Skip() is not '\0')
        {
            if (Take(Directive()) is { } directive)
            {
                ReadDirective(directive.Value.TrimStart('@').ToUpperInvariant(), needsDot: directive.Value[0] == '@');
                continue;
            }

            var subject = Skip() == '[' ? Described(out var isDescribed) : Node(out isDescribed);
            if (!isDescribed || Skip() != '.')
            {
                Predicates(subject);
            }

            Expect('.');
        }
    }

    private void ReadDirective(string name, bool needsDot)
    {
        Skip();
        if (name == "BASE")
        {
            _base = ReadIri();
        }
        else
        {
            var prefix = Take(PrefixedName()) is { Groups: [_, var found, { Length: 0 }] } ? found.Value : throw Wrong("a prefix, as ex:");
            Skip();
            _prefixes[prefix] = ReadIri();
        }

        if (needsDot)
        {
            Expect('.');
        }
    }

    /// <summary>Reads what is said about a node, up to the <c>.</c> or <c>]</c> behind it.</summary>
    private void Predicates(string subject)
    {
        while (true)
        {
            Skip();
            var predicate = Take(TypeKeyword()) is not null ? Iri(Rdf.type) : NamedNode() ?? throw Wrong("a predicate");
            do
            {
                _emit(subject, predicate, Value());
            }
            while (TakeCharacter(','));

            if (Skip() != ';')
            {
                return;
            }

            while (TakeCharacter(';'))
            {
            }

            if (Skip() is '.' or ']')
            {
                return;
            }
        }
    }

    private string Value() => Skip() switch
    {
        '"' or '\'' => Text(),
        '[' => Described(out _),
        _ when Take(Number()) is { } number => Typed(
            number.Value, number.Groups["exponent"].Success ? Xsd.double_ : number.Groups["fraction"].Success ? Xsd.decimal_ : Xsd.integer),
        _ when Take(Flag()) is { } flag => Typed(flag.Value, Xsd.boolean),
        _ => Node(out _),
    };

    private string Node(out bool isDescribed)
    {
        isDescribed = false;
        return Skip() == '(' ? List()
            : Take(Label()) is { } label ? label.Value
            : NamedNode() ?? throw Wrong("a node or a value");
    }

    private string? NamedNode()
    {
        if (_at < _text.Length && _text[_at] == '<')
        {
            return Iri(ReadIri());
        }

        return Take(PrefixedName()) is not { Groups: [_, var prefix, var name] } match ? null
            : _prefixes.TryGetValue(prefix.Value, out var start) ? Iri(start + EscapedCharacter().Replace(name.Value, "$1"))
            : throw Error($"the prefix \"{prefix.Value}:\" is not declared", match.Index);
    }

    /// <summary>Reads <c>[…]</c>.</summary>
    /// <param name="isDescribed">Whether there is anything in it.</param>
    /// <param name="found">Is told the node before what is in it is read.</param>
    private string Described(out bool isDescribed, Action<string>? found = null)
    {
        CheckDepth();
        Expect('[');
        var node = NewNode();
        found?.Invoke(node);
        isDescribed = Skip() != ']';
        if (isDescribed)
        {
            Predicates(node);
        }

        Expect(']');
        return node;
    }

    /// <summary>Reads <c>(…)</c>. The triples come in the order core gives them, so that a hash of them would be the same.</summary>
    /// <param name="found">Is told the list before its end is written.</param>
    private string List(Action<string>? found = null)
    {
        CheckDepth();
        Expect('(');
        if (TakeCharacter(')'))
        {
            found?.Invoke(Iri(Rdf.nil));
            return Iri(Rdf.nil);
        }

        var first = NewNode();
        var last = first;
        while (true)
        {
            var place = last;
            Action<string> write = item => _emit(place, Iri(Rdf.first), item);
            switch (Skip())
            {
                case '[':
                    Described(out _, write);
                    break;
                case '(':
                    List(write);
                    break;
                default:
                    write(Value());
                    break;
            }

            if (TakeCharacter(')'))
            {
                break;
            }

            last = NewNode();
            _emit(place, Iri(Rdf.rest), last);
        }

        found?.Invoke(first);
        _emit(last, Iri(Rdf.rest), Iri(Rdf.nil));
        return first;
    }

    private string Text()
    {
        var text = QuotedText();
        Skip();
        if (Take(Language()) is { } language)
        {
            return $"\"{text}\"@{language.Groups[1].Value.ToLowerInvariant()}";
        }

        if (string.CompareOrdinal(_text, _at, "^^", 0, 2) != 0)
        {
            return $"\"{text}\"";
        }

        _at += 2;
        Skip();
        var start = _at;
        return (NamedNode() ?? throw Wrong("a datatype"))[1..^1] switch
        {
            Xsd.string_ => $"\"{text}\"",
            Rdf.langString => throw Error("a text of the type rdf:langString needs its language, as \"bird\"@en", start),
            var datatype => Typed(text, datatype),
        };
    }

    /// <summary>Reads a text in one or three quotes, and gives it as it stands in N-Triples.</summary>
    private string QuotedText()
    {
        var start = _at;
        var quote = _text[_at];
        var isLong = string.CompareOrdinal(_text, _at, new string(quote, 3), 0, 3) == 0;
        _at += isLong ? 3 : 1;
        var text = new StringBuilder();
        while (_at < _text.Length)
        {
            var character = _text[_at];
            if (character == quote && (!isLong || string.CompareOrdinal(_text, _at, new string(quote, 3), 0, 3) == 0))
            {
                _at += isLong ? 3 : 1;
                return text.ToString();
            }

            if (character is '\n' or '\r' && !isLong)
            {
                throw Error("a text over several lines stands in three quotes", start);
            }

            foreach (var part in character == '\\' ? TakeEscape() : _text.AsSpan(_at++, 1))
            {
                Append(part);
            }
        }

        throw Error("a text has no end", start);

        void Append(char part) => _ = part switch
        {
            '"' or '\\' => text.Append('\\').Append(part),
            '\n' => text.Append("\\n"),
            '\r' => text.Append("\\r"),
            '\t' => text.Append("\\t"),
            '\b' => text.Append("\\b"),
            '\f' => text.Append("\\f"),
            < ' ' or '\u007F' or > '\uFFFD' => text.Append("\\u").Append(((int)part).ToString("X4", CultureInfo.InvariantCulture)),
            _ => text.Append(part),
        };
    }

    private ReadOnlySpan<char> TakeEscape()
    {
        if (Take(EscapedCodePoint()) is { } code)
        {
            return Character(code);
        }

        var place = _at + 1 < _text.Length ? @"tbnrf""'\".IndexOf(_text[_at + 1], StringComparison.Ordinal) : -1;
        if (place < 0)
        {
            throw Error("a \\ in a text stands before one of t b n r f \" ' \\ u U", _at);
        }

        _at += 2;
        return "\t\b\n\r\f\"'\\".AsSpan(place, 1);
    }

    private string ReadIri()
    {
        var start = _at;
        var match = Take(FullIri()) ?? throw Wrong("an IRI, as <https://example.org/x>, without spaces or any of \" { } | ^ ` in it");
        var iri = CodePoint().Replace(match.Groups[1].Value, Character);
        if (iri.AsSpan().ContainsAny("<>\"{}|^`\\") || iri.Any(c => c <= ' '))
        {
            throw Error("an IRI has a character that none can have", start);
        }

        return HasScheme().IsMatch(iri) ? iri
            : _base is null ? throw Error($"<{iri}> is relative, and the file has no @base", start)
            : Resolve(_base, iri) ?? throw Error($"<{iri}> is relative, and the @base <{_base}> has no folders", start);
    }

    /// <summary>RFC 3986, section 5.2, on the text of the IRIs.</summary>
    /// <returns><c>null</c> for a base like <c>urn:a/b</c>, where readers disagree on what stays of it.</returns>
    private static string? Resolve(string root, string reference)
    {
        var from = IriParts().Match(root).Groups;
        var to = IriParts().Match(reference).Groups;
        var start = from["scheme"].Value;
        if (to["authority"].Success)
        {
            return start + to["authority"].Value + WithoutDots(to["path"].Value) + to["query"].Value + to["fragment"].Value;
        }

        start += from["authority"].Value;
        var path = to["path"].Value;
        if (path.Length == 0)
        {
            return start + from["path"].Value + (to["query"].Success ? to["query"].Value : from["query"].Value) + to["fragment"].Value;
        }

        if (path[0] != '/')
        {
            var folder = from["path"].Value;
            if (!from["authority"].Success && !folder.StartsWith('/'))
            {
                return null;
            }

            path = from["authority"].Success && folder.Length == 0 ? "/" + path : folder[..(folder.LastIndexOf('/') + 1)] + path;
        }

        return start + WithoutDots(path) + to["query"].Value + to["fragment"].Value;
    }

    private static string WithoutDots(string path)
    {
        var parts = path.Split('/');
        var kept = new List<string>();
        for (var i = 0; i < parts.Length; i++)
        {
            if (parts[i] is not ("." or ".."))
            {
                kept.Add(parts[i]);
                continue;
            }

            // The empty part before the first slash stays.
            if (parts[i] == ".." && kept.Count > 1)
            {
                kept.RemoveAt(kept.Count - 1);
            }

            if (i == parts.Length - 1)
            {
                kept.Add("");
            }
        }

        return string.Join('/', kept);
    }

    private string Character(Match code)
    {
        var number = uint.Parse(code.ValueSpan[2..], NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture);
        return Rune.IsValid(number) ? new Rune(number).ToString() : throw Error($"{code.Value} is no character", code.Index);
    }

    /// <summary>A node without a name. No label in the text looks like this.</summary>
    private string NewNode() => string.Create(CultureInfo.InvariantCulture, $"_: {_unnamed++}");

    private void CheckDepth()
    {
        if (!RuntimeHelpers.TryEnsureSufficientExecutionStack())
        {
            throw Error("too many brackets are nested", _at);
        }
    }

    /// <summary>Goes to the next thing that is no space and no comment.</summary>
    /// <returns>Its first character; <c>\0</c> at the end.</returns>
    private char Skip()
    {
        Take(Space());
        return _at < _text.Length ? _text[_at] is '\0' ? throw Wrong("anything else") : _text[_at] : '\0';
    }

    private Match? Take(Regex token)
    {
        var match = token.Match(_text, _at);
        if (!match.Success)
        {
            return null;
        }

        _at += match.Length;
        return match;
    }

    private bool TakeCharacter(char character)
    {
        var isNext = Skip() == character;
        _at += isNext ? 1 : 0;
        return isNext;
    }

    private void Expect(char character)
    {
        if (!TakeCharacter(character))
        {
            throw Wrong($"\"{character}\"");
        }
    }

    private FormatException Wrong(string expected)
    {
        var rest = _text.AsSpan(_at);
        var end = rest.IndexOfAny(" \t\r\n");
        rest = end < 0 ? rest : rest[..end];
        var found = rest.IsEmpty ? "the end of the text" : $"\"{(rest.Length > 40 ? $"{rest[..40]}…" : rest)}\"";
        return Error($"{expected} is expected, and not {found}", _at);
    }

    private FormatException Error(string problem, int place) =>
        new($"{_source}, line {_text.AsSpan(0, place).Count('\n') + 1}: {problem}.");

    [GeneratedRegex(@"\G(?>[ \t\r\n]+|\#[^\r\n]*)*")]
    private static partial Regex Space();

    [GeneratedRegex(@"\G(?:@(?:prefix|base)(?=[ \t\r\n<:\#])|(?i:PREFIX|BASE)(?=[ \t\r\n<\#]))", RegexOptions.CultureInvariant)]
    private static partial Regex Directive();

    [GeneratedRegex(@"\G<([^\x00-\x20<>""{}|^`\\]*(?>\\u[0-9A-Fa-f]{4}|\\U[0-9A-Fa-f]{8}|[^\x00-\x20<>""{}|^`\\]+)*)>")]
    private static partial Regex FullIri();

    [GeneratedRegex(@"\G((?:" + NameStart + @")(?:\.*(?:" + NameMore + @"))*)?:((?:" + NameStart + @"|[_:0-9]|" + Escaped + @")(?:\.*(?:" + NameMore + @"|:|" + Escaped + @"))*)?")]
    private static partial Regex PrefixedName();

    [GeneratedRegex(@"\G_:(?:" + NameStart + @"|[_0-9])(?:\.*(?:" + NameMore + @"))*")]
    private static partial Regex Label();

    [GeneratedRegex(@"\Ga(?!" + NameMore + @"|[.:])")]
    private static partial Regex TypeKeyword();

    [GeneratedRegex(@"\G(?:true|false)(?!" + NameMore + @"|:)")]
    private static partial Regex Flag();

    [GeneratedRegex(@"\G[+-]?(?:(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?<exponent>[eE][+-]?[0-9]+)|[0-9]*(?<fraction>\.[0-9]+)|[0-9]+)")]
    private static partial Regex Number();

    [GeneratedRegex(@"\G@([A-Za-z]+(?:-[A-Za-z0-9]+)*)(?!-)")]
    private static partial Regex Language();

    [GeneratedRegex(@"\\(?:u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})")]
    private static partial Regex CodePoint();

    [GeneratedRegex(@"\G\\(?:u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})")]
    private static partial Regex EscapedCodePoint();

    [GeneratedRegex(@"\\(.)")]
    private static partial Regex EscapedCharacter();

    [GeneratedRegex(@"^[A-Za-z][A-Za-z0-9+.-]*:")]
    private static partial Regex HasScheme();

    [GeneratedRegex(@"^(?<scheme>[A-Za-z][A-Za-z0-9+.-]*:)?(?<authority>//[^/?#]*)?(?<path>[^?#]*)(?<query>\?[^#]*)?(?<fragment>#.*)?$", RegexOptions.Singleline)]
    private static partial Regex IriParts();
}

using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// Runs a JavaScript regular expression, the kind <see cref="PropertyAttribute.Pattern"/> holds and every other reader of the
/// shape uses. The syntax is nearly .NET's, but <c>$</c>, <c>.</c>, <c>\d</c>, <c>\s</c>, <c>\w</c>, <c>\b</c>, a bracket in a character
/// class and the escapes only one of them has mean something else.
/// </summary>
/// <remarks>
/// Two things are left as .NET has them: with the flag <c>i</c>, <c>k</c> also matches the Kelvin sign, and a group inside a
/// repetition keeps what it matched before.
/// </remarks>
internal static partial class JavaScriptPattern
{
    private const string LineEnd = @"\n\r\u2028\u2029";
    private const string Digit = "0-9";
    private const string NoDigit = @"\u0000-/:-\uffff";
    private const string Word = "0-9A-Z_a-z";
    private const string NoWord = @"\u0000-/:-@\[-\^`{-\uffff";
    private const string Space = @"\t-\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";
    private const string NoSpace =
        @"\u0000-\u0008\u000e-\u001f!-\u009f\u00a1-\u167f\u1681-\u1fff\u200b-\u2027\u202a-\u202e\u2030-\u205e\u2060-\u2fff\u3001-\ufefe\uff00-\uffff";

    private const string Boundary = $"(?:(?<=[{Word}])(?![{Word}])|(?<![{Word}])(?=[{Word}]))";
    private const string NoBoundary = $"(?:(?<=[{Word}])(?=[{Word}])|(?<![{Word}])(?![{Word}]))";

    /// <summary>
    /// The pattern as JavaScript itself would write it down (<c>RegExp.source</c>): what the metadata, the Turtle and the hash hold
    /// (SPEC section 2). Doing it again changes nothing.
    /// </summary>
    public static string Source(string pattern)
    {
        if (pattern.Length == 0)
        {
            return "(?:)";
        }

        var source = new StringBuilder();
        var inClass = false;
        for (var i = 0; i < pattern.Length; i++)
        {
            var c = pattern[i];
            if (c == '\\' && i + 1 < pattern.Length)
            {
                var next = pattern[++i];
                source.Append(EscapedLineEnd(next) ?? $"\\{next}");
                continue;
            }

            inClass = c == '[' || (inClass && c != ']');
            source.Append(EscapedLineEnd(c) ?? (c == '/' && !inClass ? @"\/" : c.ToString()));
        }

        return source.ToString();
    }

    /// <summary>The flags in the order JavaScript gives them.</summary>
    /// <exception cref="ShapeException">A flag is unknown or given twice.</exception>
    public static string? Flags(string? flags) =>
        string.IsNullOrEmpty(flags) ? null
        : flags.Distinct().Count() == flags.Length && flags.All("ims".Contains) ? string.Concat(flags.Order())
        : throw new ShapeException($"The pattern flags \"{flags}\" are wrong: use any of i, m and s, each once.");

    /// <summary>Says early, when the shape is declared, that a pattern is no regular expression.</summary>
    /// <exception cref="ShapeException">It is none.</exception>
    public static void Check(string pattern, string? flags)
    {
        try
        {
            _ = Compile(pattern, flags);
        }
        catch (ArgumentException error)
        {
            throw new ShapeException($"The pattern \"{pattern}\" is no regular expression: {error.Message}", error);
        }
    }

    public static bool IsMatch(string text, string pattern, string? flags) => Compile(pattern, flags).IsMatch(text);

    private static Regex Compile(string pattern, string? flags)
    {
        flags ??= "";
        var options = RegexOptions.CultureInvariant | (flags.Contains('i') ? RegexOptions.IgnoreCase : RegexOptions.None);
        return new Regex(new Reader(pattern, flags.Contains('m'), flags.Contains('s')).Read(), options, TimeSpan.FromSeconds(5));
    }

    private static string? EscapedLineEnd(char c) => c switch
    {
        '\n' => @"\n",
        '\r' => @"\r",
        '\u2028' => @"\u2028",
        '\u2029' => @"\u2029",
        _ => null,
    };

    private static string Literal(int unit) => $@"\u{unit:x4}";

    private static string? Set(char escape) => escape switch
    {
        'd' => Digit,
        'D' => NoDigit,
        's' => Space,
        'S' => NoSpace,
        'w' => Word,
        'W' => NoWord,
        _ => null,
    };

    /// <summary>An escape, a character class, or the start of a group that captures, with its name.</summary>
    [GeneratedRegex(@"\\.|\[(?:\\.|[^\]])*\]|(?<group>\((?!\?))|(?<group>\(\?<(?![=!])(?<name>[^>]*)>)", RegexOptions.Singleline)]
    private static partial Regex Groups();

    /// <summary>Writes the pattern in .NET's syntax.</summary>
    private sealed class Reader(string pattern, bool multiline, bool dotAll)
    {
        private readonly StringBuilder _result = new();

        /// <summary>The names of the groups, empty for those without one. JavaScript numbers them all in one row, .NET does not.</summary>
        private readonly List<string> _groups = [.. Groups().Matches(pattern).Where(m => m.Groups["group"].Success).Select(m => m.Groups["name"].Value)];

        private int _at;

        public string Read()
        {
            while (_at < pattern.Length)
            {
                var c = pattern[_at++];
                switch (c)
                {
                    case '\\' when _at < pattern.Length:
                        Escape();
                        break;
                    case '[':
                        Class();
                        break;
                    case '(' when _groups.Count > 0 && Groups().Match(pattern, _at - 1) is { Success: true } group && group.Index == _at - 1
                        && group.Groups["name"].Length > 0:
                        _result.Append('(');
                        _at += group.Length - 1;
                        break;
                    case '(' when Next('?') && _at + 1 < pattern.Length && !":=!<".Contains(pattern[_at + 1]):
                        throw new ArgumentException($"JavaScript has no group that starts with (?{pattern[_at + 1]}.");
                    case '.':
                        _result.Append(dotAll ? @"[\s\S]" : $"[^{LineEnd}]");
                        break;
                    case '$':
                        _result.Append(multiline ? $@"(?=[{LineEnd}]|\z)" : @"\z");
                        break;
                    case '^':
                        _result.Append(multiline ? $@"(?<=\A|[{LineEnd}])" : @"\A");
                        break;
                    default:
                        _result.Append(c);
                        break;
                }
            }

            return _result.ToString();
        }

        private bool Next(char expected) => _at < pattern.Length && pattern[_at] == expected;

        private void Escape()
        {
            var c = pattern[_at];
            if (Set(c) is { } set)
            {
                _result.Append('[').Append(set).Append(']');
                _at++;
            }
            else if (c is 'b' or 'B')
            {
                _result.Append(c == 'b' ? Boundary : NoBoundary);
                _at++;
            }
            else if (c == 'k' && _groups.Exists(name => name.Length > 0))
            {
                var end = pattern.IndexOf('>', _at);
                var name = end > _at + 2 && pattern[_at + 1] == '<' ? pattern[(_at + 2)..end] : "";
                Reference(name.Length > 0 && _groups.IndexOf(name) is >= 0 and var index
                    ? index + 1
                    : throw new ArgumentException("\\k names no group."));
                _at = end + 1;
            }
            else if (c is >= '1' and <= '9' && int.TryParse(Digits(3), CultureInfo.InvariantCulture, out var number) && number <= _groups.Count)
            {
                Reference(number);
                _at += number.ToString(CultureInfo.InvariantCulture).Length;
            }
            else
            {
                _result.Append(Literal(Unit()));
            }
        }

        // A group that took no part matches nothing in JavaScript, and fails in .NET.
        private void Reference(int group) => _result.Append($"(?({group})\\{group}|)");

        private string Digits(int most) => string.Concat(pattern.Skip(_at).Take(most).TakeWhile(char.IsAsciiDigit));

        private void Class()
        {
            var negated = Next('^');
            _at += negated ? 1 : 0;
            var members = new StringBuilder();
            while (!Next(']'))
            {
                if (_at == pattern.Length)
                {
                    throw new ArgumentException("a character class is not closed.");
                }

                var (set, first) = Member();
                var isRange = Next('-') && _at + 1 < pattern.Length && pattern[_at + 1] != ']';
                if (!isRange)
                {
                    members.Append(set ?? Literal(first));
                    continue;
                }

                _at++;
                var (lastSet, last) = Member();
                if (set is not null || lastSet is not null)
                {
                    members.Append(set ?? Literal(first)).Append(Literal('-')).Append(lastSet ?? Literal(last));
                }
                else
                {
                    members.Append(first <= last ? $"{Literal(first)}-{Literal(last)}" : throw new ArgumentException("a range is in the wrong order."));
                }
            }

            _at++;
            _result.Append(members.Length > 0 ? $"[{(negated ? "^" : "")}{members}]" : negated ? @"[\s\S]" : "(?!)");
        }

        private (string? Set, int Unit) Member()
        {
            var c = pattern[_at++];
            if (c != '\\' || _at == pattern.Length)
            {
                return (null, c);
            }

            if (Set(pattern[_at]) is { } set)
            {
                _at++;
                return (set, 0);
            }

            if (pattern[_at] == 'b')
            {
                _at++;
                return (null, '\b');
            }

            return (null, Unit());
        }

        /// <summary>The character an escape stands for; one that means nothing stands for the character itself.</summary>
        private int Unit()
        {
            var c = pattern[_at++];
            switch (c)
            {
                case 't': return '\t';
                case 'n': return '\n';
                case 'v': return '\v';
                case 'f': return '\f';
                case 'r': return '\r';
                case 'x' when Hex(2) is { } two: return two;
                case 'u' when Hex(4) is { } four: return four;
                case 'c' when _at < pattern.Length && char.IsAsciiLetter(pattern[_at]): return pattern[_at++] % 32;
                case 'c':
                    _at--; // The backslash stands for itself.
                    return '\\';
                case >= '0' and <= '7':
                    var value = c - '0';
                    for (var i = 0; i < 2 && _at < pattern.Length && pattern[_at] is >= '0' and <= '7' && (value * 8) + pattern[_at] - '0' <= 255; i++)
                    {
                        value = (value * 8) + pattern[_at++] - '0';
                    }

                    return value;
                default: return c;
            }
        }

        private int? Hex(int length)
        {
            if (_at + length > pattern.Length || !pattern.AsSpan(_at, length).ToString().All(char.IsAsciiHexDigit))
            {
                return null;
            }

            var unit = int.Parse(pattern.AsSpan(_at, length), NumberStyles.HexNumber, CultureInfo.InvariantCulture);
            _at += length;
            return unit;
        }
    }
}

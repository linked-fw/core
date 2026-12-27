using System.Collections.Concurrent;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// Runs a JavaScript regular expression, the kind <see cref="PropertyAttribute.Pattern"/> holds and every other reader of the
/// shape uses. The syntax is nearly .NET's, but <c>$</c>, <c>.</c>, <c>\d</c>, <c>\s</c>, <c>\w</c>, <c>\b</c>, a bracket in a character
/// class, the flags <c>i</c> and <c>u</c>, and the escapes only one of them has mean something else.
/// </summary>
/// <remarks>
/// One thing is left as .NET has it: a group inside a repetition keeps what it matched in an earlier round, where JavaScript
/// forgets it. It shows only with a reference such as <c>\1</c> to a group that a later round skipped.
/// </remarks>
internal static partial class JavaScriptPattern
{
    // Only shapes have patterns, so this grows no further than they do.
    private static readonly ConcurrentDictionary<(string Pattern, string Flags), Regex> Compiled = new();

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
        : flags.Distinct().Count() == flags.Length && flags.All("dgimsuy".Contains) ? string.Concat(flags.Order())
        : throw new ShapeException($"The pattern flags \"{flags}\" are wrong: use any of i, m, s and u, each once. (d, g and y change nothing here, and v has another notation for sets, which .NET cannot read.)");

    /// <summary>The flags SHACL has too. The others are about searching on, or about JavaScript's own notation.</summary>
    public static string? ShaclFlags(string? flags) => flags is null ? null : ShapeReader.TextOrNull(string.Concat(flags.Where("ims".Contains)));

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

    /// <exception cref="ShapeException">The engine of .NET cannot answer.</exception>
    public static bool IsMatch(string text, string pattern, string? flags)
    {
        try
        {
            return Compile(pattern, flags).IsMatch(text);
        }
        catch (Exception error) when (error is RegexMatchTimeoutException or IndexOutOfRangeException)
        {
            // The second is a fault of the engine, with some captures inside a lookaround.
            throw new ShapeException($"The pattern /{pattern}/{flags} cannot be checked: .NET's engine takes too long, or fails on it. Write a simpler one.", error);
        }
    }

    // Case is handled by the reader, as JavaScript and .NET pair different letters.
    private static Regex Compile(string pattern, string? flags) => Compiled.GetOrAdd((pattern, flags ?? ""), static key =>
        new Regex(new Reader(key.Pattern, key.Flags).Read(), RegexOptions.CultureInvariant, TimeSpan.FromSeconds(1)));

    private static string? EscapedLineEnd(char c) => c switch
    {
        '\n' => @"\n",
        '\r' => @"\r",
        '\u2028' => @"\u2028",
        '\u2029' => @"\u2029",
        _ => null,
    };

    /// <summary>An escape, a character class, or the start of a group that captures, with its name.</summary>
    [GeneratedRegex(@"\\.|\[(?:\\.|[^\]])*\]|(?<group>\((?!\?))|(?<group>\(\?<(?![=!])(?<name>[^>]*)>)", RegexOptions.Singleline)]
    private static partial Regex Groups();

    /// <summary>Writes the pattern in .NET's syntax.</summary>
    private sealed class Reader(string pattern, string flags)
    {
        private readonly bool _ignoreCase = flags.Contains('i');
        private readonly bool _multiline = flags.Contains('m');
        private readonly bool _dotAll = flags.Contains('s');
        private readonly bool _unicode = flags.Contains('u');
        private readonly StringBuilder _result = new();

        /// <summary>The names of the groups, empty for those without one. JavaScript numbers them all in one row, .NET does not.</summary>
        private readonly List<string> _groups = [.. Groups().Matches(pattern).Where(m => m.Groups["group"].Success).Select(m => m.Groups["name"].Value)];

        /// <summary>For each open group, whether it may be repeated.</summary>
        private readonly Stack<bool> _open = new();

        private int _at;

        public string Read()
        {
            if (_groups.Where(name => name.Length > 0).GroupBy(name => name).Any(same => same.Count() > 1))
            {
                throw new ArgumentException("two groups have the same name.");
            }

            var canRepeat = false;
            while (_at < pattern.Length)
            {
                var c = pattern[_at++];
                if (!canRepeat && (c is '*' or '+' or '?' || (c == '{' && Quantifier().IsMatch(pattern, _at - 1))))
                {
                    throw new ArgumentException($"there is nothing that {c} can repeat.");
                }

                canRepeat = c switch
                {
                    '^' or '$' or '|' or '(' => false,
                    '\\' => !Next('b') && !Next('B'),
                    ')' => _open.TryPop(out var group) && group,
                    _ => true,
                };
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
                        _open.Push(true);
                        _at += group.Length - 1;
                        break;
                    case '(' when Next('?') && _at + 1 < pattern.Length && !":=!<".Contains(pattern[_at + 1]):
                        throw new ArgumentException($"JavaScript has no group that starts with (?{pattern[_at + 1]}.");
                    case '.':
                        Add(_dotAll ? CharacterSet.Everything : CharacterSet.LineEnds.Complement());
                        break;
                    case '$':
                        _result.Append(_multiline ? $@"(?={CharacterSet.LineEnds.ToPattern(false)}|\z)" : @"\z");
                        break;
                    case '^':
                        _result.Append(_multiline ? $@"(?<=\A|{CharacterSet.LineEnds.ToPattern(false)})" : @"\A");
                        break;
                    case '{' when Quantifier().Match(pattern, _at - 1) is { Success: true } quantifier:
                        _result.Append(quantifier.Value);
                        _at += quantifier.Length - 1;
                        break;
                    case '{' or '}' or ']' when _unicode:
                        throw new ArgumentException($"with the flag u, write \\{c} for the character {c}.");
                    case '(' when Opening().Match(pattern, _at - 1) is { Success: true } opening:
                        _result.Append(opening.Value);
                        _open.Push(opening.Value == "(?:" || (!_unicode && !opening.Value.Contains('<', StringComparison.Ordinal)));
                        _at += opening.Length - 1;
                        break;
                    case '(':
                        _result.Append(c);
                        _open.Push(true);
                        break;
                    case ')' or '|' or '*' or '+' or '?':
                        _result.Append(c);
                        break;
                    default:
                        _at--;
                        Add(CharacterSet.Of(Character()));
                        break;
                }
            }

            return _result.ToString();
        }

        private bool Next(char expected) => _at < pattern.Length && pattern[_at] == expected;

        private void Add(CharacterSet set) => _result.Append((_ignoreCase ? set.WithOtherCase(_unicode) : set).ToPattern(_unicode));

        /// <summary>The next character as it stands: a unit, or with the flag <c>u</c> a code point.</summary>
        private int Character()
        {
            var isPair = _unicode && _at + 1 < pattern.Length && char.IsSurrogatePair(pattern, _at);
            var character = isPair ? char.ConvertToUtf32(pattern, _at) : pattern[_at];
            _at += isPair ? 2 : 1;
            return character;
        }

        private void Escape()
        {
            var c = pattern[_at];
            if (Set() is { } set)
            {
                Add(set);
            }
            else if (c is 'b' or 'B')
            {
                var word = Words.ToPattern(false);
                _result.Append(c == 'b'
                    ? $"(?:(?<={word})(?!{word})|(?<!{word})(?={word}))"
                    : $"(?:(?<={word})(?={word})|(?<!{word})(?!{word}))");
                _at++;
            }
            else if (c == 'k' && (_unicode || _groups.Exists(name => name.Length > 0)))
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
                Add(CharacterSet.Of(EscapedCharacter(inClass: false)));
            }
        }

        // A group that took no part matches nothing in JavaScript, and fails in .NET.
        private void Reference(int group) => _result.Append($"(?({group}){(_ignoreCase ? $"(?i:\\{group})" : $"\\{group}")}|)");

        private string Digits(int most) => string.Concat(pattern.Skip(_at).Take(most).TakeWhile(char.IsAsciiDigit));

        private void Class()
        {
            var negated = Next('^');
            _at += negated ? 1 : 0;
            var members = CharacterSet.Nothing;
            while (!Next(']'))
            {
                var (set, first) = Member();
                var isRange = Next('-') && _at + 1 < pattern.Length && pattern[_at + 1] != ']';
                if (!isRange)
                {
                    members = members.With(set ?? CharacterSet.Of(first));
                    continue;
                }

                _at++;
                var (lastSet, last) = Member();
                if (set is null && lastSet is null)
                {
                    members = members.With(first <= last ? CharacterSet.Range(first, last) : throw new ArgumentException("a range is in the wrong order."));
                }
                else if (_unicode)
                {
                    throw new ArgumentException("with the flag u, write \\- beside \\d, \\s and \\w in a character class.");
                }
                else
                {
                    members = members.With(set ?? CharacterSet.Of(first)).With(CharacterSet.Of('-')).With(lastSet ?? CharacterSet.Of(last));
                }
            }

            _at++;
            members = _ignoreCase ? members.WithOtherCase(_unicode) : members;
            _result.Append((negated ? members.Complement() : members).ToPattern(_unicode));
        }

        private (CharacterSet? Set, int Character) Member()
        {
            if (_at == pattern.Length)
            {
                throw new ArgumentException("a character class is not closed.");
            }

            if (pattern[_at] != '\\' || _at + 1 == pattern.Length)
            {
                return (null, Character());
            }

            _at++;
            return Set() is { } set ? (set, 0) : (null, EscapedCharacter(inClass: true));
        }

        private CharacterSet Words => _ignoreCase && _unicode ? CharacterSet.Words.WithOtherCase(true) : CharacterSet.Words;

        /// <summary>The set an escape stands for, if it is one.</summary>
        private CharacterSet? Set()
        {
            var c = pattern[_at];
            var set = char.ToLowerInvariant(c) switch
            {
                'd' => CharacterSet.Digits,
                's' => CharacterSet.Spaces,
                'w' => Words,
                'p' when _unicode => Category(),
                _ => null,
            };
            _at += set is null ? 0 : 1;
            return set is not null && char.IsAsciiLetterUpper(c) ? set.Complement() : set;
        }

        /// <summary><c>\p{L}</c> and <c>\p{Lu}</c>. Leaves the position at the last character.</summary>
        private CharacterSet Category()
        {
            var category = CategoryName().Match(pattern, _at + 1);
            _at += category.Success ? category.Length : 0;
            return category.Success && CharacterSet.OfCategory(category.Groups["name"].Value) is { } set
                ? set
                : throw new ArgumentException("of \\p{…}, only the short names of general categories are supported, such as \\p{L} and \\p{Lu}.");
        }

        /// <summary>The character an escape stands for; one that means nothing stands for the character itself.</summary>
        private int EscapedCharacter(bool inClass)
        {
            var c = pattern[_at++];
            switch (c)
            {
                case 'b' when inClass: return '\b';
                case 't': return '\t';
                case 'n': return '\n';
                case 'v': return '\v';
                case 'f': return '\f';
                case 'r': return '\r';
                case 'x' when Hex(2) is { } two: return two;
                case 'u' when _unicode && CodePoint().Match(pattern, _at) is { Success: true } point
                    && int.TryParse(point.Groups["hex"].Value.TrimStart('0').PadLeft(1, '0'), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var value)
                    && value is >= 0 and <= CharacterSet.Last:
                    _at += point.Length;
                    return value;
                case 'u' when Hex(4) is { } four:
                    var at = _at;
                    if (_unicode && char.IsHighSurrogate((char)four) && Next('\\') && _at + 1 < pattern.Length && pattern[_at + 1] == 'u')
                    {
                        _at += 2;
                        if (Hex(4) is { } low && char.IsLowSurrogate((char)low))
                        {
                            return char.ConvertToUtf32((char)four, (char)low);
                        }

                        _at = at;
                    }

                    return four;
                case 'c' when _at < pattern.Length && char.IsAsciiLetter(pattern[_at]): return pattern[_at++] % 32;
                case '0' when _unicode && !(_at < pattern.Length && char.IsAsciiDigit(pattern[_at])): return 0;
                case var _ when _unicode:
                    return @"^$\.*+?()[]{}|/".Contains(c) || (inClass && c == '-')
                        ? c
                        : throw new ArgumentException($"with the flag u, \\{c} is no escape.");
                case 'c' when inClass && _at < pattern.Length && (char.IsAsciiDigit(pattern[_at]) || pattern[_at] == '_'): return pattern[_at++] % 32;
                case 'c':
                    _at--; // The backslash stands for itself.
                    return '\\';
                case >= '0' and <= '7':
                    var octal = c - '0';
                    for (var i = 0; i < 2 && _at < pattern.Length && pattern[_at] is >= '0' and <= '7' && (octal * 8) + pattern[_at] - '0' <= 255; i++)
                    {
                        octal = (octal * 8) + pattern[_at++] - '0';
                    }

                    return octal;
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

    [GeneratedRegex(@"\G\(\?(?:[:=!]|<[=!])")]
    private static partial Regex Opening();

    [GeneratedRegex(@"\G\{[0-9]+(?:,[0-9]*)?\}")]
    private static partial Regex Quantifier();

    [GeneratedRegex(@"\G\{(?:(?:gc|General_Category)=)?(?<name>[A-Z][a-z]?)\}")]
    private static partial Regex CategoryName();

    [GeneratedRegex(@"\G\{(?<hex>[0-9a-fA-F]+)\}")]
    private static partial Regex CodePoint();
}

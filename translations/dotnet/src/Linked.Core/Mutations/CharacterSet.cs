using System.Globalization;
using System.Text;

namespace Linked;

/// <summary>Characters by their number, as sorted ranges that do not touch.</summary>
internal sealed class CharacterSet
{
    public const int Last = 0x10FFFF;

    private static readonly Lazy<Dictionary<int, int[]>> SameUpperCase = new(() => ByCase(UpperCase, char.MaxValue));
    private static readonly Lazy<Dictionary<int, int[]>> SameFold = new(() => ByCase(Fold, 0x1FFFF));

    private readonly (int First, int Last)[] _ranges;

    private CharacterSet(IEnumerable<(int First, int Last)> ranges)
    {
        var merged = new List<(int First, int Last)>();
        foreach (var range in ranges.Order())
        {
            if (merged.Count > 0 && range.First <= merged[^1].Last + 1)
            {
                merged[^1] = (merged[^1].First, Math.Max(merged[^1].Last, range.Last));
            }
            else
            {
                merged.Add(range);
            }
        }

        _ranges = [.. merged];
    }

    public static CharacterSet Nothing { get; } = new([]);

    public static CharacterSet Everything { get; } = Range(0, Last);

    public static CharacterSet Digits { get; } = Range('0', '9');

    public static CharacterSet Words { get; } = new([('0', '9'), ('A', 'Z'), ('_', '_'), ('a', 'z')]);

    public static CharacterSet LineEnds { get; } = new([('\n', '\n'), ('\r', '\r'), ('\u2028', '\u2029')]);

    public static CharacterSet Spaces { get; } = new([
        ('\t', '\r'), (' ', ' '), ('\u00a0', '\u00a0'), ('\u1680', '\u1680'), ('\u2000', '\u200a'), ('\u2028', '\u2029'),
        ('\u202f', '\u202f'), ('\u205f', '\u205f'), ('\u3000', '\u3000'), ('\ufeff', '\ufeff')]);

    public static CharacterSet Of(int character) => Range(character, character);

    public static CharacterSet Range(int first, int last) => new([(first, last)]);

    /// <summary>The characters of a general category, <c>L</c> or <c>Lu</c>; null when there is none of that name.</summary>
    public static CharacterSet? OfCategory(string name)
    {
        var set = new CharacterSet(Enumerable.Range(0, Last + 1)
            .Where(c => Short(CharUnicodeInfo.GetUnicodeCategory(c)).StartsWith(name, StringComparison.Ordinal))
            .Select(c => (c, c)));
        return set._ranges.Length > 0 ? set : null;
    }

    public CharacterSet With(CharacterSet other) => new(_ranges.Concat(other._ranges));

    public CharacterSet Complement()
    {
        var between = new List<(int, int)>();
        var next = 0;
        foreach (var (first, last) in _ranges)
        {
            if (first > next)
            {
                between.Add((next, first - 1));
            }

            next = last + 1;
        }

        if (next <= Last)
        {
            between.Add((next, Last));
        }

        return new(between);
    }

    /// <summary>Adds what JavaScript takes for the same letter: by upper case, or with the flag <c>u</c> by case folding.</summary>
    public CharacterSet WithOtherCase(bool unicode) => new(_ranges.Concat((unicode ? SameFold : SameUpperCase).Value
        .Where(pair => Contains(pair.Key))
        .SelectMany(pair => pair.Value)
        .Select(c => (c, c))));

    /// <summary>
    /// The set in .NET's syntax, which reads UTF-16 units. With <paramref name="unicode"/> a surrogate pair is one character, and half of
    /// one is never matched alone.
    /// </summary>
    public string ToPattern(bool unicode)
    {
        if (!unicode)
        {
            return Units(_ranges);
        }

        var single = Within(0, 0xD7FF).Concat(Within(0xE000, 0xFFFF)).ToArray();
        var parts = new List<string>();
        Add(single, "", "");
        Add([.. Within(0xD800, 0xDBFF)], "", @"(?![\udc00-\udfff])");
        Add([.. Within(0xDC00, 0xDFFF)], @"(?<![\ud800-\udbff])", "");
        parts.AddRange(Within(0x10000, Last).SelectMany(Pairs));
        return parts.Count == 1 && single.Length > 0 ? parts[0] : $"(?:{(parts.Count == 0 ? "(?!)" : string.Join('|', parts))})";

        void Add((int, int)[] ranges, string before, string after)
        {
            if (ranges.Length > 0)
            {
                parts.Add(before + Units(ranges) + after);
            }
        }
    }

    private static string Units((int First, int Last)[] ranges)
    {
        var members = new StringBuilder();
        foreach (var (first, last) in ranges.Where(r => r.First <= char.MaxValue))
        {
            members.Append(CultureInfo.InvariantCulture, $@"\u{first:x4}-\u{Math.Min(last, char.MaxValue):x4}");
        }

        return members.Length == 0 ? "(?!)" : $"[{members}]";
    }

    /// <summary>A range beyond the first plane: the part of its first high surrogate, the whole ones, and the part of its last.</summary>
    private static IEnumerable<string> Pairs((int First, int Last) range)
    {
        for (var first = range.First; first <= range.Last;)
        {
            var isWhole = (first & 0x3FF) == 0 && range.Last - first >= 0x3FF;
            var last = isWhole ? first + (((range.Last + 1 - first) & ~0x3FF) - 1) : Math.Min(first | 0x3FF, range.Last);
            yield return $@"[\u{High(first):x4}-\u{High(last):x4}][\u{Low(first):x4}-\u{Low(last):x4}]";
            first = last + 1;
        }

        static int High(int c) => 0xD800 + ((c - 0x10000) >> 10);
        static int Low(int c) => 0xDC00 + ((c - 0x10000) & 0x3FF);
    }

    private IEnumerable<(int First, int Last)> Within(int first, int last) => _ranges
        .Where(r => r.First <= last && r.Last >= first)
        .Select(r => (Math.Max(r.First, first), Math.Min(r.Last, last)));

    private bool Contains(int character) => Array.Exists(_ranges, r => r.First <= character && character <= r.Last);

    /// <summary>For each letter with other cases, those cases. No plane after the second has letters with case.</summary>
    private static Dictionary<int, int[]> ByCase(Func<int, int> canonical, int last) => Enumerable.Range(0, last + 1)
        .GroupBy(canonical)
        .Select(g => g.ToArray())
        .Where(same => same.Length > 1)
        .SelectMany(same => same.Select(c => KeyValuePair.Create(c, same)))
        .ToDictionary();

    // A letter outside ASCII never equals one inside it.
    private static int UpperCase(int unit)
    {
        var upper = char.ToUpperInvariant((char)unit);
        return HasLongUpperCase(unit) || (unit >= 128 && upper < 128) ? unit : upper;
    }

    private static int Fold(int character) => character is >= 0xD800 and <= 0xDFFF ? character
        : character == 'ſ' ? 's'
        : Rune.ToLowerInvariant(Rune.ToUpperInvariant(new Rune(character))).Value;

    // Greek letters with an iota below are two letters in upper case, which JavaScript then does not compare.
    private static bool HasLongUpperCase(int unit) => unit is >= 0x1F80 and <= 0x1FAF or 0x1FB3 or 0x1FBC or 0x1FC3 or 0x1FCC or 0x1FF3 or 0x1FFC;

    private static string Short(UnicodeCategory category) => category switch
    {
        UnicodeCategory.UppercaseLetter => "Lu",
        UnicodeCategory.LowercaseLetter => "Ll",
        UnicodeCategory.TitlecaseLetter => "Lt",
        UnicodeCategory.ModifierLetter => "Lm",
        UnicodeCategory.OtherLetter => "Lo",
        UnicodeCategory.NonSpacingMark => "Mn",
        UnicodeCategory.SpacingCombiningMark => "Mc",
        UnicodeCategory.EnclosingMark => "Me",
        UnicodeCategory.DecimalDigitNumber => "Nd",
        UnicodeCategory.LetterNumber => "Nl",
        UnicodeCategory.OtherNumber => "No",
        UnicodeCategory.SpaceSeparator => "Zs",
        UnicodeCategory.LineSeparator => "Zl",
        UnicodeCategory.ParagraphSeparator => "Zp",
        UnicodeCategory.Control => "Cc",
        UnicodeCategory.Format => "Cf",
        UnicodeCategory.Surrogate => "Cs",
        UnicodeCategory.PrivateUse => "Co",
        UnicodeCategory.ConnectorPunctuation => "Pc",
        UnicodeCategory.DashPunctuation => "Pd",
        UnicodeCategory.OpenPunctuation => "Ps",
        UnicodeCategory.ClosePunctuation => "Pe",
        UnicodeCategory.InitialQuotePunctuation => "Pi",
        UnicodeCategory.FinalQuotePunctuation => "Pf",
        UnicodeCategory.OtherPunctuation => "Po",
        UnicodeCategory.MathSymbol => "Sm",
        UnicodeCategory.CurrencySymbol => "Sc",
        UnicodeCategory.ModifierSymbol => "Sk",
        UnicodeCategory.OtherSymbol => "So",
        _ => "Cn",
    };
}

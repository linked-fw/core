using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// Runs a JavaScript regular expression, the kind <see cref="PropertyAttribute.Pattern"/> holds and every other reader of the shape
/// uses. .NET differs in <c>$</c>, <c>.</c>, <c>\d</c>, <c>\w</c> and brackets inside a character class.
/// </summary>
internal static class JavaScriptPattern
{
    private const string LineEnds = @"\n\r\u2028\u2029";

    public static bool IsMatch(string text, string pattern, string? flags)
    {
        flags ??= "";
        var options = RegexOptions.CultureInvariant | (flags.Contains('i') ? RegexOptions.IgnoreCase : RegexOptions.None);
        return Regex.IsMatch(text, Translate(pattern, flags.Contains('m'), flags.Contains('s')), options, TimeSpan.FromSeconds(5));
    }

    public static string Translate(string pattern, bool multiline, bool dotAll)
    {
        var result = new StringBuilder();
        var inClass = false;
        for (var i = 0; i < pattern.Length; i++)
        {
            var c = pattern[i];
            if (c == '\\' && i + 1 < pattern.Length)
            {
                i += Escape(pattern, i, inClass, result);
            }
            else if (inClass)
            {
                inClass = c != ']';
                result.Append(c == '[' ? @"\[" : c.ToString());
            }
            else if (pattern.AsSpan(i).StartsWith("[^]"))
            {
                result.Append(@"[\s\S]");
                i += 2;
            }
            else if (pattern.AsSpan(i).StartsWith("[]"))
            {
                result.Append("(?!)");
                i++;
            }
            else
            {
                inClass = c == '[';
                result.Append(c switch
                {
                    '.' => dotAll ? @"[\s\S]" : $"[^{LineEnds}]",
                    '$' => multiline ? $@"(?=[{LineEnds}]|\z)" : @"\z",
                    '^' => multiline ? $@"(?<=\A|[{LineEnds}])" : @"\A",
                    _ => c.ToString(),
                });
                if (inClass && i + 1 < pattern.Length && pattern[i + 1] == '^')
                {
                    result.Append('^');
                    i++;
                }
            }
        }

        return result.ToString();
    }

    /// <summary>Translates one escape and says how many characters it has after the backslash.</summary>
    private static int Escape(string pattern, int at, bool inClass, StringBuilder result)
    {
        var c = pattern[at + 1];
        if (c == 'u' && at + 2 < pattern.Length && pattern[at + 2] == '{'
            && pattern.IndexOf('}', at) is > 0 and var end
            && int.TryParse(pattern.AsSpan(at + 3, end - at - 3), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var code))
        {
            foreach (var unit in char.ConvertFromUtf32(code))
            {
                result.Append(@"\u").Append(((int)unit).ToString("x4", CultureInfo.InvariantCulture));
            }

            return end - at;
        }

        var set = c switch
        {
            'd' => "0-9",
            'D' => @"\u0000-/:-\uffff",
            'w' => "0-9A-Z_a-z",
            'W' => @"\u0000-/:-@\[-\^`{-\uffff",
            _ => null,
        };
        result.Append(set is null ? pattern.Substring(at, 2) : inClass ? set : $"[{set}]");
        return 1;
    }
}

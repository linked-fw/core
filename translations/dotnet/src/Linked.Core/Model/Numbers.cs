using System.Globalization;
using System.Text;

namespace Linked;

/// <summary>Numbers as the wire knows them: IEEE doubles, printed the way ECMAScript prints them (SPEC section 1).</summary>
internal static class Numbers
{
    private const long MaxExact = 1L << 53;

    /// <summary>Reads any C# number as a double. False for a value that is no number.</summary>
    /// <exception cref="QueryException">An integer too large to be a double without losing digits.</exception>
    public static bool TryRead(object value, out double number)
    {
        number = value switch
        {
            double d => d,
            // Through its digits: 0.1f is meant as 0.1, not as 0.10000000149011612.
            float f => double.Parse(f.ToString("R", CultureInfo.InvariantCulture), CultureInfo.InvariantCulture),
            decimal m => double.Parse(m.ToString(CultureInfo.InvariantCulture), CultureInfo.InvariantCulture),
            ulong u => u <= MaxExact || (ulong)(double)u == u ? u : throw TooLarge(value),
            long l => Math.Abs((decimal)l) <= MaxExact || (decimal)(double)l == l ? l : throw TooLarge(value),
            int or uint or short or ushort or byte or sbyte => Convert.ToDouble(value, CultureInfo.InvariantCulture),
            _ => double.NaN,
        };
        return value is double or float || !double.IsNaN(number);
    }

    /// <summary>Appends the shortest digits that read back as the same double.</summary>
    public static void Append(StringBuilder json, double value)
    {
        if (value == 0)
        {
            json.Append('0'); // also for minus zero
            return;
        }

        if (value < 0)
        {
            json.Append('-');
            value = -value;
        }

        // "R" gives those digits; only their notation differs: 1E+21, 1.5E-07, 0.0001.
        var text = value.ToString("R", CultureInfo.InvariantCulture);
        var (digits, exponent) = Parse(text);
        if (exponent is < -6 or >= 21)
        {
            json.Append(digits[0]);
            if (digits.Length > 1)
            {
                json.Append('.').Append(digits, 1, digits.Length - 1);
            }

            json.Append('e').Append(exponent < 0 ? '-' : '+').Append(Math.Abs(exponent));
        }
        else if (exponent < 0)
        {
            json.Append("0.").Append('0', -exponent - 1).Append(digits);
        }
        else if (digits.Length <= exponent + 1)
        {
            json.Append(digits).Append('0', exponent + 1 - digits.Length);
        }
        else
        {
            json.Append(digits, 0, exponent + 1).Append('.').Append(digits, exponent + 1, digits.Length - exponent - 1);
        }
    }

    /// <summary>The digits without leading or trailing zeros, and the decimal exponent of the first one.</summary>
    private static (string Digits, int Exponent) Parse(string text)
    {
        var e = text.IndexOf('E', StringComparison.Ordinal);
        var exponent = e < 0 ? 0 : int.Parse(text.AsSpan(e + 1), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture);
        var mantissa = e < 0 ? text : text[..e];
        var point = mantissa.IndexOf('.', StringComparison.Ordinal);
        exponent += (point < 0 ? mantissa.Length : point) - 1;
        var digits = mantissa.Replace(".", "", StringComparison.Ordinal);
        var leading = digits.Length - digits.TrimStart('0').Length;
        return (digits.Trim('0'), exponent - leading);
    }

    private static QueryException TooLarge(object value) =>
        new($"{value} cannot be sent: numbers travel as doubles, which cannot hold it exactly.");
}

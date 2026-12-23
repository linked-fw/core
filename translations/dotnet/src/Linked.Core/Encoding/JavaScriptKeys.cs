using System.Globalization;

namespace Linked;

/// <summary>
/// The order in which a JavaScript object gives its keys, and so the order of the wire: whole numbers from 0 to 4294967294
/// come first, by value, then every other key as written (SPEC section 19).
/// </summary>
internal static class JavaScriptKeys
{
    public static IEnumerable<T> InOrder<T>(IReadOnlyCollection<T> items, Func<T, string> key) =>
        items.Any(item => IndexOf(key(item)) is not null)
            ? items.OrderBy(item => IndexOf(key(item)) ?? uint.MaxValue)
            : items;

    private static uint? IndexOf(string key) =>
        key.Length is > 0 and <= 10 && key.All(char.IsAsciiDigit) && (key[0] != '0' || key.Length == 1)
            && uint.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out var index) && index != uint.MaxValue
            ? index
            : null;
}

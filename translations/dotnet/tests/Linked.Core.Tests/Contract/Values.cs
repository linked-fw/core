using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Text.Json;

namespace Linked.Tests.Contract;

/// <summary>
/// Compares a typed answer with the value a contract case states. The case has it by the labels of the wire, and the typed answer has
/// the form the lambda gave it, so what is compared is every single value: none is lost, none is made up.
/// </summary>
internal static class Values
{
    /// <param name="expected">The value of the case.</param>
    /// <param name="actual">The typed answer.</param>
    /// <param name="unasked">The labels the C# type has no place for.</param>
    public static void Same(JsonElement expected, object? actual, params string[] unasked)
    {
        var (needed, allowed, found) = (new List<string>(), new HashSet<string>(), new List<string>());
        Read(expected, needed, allowed, unasked);
        Read(actual, found);
        var missing = new List<string>(needed);
        found.ForEach(value => missing.Remove(value));
        Assert.True(missing.Count == 0, $"The answer lacks {string.Join(", ", missing)}; it has {string.Join(", ", found)}");
        Assert.All(found, value => Assert.Contains(value, allowed));
        if (expected.ValueKind == JsonValueKind.Array)
        {
            Assert.Equal(expected.GetArrayLength(), Assert.IsAssignableFrom<IEnumerable>(actual).Cast<object?>().Count());
        }
    }

    private static void Read(JsonElement expected, List<string> needed, HashSet<string> allowed, string[] unasked)
    {
        switch (expected.ValueKind)
        {
            case JsonValueKind.Null:
                return;
            case JsonValueKind.Array:
                foreach (var item in expected.EnumerateArray())
                {
                    Read(item, needed, allowed, unasked);
                }

                return;
            case JsonValueKind.Object when expected.TryGetProperty("@type", out var type):
                Need(type.GetString() switch
                {
                    "xsd:dateTime" or "xsd:date" => Text(DateTimeOffset.Parse(Lexical(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal)),
                    _ => Text(double.Parse(Lexical(), CultureInfo.InvariantCulture)),
                });
                return;
            case JsonValueKind.Object:
                // A row has the id of its node, which a selection need not ask for; a node that is selected is its id.
                var isNode = expected.EnumerateObject().Count() == 1;
                foreach (var property in expected.EnumerateObject())
                {
                    if (property.Name == "id" && !isNode)
                    {
                        allowed.Add(property.Value.GetString()!);
                    }
                    else if (!unasked.Contains(property.Name))
                    {
                        Read(property.Value, needed, allowed, unasked);
                    }
                }

                return;
            case JsonValueKind.String when expected.GetString()!.Length == 0:
                return;
            default:
                Need(expected.ValueKind switch
                {
                    JsonValueKind.Number => Text(expected.GetDouble()),
                    JsonValueKind.String => expected.GetString()!,
                    _ => Text(expected.GetBoolean()),
                });
                return;
        }

        string Lexical() => expected.GetProperty("@value").GetString()!;

        void Need(string value)
        {
            needed.Add(value);
            allowed.Add(value);
        }
    }

    private static void Read(object? value, List<string> found)
    {
        switch (value)
        {
            case null or "":
                return;
            case string or bool or DateTime or DateTimeOffset or DateOnly or IConvertible:
                found.Add(Text(value));
                return;
            case Row row:
                Read(row.Id, found);
                row.Names.ToList().ForEach(name => Read(row[name], found));
                return;
            case IDictionary dictionary:
                Read(dictionary.Values, found);
                return;
            case IEnumerable items:
                foreach (var item in items)
                {
                    Read(item, found);
                }

                return;
            case GraphResult result:
                found.AddRange([result.Graph, Text(result.Changed)]);
                return;
            default:
                foreach (var property in value.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance)
                    .Where(p => p.GetIndexParameters().Length == 0 && !(value is Shape { IsReference: true, HasValues: false } && p.Name != nameof(Shape.Id))))
                {
                    Read(property.GetValue(value), found);
                }

                return;
        }
    }

    private static string Text(object value) => value switch
    {
        string text => text,
        bool truth => truth ? "true" : "false",
        DateTime date => Text(new DateTimeOffset(date)),
        DateTimeOffset moment => moment.UtcDateTime.ToString("O", CultureInfo.InvariantCulture),
        DateOnly day => Text(new DateTimeOffset(day, TimeOnly.MinValue, TimeSpan.Zero)),
        Enum member => member.ToString(),
        _ => Convert.ToDouble(value, CultureInfo.InvariantCulture).ToString("R", CultureInfo.InvariantCulture),
    };
}

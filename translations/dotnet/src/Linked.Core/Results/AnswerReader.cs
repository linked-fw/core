using System.Collections;
using System.Collections.Concurrent;
using System.Globalization;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// Turns the JSON values of an answer into C# values. An answer comes from another machine: whatever does not fit is an
/// <see cref="AnswerException"/> that names the field, never another value and never another kind of exception.
/// </summary>
internal static partial class AnswerReader
{
    /// <summary>Queries nest a few levels; what is deeper is no answer to one.</summary>
    private const int MaxDepth = 256;

    private static readonly ConcurrentDictionary<Type, IReadOnlyDictionary<string, object>> EnumMembers = new();

    /// <summary>Parses an answer. An empty text is no answer, and gives an element of the kind Undefined.</summary>
    public static JsonElement Parse(ReadOnlyMemory<byte> json)
    {
        if (json.Span.Trim(" \t\r\n"u8).IsEmpty)
        {
            return default;
        }

        using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = MaxDepth });
        return document.RootElement.Clone();
    }

    /// <summary>Whether a text that cannot be parsed is JSON that is nested too deep.</summary>
    public static bool IsTooDeep(ReadOnlySpan<byte> json)
    {
        var reader = new Utf8JsonReader(json, new JsonReaderOptions { MaxDepth = MaxDepth + 1 });
        try
        {
            while (reader.Read())
            {
                if (reader.CurrentDepth == MaxDepth)
                {
                    return true;
                }
            }
        }
        catch (JsonException)
        {
            // Another mistake comes first.
        }

        return false;
    }

    /// <summary>
    /// The rows of an answer, which must be a list: no answer is not the same as no rows. Only when a context has no value is it null,
    /// core's "not ready", and there are none.
    /// </summary>
    public static IEnumerable<(JsonElement Value, Place Place)> Rows(JsonElement answer, LinkedQuery query) => answer.ValueKind == JsonValueKind.Array
        ? Items(answer, Place.Answer)
        : answer.ValueKind == JsonValueKind.Null && ContextValues.FirstMissing(query.ToJson()) is not null ? []
        : throw Place.Answer.Wrong($"is {Kind(answer)}, not a list.");

    /// <summary>Checks that the answer is about the node that was asked for. A prefix may come back in full.</summary>
    public static void RequireNode(JsonElement row, Term? asked)
    {
        if (asked is ReferenceTerm { Id: var id } && Prefix.IsFullIri(id) && Id(row, Place.Answer) is var given && given != id)
        {
            throw Place.Answer.Field("id").Wrong($"is <{given}>, and the query is about <{id}>.");
        }
    }

    /// <summary>Checks the answer to a write of many nodes, which says nothing of them: an object, or nothing.</summary>
    public static void RequireDone(JsonElement answer)
    {
        if (answer.ValueKind is not (JsonValueKind.Object or JsonValueKind.Null or JsonValueKind.Undefined))
        {
            throw Place.Answer.Wrong($"is {Kind(answer)}, and a write of many is answered with an object or with nothing.");
        }
    }

    /// <summary>The members of a set in an answer. Null is an empty one.</summary>
    public static IEnumerable<(JsonElement Value, Place Place)> Items(JsonElement answer, Place place) => answer.ValueKind switch
    {
        JsonValueKind.Array => answer.EnumerateArray().Select((item, i) => (item, place.Item(i))),
        JsonValueKind.Null or JsonValueKind.Undefined => [],
        _ => throw place.Wrong($"is {Kind(answer)}, not a list."),
    };

    public static string Id(JsonElement row, Place place) =>
        row.ValueKind != JsonValueKind.Object ? throw place.Wrong($"is {Kind(row)}, not a node.")
        : row.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String ? Text(id, place.Field("id"))
        : throw place.Field("id").Wrong("is missing, and every node has one.");

    /// <summary>The id of a node as a value: what <c>p.BestFriend.Id</c> is, where the answer has the node.</summary>
    public static JsonElement IdOf(JsonElement value, Place place)
    {
        if (value.ValueKind != JsonValueKind.Object)
        {
            return value;
        }

        Id(value, place);
        return value.GetProperty("id");
    }

    /// <summary>A field of a row. One that is not there has no value.</summary>
    public static JsonElement Field(JsonElement row, string name, Place place) =>
        row.ValueKind != JsonValueKind.Object ? throw place.Wrong($"is {Kind(row)}, not a row.")
        : row.TryGetProperty(name, out var value) ? value : default;

    /// <summary>Reads one value, or a list of them, as a C# type.</summary>
    /// <param name="value">The value.</param>
    /// <param name="type">The type.</param>
    /// <param name="place">Where it is.</param>
    /// <param name="node">Makes a node that has more than an id; without it the rest is not looked at.</param>
    public static object? Read(JsonElement value, Type type, Place place, Func<JsonElement, Type, Place, Shape>? node = null)
    {
        if (ValueType.SetElement(type) is { } element && type != typeof(Row))
        {
            var items = value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ? []
                : value.ValueKind == JsonValueKind.Array ? value.EnumerateArray().Select((item, i) => Single(item, element, place.Item(i), node))
                : throw place.Wrong($"is {Kind(value)}, not a list.");
            return Collect(items, type, element, place);
        }

        return Single(value, type, place, node);
    }

    /// <summary>Refuses a null for a property that promises a value. The compiler believes the promise, so nothing later would say it.</summary>
    public static void RequireValue(JsonElement value, PropertyMetadata property, Place place)
    {
        if (property is { MustHaveValue: true, Member: { } member } && value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
        {
            throw place.Wrong($"has no value, and {member.DeclaringType!.Name}.{member.Name} is required. Declare it as {NameOf(member.PropertyType)}? when it can be missing. A node of another dataset has only its id here: select that, and read the node there.");
        }
    }

    /// <summary>Makes a list of the type the row wants.</summary>
    public static object Collect(IEnumerable<object?> items, Type type, Type element, Place place)
    {
        var list = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(element))!;
        foreach (var item in items)
        {
            list.Add(item);
        }

        if (type.IsInstanceOfType(list))
        {
            return list;
        }

        if (type.IsArray)
        {
            var array = Array.CreateInstance(element, list.Count);
            list.CopyTo(array, 0);
            return array;
        }

        var constructor = type.GetConstructor([typeof(IEnumerable<>).MakeGenericType(element)]) ?? type.GetConstructor([list.GetType()]);
        return constructor?.Invoke([list]) ?? throw new QueryException($"{place} cannot be read as {type.Name}: use IReadOnlyList<{element.Name}>.");
    }

    /// <summary>Makes a node of a shape class that has only its id.</summary>
    public static Shape Reference(string id, Type type)
    {
        var node = type == typeof(Shape) ? new UntypedNode() : (Shape)RuntimeHelpers.GetUninitializedObject(type);
        node.Id = id;
        node.IsReference = true;
        return node;
    }

    public static string Text(JsonElement value, Place place)
    {
        try
        {
            return value.GetString()!;
        }
        catch (InvalidOperationException)
        {
            // Half a surrogate pair, written as an escape.
            throw place.Wrong("is no valid text.");
        }
    }

    public static string Kind(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Object => "an object",
        JsonValueKind.Array => "a list",
        JsonValueKind.String => "a text",
        JsonValueKind.Number => "a number",
        JsonValueKind.True or JsonValueKind.False => "a boolean",
        JsonValueKind.Undefined => "empty",
        _ => "null",
    };

    /// <summary>A type as it is written in C#.</summary>
    public static string NameOf(Type type) => type.IsEnum ? type.Name : Type.GetTypeCode(type) switch
    {
        TypeCode.Boolean => "bool",
        TypeCode.Int32 => "int",
        TypeCode.Int64 => "long",
        TypeCode.Int16 => "short",
        TypeCode.Single => "float",
        TypeCode.Double or TypeCode.Decimal or TypeCode.String or TypeCode.Char or TypeCode.Byte => type.Name.ToLowerInvariant(),
        _ => type.Name,
    };

    private static object? Single(JsonElement value, Type type, Place place, Func<JsonElement, Type, Place, Shape>? node = null)
    {
        var target = Nullable.GetUnderlyingType(type) ?? type;
        if (value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
        {
            return !type.IsValueType || target != type
                ? null
                : throw place.Wrong($"has no value, and {NameOf(type)} has no room for that. Select ({NameOf(type)}?)x, or give it a value: (int?)x ?? 0.");
        }

        if (target == typeof(Row))
        {
            Id(value, place);
            return new Row(value, null, place);
        }

        if (typeof(Shape).IsAssignableFrom(target))
        {
            var id = Id(value, place);
            return node is not null && value.EnumerateObject().Skip(1).Any() ? node(value, target, place) : Reference(id, target);
        }

        if (Typed(value) is { } typed && !typeof(Shape).IsAssignableFrom(target))
        {
            return Literal(Text(typed.Value, place), Text(typed.Datatype, place), target, place);
        }

        if (value.ValueKind == JsonValueKind.String && typeof(TypedLiteral).IsAssignableFrom(target))
        {
            return Literal(Text(value, place), TypedLiteral.DatatypeOf(target) ?? throw place.Wrong("is a text without a datatype."), target, place);
        }

        if (Moment(value) is { } moment)
        {
            value = moment;
        }

        if (target == typeof(object))
        {
            return Natural(value, place);
        }

        return Number(value, target) ?? value.ValueKind switch
        {
            JsonValueKind.True or JsonValueKind.False when target == typeof(bool) => value.GetBoolean(),
            JsonValueKind.String => FromText(Text(value, place), target),
            _ => null,
        } ?? throw place.Wrong(value.ValueKind == JsonValueKind.Number && Type.GetTypeCode(target) is >= TypeCode.SByte and <= TypeCode.Decimal && !target.IsEnum
            ? $"is {(value.GetRawText() is { Length: > 40 } digits ? digits[..40] + "…" : value.GetRawText())}, which does not fit {target.Name}. Give the property a type that holds it, such as long, double or decimal."
            : $"is {Kind(value)}, which is no {target.Name}.");
    }

    /// <summary>The text of a date: a data server writes one as <c>{"__dt": "2024-02-29T00:00:00.000Z"}</c>.</summary>
    private static JsonElement? Moment(JsonElement value) =>
        value.ValueKind == JsonValueKind.Object && value.TryGetProperty("__dt", out var text) && text.ValueKind == JsonValueKind.String ? text : null;

    /// <summary>
    /// A literal of a datatype JSON has no value for: <c>{"@value", "@type"}</c>. A data server writes <c>{"lexical", "datatype"}</c>.
    /// </summary>
    private static (JsonElement Value, JsonElement Datatype)? Typed(JsonElement value)
    {
        return Pair("@value", "@type") ?? Pair("lexical", "datatype");

        (JsonElement, JsonElement)? Pair(string text, string datatype) => value.ValueKind == JsonValueKind.Object
            && value.TryGetProperty(text, out var given) && given.ValueKind == JsonValueKind.String
            && value.TryGetProperty(datatype, out var type) && type.ValueKind == JsonValueKind.String
            && value.EnumerateObject().Count() == 2 ? (given, type) : null;
    }

    private static TypedLiteral Literal(string text, string datatype, Type target, Place place) =>
        target.IsAssignableFrom(typeof(TypedLiteral)) && QueryExtensions.TypeFor(datatype) is { } type && TypedLiteral.Make(type, text, datatype) is { } value ? value
        : target == typeof(object) ? TypedLiteral.Make(typeof(TypedLiteral), text, datatype) ?? throw place.Wrong("is a literal without a datatype.")
        : typeof(TypedLiteral).IsAssignableFrom(target) && datatype.Length > 0
            ? TypedLiteral.Make(target, text, datatype) ?? MalformedLiterals.Report(TypedLiteral.Malformed(target, text, datatype), place)
        : throw place.Wrong($"is a <{datatype}> literal, which is no {NameOf(target)}. Declare the property as TypedLiteral to read any.");

    /// <summary>A value whose type nobody has said.</summary>
    public static object? Natural(JsonElement value, Place place) => value.ValueKind switch
    {
        JsonValueKind.Object when Typed(value) is not null => Single(value, typeof(TypedLiteral), place),
        JsonValueKind.Object when Moment(value) is { } moment => Single(moment, typeof(DateTimeOffset), place),
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        JsonValueKind.String => Text(value, place),
        JsonValueKind.True or JsonValueKind.False => value.GetBoolean(),
        JsonValueKind.Number => value.TryGetInt64(out var whole) ? whole : Number(value, typeof(double)) ?? throw place.Wrong("is a number too large to read."),
        JsonValueKind.Array => value.EnumerateArray().Select((item, i) => Natural(item, place.Item(i))).ToList(),
        _ => value.EnumerateObject().Skip(1).Any() ? new Row(value, null, place) : Reference(Id(value, place), typeof(Shape)),
    };

    private static object? Number(JsonElement value, Type target)
    {
        if (value.ValueKind != JsonValueKind.Number)
        {
            return null;
        }

        switch (Type.GetTypeCode(target))
        {
            case TypeCode.Double:
                return value.TryGetDouble(out var number) && double.IsFinite(number) ? number : null;
            case TypeCode.Single:
                return value.TryGetSingle(out var small) && float.IsFinite(small) && (small != 0 || IsZero(value)) ? small : null;
            case TypeCode.Decimal:
                return value.TryGetDecimal(out var exact) && (exact != 0 || IsZero(value)) ? exact : null;
            case >= TypeCode.SByte and <= TypeCode.UInt64 when !target.IsEnum && value.TryGetDecimal(out var whole) && decimal.IsInteger(whole):
                try
                {
                    return Convert.ChangeType(whole, target, CultureInfo.InvariantCulture);
                }
                catch (OverflowException)
                {
                    return null;
                }

            default:
                return null;
        }

        // A number too small for the type becomes 0 without a word.
        static bool IsZero(JsonElement value) => value.TryGetDouble(out var number) && number == 0;
    }

    private static object? FromText(string text, Type target)
    {
        return target == typeof(string) ? text
            : target.IsEnum ? EnumMembers.GetOrAdd(target, MembersOf).GetValueOrDefault(text)
            : target == typeof(char) ? text.Length == 1 ? text[0] : null
            : target == typeof(DateTimeOffset) ? MomentOf(text)
            : target == typeof(DateTime) ? MomentOf(text)?.UtcDateTime
            // Core gives an xsd:date as the moment the day starts, in UTC.
            : target == typeof(DateOnly) ? MomentOf(text) is { } start ? DateOnly.FromDateTime(start.UtcDateTime) : null
            : target == typeof(TimeOnly) ? IsoTime().IsMatch(text) && TimeOnly.TryParse(text, CultureInfo.InvariantCulture, out var time) ? time : null
            : null;
    }

    /// <summary>A date as XSD and JavaScript write it. The parser of .NET alone would also take "12:30" and "5/6", as a day of this year.</summary>
    private static DateTimeOffset? MomentOf(string text) =>
        IsoMoment().IsMatch(text)
            && DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var moment)
            ? moment : null;

    [GeneratedRegex(@"^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]{1,30})?)?(Z|[+-][0-9]{2}:[0-9]{2})?)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex IsoMoment();

    [GeneratedRegex(@"^[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]{1,30})?)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex IsoTime();

    private static Dictionary<string, object> MembersOf(Type type) =>
        Enum.GetNames(type).DistinctBy(name => ShapeReader.EnumText(type, name))
            .ToDictionary(name => ShapeReader.EnumText(type, name), name => Enum.Parse(type, name), StringComparer.Ordinal);
}

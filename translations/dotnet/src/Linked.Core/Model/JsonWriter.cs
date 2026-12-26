using System.Globalization;
using System.Text;

namespace Linked;

/// <summary>
/// Writes JSON text as SPEC section 1 has it: no spaces, keys in call order, and only the escapes JSON needs. (System.Text.Json
/// escapes more, and prints numbers in another way.)
/// </summary>
internal sealed class JsonWriter
{
    private readonly StringBuilder _json = new();
    private bool _needsComma;

    public override string ToString() => _json.ToString();

    public JsonWriter Object(Action<JsonWriter> content) => Nested('{', content, '}');

    public JsonWriter Array(Action<JsonWriter> content) => Nested('[', content, ']');

    public JsonWriter Array<T>(IEnumerable<T> items, Action<JsonWriter, T> write) => Array(w =>
    {
        foreach (var item in items)
        {
            write(w, item);
        }
    });

    public JsonWriter Key(string name)
    {
        Separate();
        AppendString(name);
        _json.Append(':');
        _needsComma = false;
        return this;
    }

    public JsonWriter String(string value)
    {
        Separate();
        AppendString(value);
        _needsComma = true;
        return this;
    }

    public JsonWriter Number(double value)
    {
        if (!double.IsFinite(value))
        {
            throw new QueryException($"JSON has no number for {value.ToString(CultureInfo.InvariantCulture)}.");
        }

        Separate();
        Numbers.Append(_json, value);
        _needsComma = true;
        return this;
    }

    public JsonWriter Boolean(bool value) => Raw(value ? "true" : "false");

    public JsonWriter Null() => Raw("null");

    /// <summary>A date and time in UTC with three fraction digits.</summary>
    public JsonWriter Date(DateTime utc) => String(utc.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture));

    /// <summary>Text that is JSON already.</summary>
    public JsonWriter Raw(string json)
    {
        Separate();
        _json.Append(json);
        _needsComma = true;
        return this;
    }

    private JsonWriter Nested(char open, Action<JsonWriter> content, char close)
    {
        Separate();
        _json.Append(open);
        _needsComma = false;
        content(this);
        _json.Append(close);
        _needsComma = true;
        return this;
    }

    private void Separate()
    {
        if (_needsComma)
        {
            _json.Append(',');
        }
    }

    private void AppendString(string value)
    {
        _json.Append('"');
        for (var i = 0; i < value.Length; i++)
        {
            var c = value[i];
            switch (c)
            {
                case '"': _json.Append("\\\""); break;
                case '\\': _json.Append("\\\\"); break;
                case '\b': _json.Append("\\b"); break;
                case '\t': _json.Append("\\t"); break;
                case '\n': _json.Append("\\n"); break;
                case '\f': _json.Append("\\f"); break;
                case '\r': _json.Append("\\r"); break;
                case < ' ': AppendEscape(c); break;
                default:
                    if (char.IsHighSurrogate(c) && i + 1 < value.Length && char.IsLowSurrogate(value[i + 1]))
                    {
                        _json.Append(c).Append(value[++i]);
                    }
                    else if (char.IsSurrogate(c))
                    {
                        AppendEscape(c);
                    }
                    else
                    {
                        _json.Append(c);
                    }

                    break;
            }
        }

        _json.Append('"');
    }

    private void AppendEscape(char c) => _json.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
}

using System.Text;
using System.Text.Json;

namespace Linked;

/// <summary>A query that names a context without a value, on its way to a data server. Nothing is sent.</summary>
public class UnresolvedContextException : QueryException
{
    internal UnresolvedContextException(string name)
        : base($"The context {(name.Length == 0 ? "" : $"\"{name}\" ")}has no value, and the query needs it: set it with QueryContext.Set, and send the query within that scope.") =>
        Name = name;

    /// <summary>The name of the context; empty when the query does not hold it, as core loses it in some places.</summary>
    public string Name { get; }
}

/// <summary>Puts the values of the contexts of this program into a query. A data server has contexts of its own, and refuses these.</summary>
internal static class ContextValues
{
    /// <summary>The query with a node for each context.</summary>
    /// <param name="query">DSL-JSON. All but the contexts stays as it is, byte for byte.</param>
    /// <param name="missing">The first context without a value, with whether the query is about that one; null when all have one.</param>
    /// <exception cref="DatasetException">The query reads a property of a context.</exception>
    public static string Fill(string query, out (string Name, bool IsSubject)? missing)
    {
        missing = null;
        if (!query.Contains("\"@ctx\"", StringComparison.Ordinal) && !query.Contains("null", StringComparison.Ordinal))
        {
            return query;
        }

        var bytes = Encoding.UTF8.GetBytes(query);
        var reader = new Utf8JsonReader(bytes, new JsonReaderOptions { MaxDepth = 4096 });
        using var filled = new MemoryStream(bytes.Length + 128);
        var (copied, key, isInId, list) = (0, "", false, -1);
        while (reader.Read())
        {
            if (reader is { TokenType: JsonTokenType.PropertyName, CurrentDepth: 1 })
            {
                key = reader.GetString()!;
                isInId = key is "subject" or "subjects" or "targetId" or "ids";
            }

            // Core writes a context without a value as null among these. Sent on, it would look done.
            if (reader.TokenType == JsonTokenType.PropertyName && (reader.ValueTextEquals("@remove") || (reader.CurrentDepth == 1 && key == "subjects")))
            {
                list = reader.CurrentDepth;
            }
            else if (reader.TokenType == JsonTokenType.EndArray && reader.CurrentDepth == list)
            {
                list = -1;
            }
            else if (reader.TokenType == JsonTokenType.Null && reader.CurrentDepth == list + 1)
            {
                missing = ("", false);
                return query;
            }

            var start = (int)reader.TokenStartIndex;
            if (reader.TokenType != JsonTokenType.StartObject || !IsContext(ref reader, out var name))
            {
                continue;
            }

            if (QueryContext.Find(name) is not { } id)
            {
                missing = (name, key == "subject");
                return query;
            }

            filled.Write(bytes.AsSpan(copied..start));
            var json = new JsonWriter();
            filled.Write(Encoding.UTF8.GetBytes((isInId ? json.String(id) : json.Object(w => w.Key("@id").String(id))).ToString()));
            copied = (int)reader.BytesConsumed;
        }

        filled.Write(bytes.AsSpan(copied..));
        return Encoding.UTF8.GetString(filled.GetBuffer().AsSpan(0, (int)filled.Length));
    }

    /// <summary>The first context of a query that has no value now.</summary>
    public static string? FirstMissing(string query)
    {
        Fill(query, out var missing);
        return missing?.Name;
    }

    /// <summary>Reads to the end of an object that is a context, and not at all when it is something else.</summary>
    private static bool IsContext(ref Utf8JsonReader reader, out string name)
    {
        name = "";
        var ahead = reader;
        if (!ahead.Read() || ahead.TokenType != JsonTokenType.PropertyName || !ahead.ValueTextEquals("@ctx") || !ahead.Read() || ahead.TokenType != JsonTokenType.String)
        {
            return false;
        }

        name = ahead.GetString()!;
        ahead.Read();
        if (ahead.TokenType != JsonTokenType.EndObject)
        {
            throw new DatasetException(
                $"The query reads a property of the context \"{name}\", which a data server cannot do: its contexts are its own. Read the value first and use it in the query.")
            { IsSent = false };
        }

        reader = ahead;
        return true;
    }
}

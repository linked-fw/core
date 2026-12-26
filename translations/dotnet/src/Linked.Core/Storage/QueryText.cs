using System.Text.Json;

namespace Linked;

/// <summary>Looks into the JSON of a query.</summary>
internal static class QueryText
{
    /// <summary>The text a key of the query has, or null.</summary>
    public static string? Read(string query, string key)
    {
        using var json = JsonDocument.Parse(query, new JsonDocumentOptions { MaxDepth = 1024 });
        return json.RootElement.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
    }
}

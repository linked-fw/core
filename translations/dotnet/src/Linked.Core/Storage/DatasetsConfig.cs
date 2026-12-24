using System.Text.Json;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// The stores of an application, read from a file: <c>linked.datasets.json</c>, the same for an application in any language. It
/// holds what differs per deployment. Which shapes go to which store is said in code, with <see cref="LinkedStorage"/>.
/// </summary>
/// <example>
/// <code>
/// {"datasets": {"main": {
///   "store": "@_linked/server/shapes/quadstores/RemoteDataset",
///   "config": {"url": "${DATA_URL:-http://localhost:4000}", "token": "${DATA_TOKEN}"}}}}
/// </code>
/// </example>
public sealed partial class DatasetsConfig
{
    /// <summary>The name files have for <see cref="RemoteDataset"/>.</summary>
    public const string RemoteDatasetStore = "@_linked/server/shapes/quadstores/RemoteDataset";

    private static readonly JsonElement Nothing = JsonSerializer.Deserialize<JsonElement>("{}");

    private DatasetsConfig(IReadOnlyDictionary<string, DatasetEntry> datasets, JsonElement json) => (Datasets, Json) = (datasets, json);

    /// <summary>The stores by the names the file gives them.</summary>
    public IReadOnlyDictionary<string, DatasetEntry> Datasets { get; }

    /// <summary>The whole file, filled in and without comments: for what an application keeps in it besides.</summary>
    public JsonElement Json { get; }

    /// <summary>
    /// Reads the text of a file. <c>${VAR}</c> and <c>${VAR:-default}</c> in its texts are filled in, and keys that begin with
    /// <c>_</c> are comments.
    /// </summary>
    /// <param name="json">The text.</param>
    /// <param name="variables">The values for <c>${VAR}</c>; the environment of the process unless given.</param>
    /// <exception cref="DatasetException">The text is no such file, or a variable without a default is not set, or empty.</exception>
    public static DatasetsConfig Parse(string json, IReadOnlyDictionary<string, string>? variables = null)
    {
        ArgumentNullException.ThrowIfNull(json);
        JsonElement file;
        try
        {
            file = JsonSerializer.Deserialize<JsonElement>(json);
        }
        catch (JsonException error)
        {
            throw Invalid($"it is no JSON: {error.Message}");
        }

        if (file.ValueKind != JsonValueKind.Object)
        {
            throw Invalid("it must be an object");
        }

        // Everything is filled in, also what this library does not read: a missing variable is a mistake wherever it is.
        var resolved = Resolve(file, variables);
        if (!resolved.TryGetProperty("datasets", out var datasets) || datasets.ValueKind != JsonValueKind.Object)
        {
            throw Invalid("it needs an object \"datasets\"");
        }

        var entries = new Dictionary<string, DatasetEntry>(StringComparer.Ordinal);
        foreach (var dataset in datasets.EnumerateObject())
        {
            entries[dataset.Name] = Entry(dataset.Name, dataset.Value);
        }

        return new(entries, resolved);
    }

    /// <summary>Reads a file. See <see cref="Parse"/>.</summary>
    /// <exception cref="IOException">The file cannot be read.</exception>
    /// <exception cref="DatasetException">It is no such file, or a variable without a default is not set, or empty.</exception>
    public static DatasetsConfig Load(string path, IReadOnlyDictionary<string, string>? variables = null) => Parse(File.ReadAllText(path), variables);

    /// <summary>
    /// Makes the stores, by the names of the file: <c>LinkedStorage.SetDefaultDataset(stores["main"])</c>. Nothing is sent.
    /// </summary>
    /// <param name="stores">
    /// How to make the kinds of store the library does not know, by their name in the file:
    /// <c>["@acme/MemoryStore"] = config =&gt; new MemoryStore(config)</c>. A name is never looked up as code.
    /// </param>
    /// <param name="userToken">The <see cref="RemoteDataset.UserToken"/> of every remote store, but those with <c>"forwardUserToken": false</c>.</param>
    /// <exception cref="DatasetException">The file names a store nobody knows, or a store cannot be made from its <c>config</c>.</exception>
    public IReadOnlyDictionary<string, IDataset> LoadStores(
        IReadOnlyDictionary<string, Func<JsonElement, IDataset>>? stores = null, Func<Uri, CancellationToken, Task<UserToken?>>? userToken = null)
    {
        var loaded = new Dictionary<string, IDataset>(StringComparer.Ordinal);
        foreach (var (name, entry) in Datasets)
        {
            var make = stores?.GetValueOrDefault(entry.Store)
                ?? (entry.Store == RemoteDatasetStore ? (Func<JsonElement, IDataset>)(config => Remote(config, userToken)) : null)
                ?? throw new DatasetException(
                    $"The dataset \"{name}\" is a \"{entry.Store}\", which is not known. Known are {string.Join(", ", (stores?.Keys ?? []).Prepend(RemoteDatasetStore).Distinct())}. " +
                    "Name yours in LoadStores.");
            try
            {
                loaded[name] = make(entry.Config);
            }
            catch (Exception error)
            {
                throw new DatasetException($"The dataset \"{name}\" ({entry.Store}) cannot be made: {error.Message}", error);
            }
        }

        return loaded;
    }

    private static RemoteDataset Remote(JsonElement config, Func<Uri, CancellationToken, Task<UserToken?>>? userToken)
    {
        var isKept = config.TryGetProperty("forwardUserToken", out var flag)
            && (flag.ValueKind == JsonValueKind.False || (flag.ValueKind == JsonValueKind.String && flag.ValueEquals("false")));
        return new(Text("url") ?? "", Text("token")) { UserToken = isKept ? null : userToken };

        string? Text(string key) => !config.TryGetProperty(key, out var value) || value.ValueKind == JsonValueKind.Null ? null
            : value.ValueKind == JsonValueKind.String ? value.GetString()
            : throw new ArgumentException($"\"{key}\" must be a text.");
    }

    private static DatasetEntry Entry(string name, JsonElement entry)
    {
        if (entry.ValueKind != JsonValueKind.Object)
        {
            throw Invalid($"\"{name}\" must be an object");
        }

        var store = entry.TryGetProperty("store", out var given) && given.ValueKind == JsonValueKind.String ? given.GetString()! : "";
        if (store.Length == 0)
        {
            throw Invalid($"\"{name}\" needs a text \"store\"");
        }

        if (entry.TryGetProperty("config", out var config) && config.ValueKind != JsonValueKind.Object)
        {
            throw Invalid($"the \"config\" of \"{name}\" must be an object");
        }

        config = config.ValueKind == JsonValueKind.Undefined ? Nothing : config;
        var unread = entry.EnumerateObject().Select(p => p.Name).Where(key => key == "graphs")
            .Concat(config.EnumerateObject().Select(p => p.Name).Where(key => key is "ontologyGraph" or "shapeGraph")).ToArray();
        if (unread.Length > 0)
        {
            Warning.Write($"The dataset \"{name}\" sets {string.Join(" and ", unread)}, which nothing reads here. Where a sync puts its graphs is set for the whole program, see {nameof(GraphTargets)}.");
        }

        return new(store, config);
    }

    private static JsonElement Resolve(JsonElement file, IReadOnlyDictionary<string, string>? variables)
    {
        using var buffer = new MemoryStream();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            Write(file, writer);
        }

        return JsonSerializer.Deserialize<JsonElement>(buffer.ToArray());

        void Write(JsonElement value, Utf8JsonWriter writer)
        {
            switch (value.ValueKind)
            {
                case JsonValueKind.Object:
                    writer.WriteStartObject();
                    foreach (var property in value.EnumerateObject().Where(p => !p.Name.StartsWith('_')))
                    {
                        writer.WritePropertyName(property.Name);
                        Write(property.Value, writer);
                    }

                    writer.WriteEndObject();
                    break;
                case JsonValueKind.Array:
                    writer.WriteStartArray();
                    foreach (var item in value.EnumerateArray())
                    {
                        Write(item, writer);
                    }

                    writer.WriteEndArray();
                    break;
                case JsonValueKind.String:
                    writer.WriteStringValue(Placeholder().Replace(value.GetString()!, Value));
                    break;
                default:
                    value.WriteTo(writer);
                    break;
            }
        }

        string Value(Match match)
        {
            var name = match.Groups[1].Value;
            var value = variables is null ? Environment.GetEnvironmentVariable(name) : variables.GetValueOrDefault(name);
            return !string.IsNullOrEmpty(value) ? value
                : match.Groups[2].Success ? match.Groups[2].Value
                : throw Invalid($"the variable \"{name}\" is not set and has no default");
        }
    }

    private static DatasetException Invalid(string reason) => new($"The file of datasets is not right: {reason}.");

    [GeneratedRegex(@"\$\{([A-Z0-9_]+)(?::-([^}]*))?\}")]
    private static partial Regex Placeholder();
}

/// <summary>One store of a <see cref="DatasetsConfig"/>.</summary>
/// <param name="Store">The kind of store, by a name.</param>
/// <param name="Config">What a store of that kind is made from.</param>
public sealed record DatasetEntry(string Store, JsonElement Config)
{
    /// <summary>Says only the kind: the configuration can hold a token.</summary>
    public override string ToString() => $"{nameof(DatasetEntry)}({Store})";
}

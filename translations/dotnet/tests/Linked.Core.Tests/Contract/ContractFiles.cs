using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Linked.Tests.Contract;

/// <summary>One case of the contract: a query and the JSON it must give, or the fact that it is refused.</summary>
internal sealed record ContractCase(string Id, string? Wire, string? Error);

/// <summary>The files of the wire contract. This is the only place that knows where they are.</summary>
internal static class ContractFiles
{
    public const string Layer = "dsl";

    /// <summary>The root of the .NET library in the repository.</summary>
    public static string Library { get; } = Path.GetFullPath(typeof(ContractFiles).Assembly
        .GetCustomAttributes<AssemblyMetadataAttribute>().Single(a => a.Key == "TranslationDirectory").Value!);

    public static string Root { get; } = Environment.GetEnvironmentVariable("LINKED_CONTRACT_DIR") is { Length: > 0 } configured
        ? Path.GetFullPath(configured)
        : Path.GetFullPath(Path.Combine(Library, "..", "contract"));

    public static IReadOnlyDictionary<string, ContractCase> Cases { get; } = ReadCases();

    /// <summary>The features of the layer, in the order of the contract.</summary>
    public static IReadOnlyList<(string Id, string Title)> Features { get; } =
        [.. Read("features.json").GetProperty("features").EnumerateArray()
            .Where(f => f.GetProperty("layer").GetString() == Layer)
            .Select(f => (f.GetProperty("id").GetString()!, f.GetProperty("title").GetString()!))];

    public static JsonElement Read(string path) => JsonDocument.Parse(File.ReadAllBytes(Path.Combine(Root, path))).RootElement;

    public static string Digest()
    {
        var files = Directory.EnumerateFiles(Root, "*", SearchOption.AllDirectories)
            .Select(file => Path.GetRelativePath(Root, file).Replace('\\', '/'))
            .Where(file => file != "version.json" && !file.EndsWith(".md", StringComparison.Ordinal)
                && !file.Split('/').Any(part => part.StartsWith('.')))
            .OrderBy(file => file, Comparer<string>.Create((a, b) => Encoding.UTF8.GetBytes(a).AsSpan().SequenceCompareTo(Encoding.UTF8.GetBytes(b))));
        var list = new StringBuilder();
        foreach (var file in files)
        {
            list.Append(file).Append('\n').Append(Hash(File.ReadAllBytes(Path.Combine(Root, file)))).Append('\n');
        }

        return Hash(Encoding.UTF8.GetBytes(list.ToString()));
    }

    private static string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    private static Dictionary<string, ContractCase> ReadCases() =>
        Directory.EnumerateFiles(Path.Combine(Root, "cases", Layer), "*.json")
            .Order(StringComparer.Ordinal)
            .SelectMany(file => Read(file).GetProperty("cases").EnumerateArray())
            .Select(c => new ContractCase(
                c.GetProperty("id").GetString()!,
                c.TryGetProperty("wire", out var wire) ? wire.GetString() : null,
                c.TryGetProperty("error", out var error) ? error.GetProperty("message").GetString() : null))
            .ToDictionary(c => c.Id);
}

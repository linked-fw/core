using System.Reflection;
using System.Security.Cryptography;
using System.Text;

namespace Linked;

/// <summary>The data files of one package, read and found to be Turtle.</summary>
/// <param name="Name">The package.</param>
/// <param name="Files">Its files, in the order of registration.</param>
internal sealed record OntologyPackage(string Name, IReadOnlyList<(string Path, string Text)> Files)
{
    private static readonly UTF8Encoding Utf8 = new(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);

    /// <summary>The hash every language gives these files (SPEC section 31).</summary>
    public string Hash { get; } = Sha256("linked-ontology-sync/2\n" + string.Join('\n', Files.Select(f => f.Text)));

    /// <summary>What the record of the graph says of where it came from.</summary>
    public IEnumerable<string> Sources => Files.Select(f => Local(f.Path)).Distinct(StringComparer.Ordinal);

    /// <summary>The names of the files in messages, which have the package too.</summary>
    public IEnumerable<(string, string)> Named => Files.Select(f => ($"{Name}, {f.Path}", f.Text));

    /// <summary>Reads the files of every package that has some, by name. One that cannot be read gives a warning.</summary>
    public static (IReadOnlyList<OntologyPackage> Readable, IReadOnlyList<string> Unreadable) Read(IEnumerable<Ontology> ontologies)
    {
        var (readable, unreadable) = (new List<OntologyPackage>(), new List<string>());
        foreach (var group in ontologies.Where(o => o.Data is not null).GroupBy(o => o.Package).OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            try
            {
                var package = new OntologyPackage(
                    group.Key, [.. group.SelectMany(o => o.Data!, (o, path) => (path, o.ReadData?.Invoke(path) ?? File(o.Assembly, path)))]);
                TurtleReader.ToNTriples(package.Named);
                readable.Add(package);
            }
            catch (Exception error)
            {
                unreadable.Add(group.Key);
                Warning.Write($"The ontologies of {group.Key} are not synced, as their data cannot be read: {error.Message}");
            }
        }

        return (readable, unreadable);
    }

    /// <summary>The hash of a graph of several packages.</summary>
    /// <param name="packages">The name and the hash of each.</param>
    public static string HashOf(IEnumerable<string> packages) => Sha256("linked-ontology-shared/1\n" + string.Join('\n', packages));

    /// <summary>A file in the assembly, else one beside the program.</summary>
    private static string File(Assembly? assembly, string path)
    {
        // The compiler names a file in a folder after both, with a dot between them and _ for each - in a folder.
        var name = Local(path);
        var resource = Resource(name);
        if (assembly?.GetManifestResourceNames().Where(n => Resource(n) == resource || Resource(n).EndsWith("." + resource, StringComparison.Ordinal)).ToList() is { Count: > 0 } found)
        {
            using var stream = assembly.GetManifestResourceStream(found.Count == 1 ? found[0] : throw new IOException(
                $"{path} can be any of the files {string.Join(", ", found)} in {assembly.GetName().Name}. Give its path from the project."))!;
            using var bytes = new MemoryStream();
            stream.CopyTo(bytes);
            return Utf8.GetString(bytes.ToArray());
        }

        var file = Path.Combine(AppContext.BaseDirectory, path);
        return System.IO.File.Exists(file) ? Utf8.GetString(System.IO.File.ReadAllBytes(file)) : throw new FileNotFoundException(
            $"There is no {name} in {assembly?.GetName().Name ?? "an assembly"}, and no {file}. Embed the file: <EmbeddedResource Include=\"{name}\" />.");

        static string Resource(string text) => text.Replace('/', '.').Replace('\\', '.').Replace('-', '_');
    }

    /// <summary>A path without the steps up or here that it begins with.</summary>
    private static string Local(string path)
    {
        while (path.StartsWith("./", StringComparison.Ordinal) || path.StartsWith("../", StringComparison.Ordinal))
        {
            path = path[(path.IndexOf('/', StringComparison.Ordinal) + 1)..];
        }

        return path;
    }

    private static string Sha256(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
}

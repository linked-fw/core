using System.Collections.Immutable;
using System.Reflection;

namespace Linked;

/// <summary>
/// Makes a static class the terms module of an ontology: a constant <c>Namespace</c>, and a constant for each term.
/// <see cref="Ontology.Register(Assembly)"/> makes the ontologies of an assembly known.
/// </summary>
/// <param name="name">Its name within its package: lower-case words joined by <c>-</c> or <c>_</c>. It is not a prefix.</param>
[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public sealed class OntologyAttribute(string name) : Attribute
{
    /// <summary>The name within the package.</summary>
    public string Name { get; } = name;

    /// <summary>The prefix it suggests for its namespace. An application decides which prefixes it loads.</summary>
    public string? SuggestedPrefix { get; set; }

    /// <summary>
    /// The files with its data, in Turtle, by their path in the project: <c>Data = ["data/people.ttl"]</c>. Embed them, with
    /// <c>&lt;EmbeddedResource Include="data/*.ttl" /&gt;</c>, or copy them beside the program. <see cref="OntologyGraphSync"/> stores what is in them.
    /// </summary>
    public string[]? Data { get; set; }

    /// <summary>Its package, one of those the assembly names. Needed only when it names several.</summary>
    public string? Package { get; set; }
}

/// <summary>An ontology a package has, and the list of all that are known.</summary>
/// <param name="Name">The name within the package.</param>
/// <param name="Namespace">The start of the IRIs of its terms.</param>
public sealed record Ontology(string Name, string Namespace)
{
    private static readonly object Gate = new();
    private static ImmutableList<Ontology> _known = [.. Of(typeof(Ontology).Assembly)];

    /// <summary>The ontologies that are known: that of the library first, then in the order they were registered.</summary>
    public static IReadOnlyList<Ontology> All => Volatile.Read(ref _known);

    /// <summary>The package that registered it.</summary>
    public string Package { get; init; } = "";

    /// <summary>The IRIs of its terms by the names of their constants.</summary>
    public IReadOnlyDictionary<string, string> Terms { get; init; } = ImmutableDictionary<string, string>.Empty;

    /// <summary>The files with its data, in Turtle. Null when it has none.</summary>
    public IReadOnlyList<string>? Data { get; init; }

    /// <summary>
    /// Reads such a file. Unless given, it is looked for in the assembly of the class, as an embedded resource, and then beside the
    /// program.
    /// </summary>
    public Func<string, string>? ReadData { get; init; }

    internal Assembly? Assembly { get; init; }

    /// <summary>The prefix it suggests for its namespace.</summary>
    public string? SuggestedPrefix { get; init; }

    /// <summary>Makes the ontologies of an assembly known: every class with <see cref="OntologyAttribute"/>.</summary>
    /// <exception cref="ArgumentException">One is not declared right. None is registered.</exception>
    public static void Register(Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(assembly);
        foreach (var package in Of(assembly).GroupBy(o => o.Package))
        {
            Register(package.Key, package);
        }
    }

    /// <summary>Makes ontologies known that are not declared as classes. One with the name of an earlier one of the package replaces it.</summary>
    /// <exception cref="ArgumentException">One is not declared right. None is registered.</exception>
    public static void Register(string package, IEnumerable<Ontology> ontologies)
    {
        ArgumentException.ThrowIfNullOrEmpty(package);
        ArgumentNullException.ThrowIfNull(ontologies);
        var added = ontologies.Select(o => o with { Package = package }).ToArray();
        var names = new HashSet<string>(StringComparer.Ordinal);
        foreach (var ontology in added)
        {
            ontology.Check();
            if (!names.Add(ontology.Name))
            {
                throw new ArgumentException($"{package} declares the ontology \"{ontology.Name}\" twice.", nameof(ontologies));
            }
        }

        lock (Gate)
        {
            foreach (var ontology in added)
            {
                var place = _known.FindIndex(o => o.Package == package && o.Name == ontology.Name);
                Volatile.Write(ref _known, place < 0 ? _known.Add(ontology) : _known.SetItem(place, ontology));
            }
        }
    }

    /// <summary>
    /// The prefixes the known ontologies suggest. None is loaded by this: <c>Prefix.Load(Ontology.SuggestedPrefixes())</c> does.
    /// Of two for one prefix, the first counts.
    /// </summary>
    public static IReadOnlyDictionary<string, string> SuggestedPrefixes() => All
        .Where(o => o.SuggestedPrefix is not null)
        .DistinctBy(o => o.SuggestedPrefix)
        .ToDictionary(o => o.SuggestedPrefix!, o => o.Namespace, StringComparer.Ordinal);

    private static IEnumerable<Ontology> Of(Assembly assembly) =>
        from type in assembly.GetTypes()
        let attribute = type.GetCustomAttribute<OntologyAttribute>(inherit: false)
        where attribute is not null
        let constants = type.GetFields(BindingFlags.Public | BindingFlags.Static)
            .Where(f => f is { IsLiteral: true } && f.FieldType == typeof(string))
            .ToDictionary(f => f.Name, f => (string)f.GetRawConstantValue()!, StringComparer.Ordinal)
        select new Ontology(
            attribute.Name,
            constants.GetValueOrDefault(nameof(Namespace)) ?? throw new ArgumentException($"{type} needs its namespace: public const string Namespace = \"https://…/\"."))
        {
            Package = PackageNames.For(assembly, attribute.Package, type).Name,
            Terms = constants.Where(c => c.Key != nameof(Namespace)).ToImmutableDictionary(StringComparer.Ordinal),
            Data = attribute.Data,
            Assembly = assembly,
            SuggestedPrefix = attribute.SuggestedPrefix,
        };

    private void Check()
    {
        var problem = !IsName(Name) ? "is no valid name: lower-case letters and digits, in words joined by '-' or '_'"
            : string.IsNullOrEmpty(Namespace) ? "has no namespace"
            : SuggestedPrefix is not null && (SuggestedPrefix.Length == 0 || !Prefix.IsValid(SuggestedPrefix)) ? $"suggests \"{SuggestedPrefix}\", which is no valid prefix"
            : Data is { Count: 0 } ? "has an empty list of data files: leave it out"
            : null;
        if (problem is not null)
        {
            throw new ArgumentException($"The ontology \"{Name}\" of {Package} {problem}.");
        }
    }

    private static bool IsName(string? name) => name is not null
        && name.Split('-', '_').All(word => word.Length > 0 && word.All(c => char.IsAsciiLetterLower(c) || char.IsAsciiDigit(c)));
}

using System.Text.RegularExpressions;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Where a sync puts the shapes and the ontologies of the packages: <see cref="Package"/>, a graph for each package;
/// <see cref="Default"/>, the default graph; or the IRI of one graph for all. Every program that syncs to a store must say the same,
/// in whichever language it is, so this is read from the environment unless a program says it itself.
/// </summary>
public sealed partial record GraphTargets
{
    /// <summary>A graph for each package. This is how it is when nothing else is said.</summary>
    public const string Package = "package";

    /// <summary>The default graph.</summary>
    public const string Default = "default";

    /// <summary>Says where shapes and ontologies go.</summary>
    /// <param name="shapes"><see cref="Package"/>, <see cref="Default"/> or an IRI.</param>
    /// <param name="ontologies"><see cref="Package"/>, <see cref="Default"/> or an IRI.</param>
    /// <exception cref="DatasetException">One of them is neither, or a name that cannot be written, or both name the same graph.</exception>
    public GraphTargets(string shapes = Package, string ontologies = Package)
        : this((shapes, nameof(shapes)), (ontologies, nameof(ontologies)))
    {
    }

    private GraphTargets((string? Value, string Name) shapes, (string? Value, string Name) ontologies)
    {
        // An ontology that is wrong is named first, as in core.
        Ontologies = Check(ontologies.Value, ontologies.Name);
        Shapes = Check(shapes.Value, shapes.Name);
        if (IsShared(Shapes) && Shapes == Ontologies)
        {
            throw new DatasetException($"The shapes and the ontologies cannot both go to <{Shapes}>: each sync replaces the whole graph.");
        }
    }

    /// <summary>Where the shapes go.</summary>
    public string Shapes { get; }

    /// <summary>Where the ontologies go. <see cref="Default"/> is for programs in TypeScript that reach the store itself: no query can write them there.</summary>
    public string Ontologies { get; }

    /// <summary>Reads <c>LINKED_SHAPE_GRAPH</c> and <c>LINKED_ONTOLOGY_GRAPH</c>. One that is not set, or empty, means <see cref="Package"/>.</summary>
    /// <param name="variables">The variables; the environment of the process unless given.</param>
    /// <exception cref="DatasetException">A variable has a value that means nothing, or both name the same graph.</exception>
    public static GraphTargets FromVariables(IReadOnlyDictionary<string, string>? variables = null)
    {
        return new(Read("LINKED_SHAPE_GRAPH"), Read("LINKED_ONTOLOGY_GRAPH"));

        (string?, string) Read(string name) => (variables is null ? Environment.GetEnvironmentVariable(name) : variables.GetValueOrDefault(name), name);
    }

    internal static bool IsShared(string target) => target is not (Package or Default);

    internal static bool IsGraphOfShapes(string graph) => PackageGraph().Match(graph) is { Success: true, Groups: [_, { Value: "shapes" }] };

    internal static bool IsGraphOfOntology(string graph) => PackageGraph().Match(graph) is { Success: true, Groups: [_, { Value: "ontology" }] };

    /// <summary>Refuses a name that a sync cannot give to a graph of its own.</summary>
    internal static string RequireOwn(string graph, string name) =>
        !Iris.IsAbsolute(graph) || graph.EndsWith(':')
            ? throw new DatasetException($"{name} is \"{graph}\", and not the absolute IRI of a graph.")
        : Graphs.IsPortable(graph) || graph.StartsWith("urn:x-arq:", StringComparison.Ordinal)
            ? throw new DatasetException($"{name} is <{graph}>, a name every store has for graphs of its own; it can be read, never written.")
        : PackageGraph().IsMatch(graph)
            ? throw new DatasetException($"{name} is <{graph}>, which is the graph of one package. Take another name.")
        : graph;

    private static string Check(string? target, string name) =>
        string.IsNullOrEmpty(target) ? Package
        : !IsShared(target) ? target
        : target.Contains(':', StringComparison.Ordinal) ? RequireOwn(target, name)
        : throw new DatasetException($"{name} is \"{target}\". It can be \"{Package}\", \"{Default}\" or the absolute IRI of a graph.");

    [GeneratedRegex(@"/pkg/[^/]+/graph/(ontology|shapes)\z", RegexOptions.CultureInvariant)]
    private static partial Regex PackageGraph();
}

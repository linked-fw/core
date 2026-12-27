namespace Linked.Ontologies;

/// <summary>Names for graphs that every store has. They can be read, never written.</summary>
public static class Graphs
{
    private const string Root = "https://linked.cm/pkg/core/graph/";

    /// <summary>The default graph.</summary>
    public const string Default = Root + "default";

    /// <summary>All graphs together.</summary>
    public const string Union = Root + "union";

    /// <summary>The ontology graphs of all packages.</summary>
    public const string AllOntologies = Root + "all-ontologies";

    /// <summary>The shapes graphs of all packages.</summary>
    public const string AllShapes = Root + "all-shapes";

    /// <summary>The graph registry: the records of all named graphs.</summary>
    public const string Registry = Root + "registry";

    internal static bool IsPortable(string iri) => iri is Default or Union or AllOntologies or AllShapes or Registry;
}

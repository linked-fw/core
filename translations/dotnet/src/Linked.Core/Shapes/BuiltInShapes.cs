[assembly: Linked.LinkedPackage("@_linked/core")]

namespace Linked;

/// <summary>A cell of an <c>rdf:List</c>. <see cref="Node.List(IEnumerable{object}, string)"/> builds a chain of them.</summary>
[Shape("http://www.w3.org/1999/02/22-rdf-syntax-ns#List")]
public class List : Shape
{
    /// <summary>The member this cell holds.</summary>
    [Property("http://www.w3.org/1999/02/22-rdf-syntax-ns#first")]
    public object? First { get; set; }

    /// <summary>The next cell, or <c>rdf:nil</c>.</summary>
    [Property("http://www.w3.org/1999/02/22-rdf-syntax-ns#rest", Contains = true)]
    public List? Rest { get; set; }
}

/// <summary>The record of a named graph in the graph registry. Its shapes are the ones graph queries write.</summary>
[Shape("http://www.w3.org/ns/sparql-service-description#NamedGraph", Description =
    "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, " +
    "whether it feeds the class hierarchy. (graph registry, named graph)")]
public class NamedGraph : Shape
{
    /// <summary>The graph the record is about.</summary>
    [Property("http://www.w3.org/ns/sparql-service-description#name")]
    public Shape? Name { get; set; }

    /// <summary>A hash of the content.</summary>
    [Property("https://linked.cm/ont/core/contentHash", Datatype = Xsd.String)]
    public string? ContentHash { get; set; }

    /// <summary>Whether the graph holds classes that count for inference.</summary>
    [Property("https://linked.cm/ont/core/feedsHierarchy")]
    public bool? FeedsHierarchy { get; set; }

    /// <summary>When the graph last changed.</summary>
    [Property("http://purl.org/dc/terms/modified")]
    public DateTimeOffset? Modified { get; set; }

    /// <summary>Where the content came from.</summary>
    [Property("http://purl.org/dc/terms/source", Datatype = Xsd.String)]
    public IReadOnlyList<string>? Sources { get; set; }

    /// <summary>Who the graph is attributed to.</summary>
    [Property("http://www.w3.org/ns/prov#wasAttributedTo")]
    public Shape? AttributedTo { get; set; }
}

/// <summary>The record of a package's ontology graph.</summary>
[Shape("https://linked.cm/ont/core/OntologyGraph", Description =
    "The registry record of a package's ontology graph. (graph registry, ontology graph)")]
public class OntologyGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property("https://linked.cm/ont/core/package", Datatype = Xsd.String)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property("https://linked.cm/ont/core/version", Datatype = Xsd.String)]
    public string? Version { get; set; }

    /// <summary>Hashes of the package's parts.</summary>
    [Property("https://linked.cm/ont/core/packageHash", Datatype = Xsd.String)]
    public IReadOnlyList<string>? PackageHashes { get; set; }

    /// <summary>The name of the ontology graph of a package.</summary>
    public static string IriFor(string package) => PackageNames.IriOf(package) + "/graph/ontology";
}

/// <summary>The record of a package's shapes graph.</summary>
[Shape("https://linked.cm/ont/core/ShapesGraph", Description =
    "The registry record of a package's shapes graph. (graph registry, shapes graph)")]
public class ShapesGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property("https://linked.cm/ont/core/package", Datatype = Xsd.String)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property("https://linked.cm/ont/core/version", Datatype = Xsd.String)]
    public string? Version { get; set; }

    /// <summary>Hashes of the package's parts.</summary>
    [Property("https://linked.cm/ont/core/packageHash", Datatype = Xsd.String)]
    public IReadOnlyList<string>? PackageHashes { get; set; }

    /// <summary>The name of the shapes graph of a package.</summary>
    public static string IriFor(string package) => PackageNames.IriOf(package) + "/graph/shapes";
}

/// <summary>The record of a package's component index.</summary>
[Shape("https://linked.cm/ont/core/ComponentsGraph", Description =
    "The registry record of a package's component index graph. (graph registry, components graph)")]
public class ComponentsGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property("https://linked.cm/ont/core/package", Datatype = Xsd.String)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property("https://linked.cm/ont/core/version", Datatype = Xsd.String)]
    public string? Version { get; set; }

    /// <summary>The commit the index was made from.</summary>
    [Property("https://linked.cm/ont/core/commit", Datatype = Xsd.String)]
    public string? Commit { get; set; }
}

/// <summary>The record of a draft graph a dataset owns.</summary>
[Shape("https://linked.cm/ont/core/DraftGraph", Description =
    "The registry record of a draft graph a dataset owns. (graph registry, draft graph)")]
public class DraftGraph : NamedGraph;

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

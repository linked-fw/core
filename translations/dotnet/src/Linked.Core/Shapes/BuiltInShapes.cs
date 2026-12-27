using Linked.Ontologies;

[assembly: Linked.LinkedPackage("@_linked/core")]

namespace Linked;

/// <summary>A cell of an <c>rdf:List</c>. <see cref="Node.List(IEnumerable{object}, string)"/> builds a chain of them.</summary>
[Shape(Rdf.List)]
public class List : Shape
{
    /// <summary>The member this cell holds.</summary>
    [Property(Rdf.first)]
    public object? First { get; set; }

    /// <summary>The next cell, or <c>rdf:nil</c>.</summary>
    [Property(Rdf.rest, Contains = true)]
    public List? Rest { get; set; }
}

/// <summary>The record of a named graph in the graph registry. Its shapes are the ones graph queries write.</summary>
[Shape(Sd.NamedGraph, Description =
    "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, " +
    "whether it feeds the class hierarchy. (graph registry, named graph)")]
public class NamedGraph : Shape
{
    /// <summary>The graph the record is about.</summary>
    [Property(Sd.name)]
    public Shape? Name { get; set; }

    /// <summary>A hash of the content.</summary>
    [Property(LinkedCore.contentHash, Datatype = Xsd.string_)]
    public string? ContentHash { get; set; }

    /// <summary>Whether the graph holds classes that count for inference.</summary>
    [Property(LinkedCore.feedsHierarchy)]
    public bool? FeedsHierarchy { get; set; }

    /// <summary>When the graph last changed.</summary>
    [Property("http://purl.org/dc/terms/modified")]
    public DateTimeOffset? Modified { get; set; }

    /// <summary>Where the content came from.</summary>
    [Property("http://purl.org/dc/terms/source", Datatype = Xsd.string_)]
    public IReadOnlyList<string>? Sources { get; set; }

    /// <summary>Who the graph is attributed to.</summary>
    [Property(Prov.wasAttributedTo)]
    public Shape? AttributedTo { get; set; }
}

/// <summary>The record of a package's ontology graph.</summary>
[Shape(LinkedCore.OntologyGraph, Description =
    "The registry record of a package's ontology graph. (graph registry, ontology graph)")]
public class OntologyGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property(LinkedCore.package, Datatype = Xsd.string_)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property(LinkedCore.version, Datatype = Xsd.string_)]
    public string? Version { get; set; }

    /// <summary>Hashes of the package's parts.</summary>
    [Property(LinkedCore.packageHash, Datatype = Xsd.string_)]
    public IReadOnlyList<string>? PackageHashes { get; set; }

    /// <summary>The name of the ontology graph of a package.</summary>
    public static string IriFor(string package) => PackageNames.IriOf(package) + "/graph/ontology";
}

/// <summary>The record of a package's shapes graph.</summary>
[Shape(LinkedCore.ShapesGraph, Description =
    "The registry record of a package's shapes graph. (graph registry, shapes graph)")]
public class ShapesGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property(LinkedCore.package, Datatype = Xsd.string_)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property(LinkedCore.version, Datatype = Xsd.string_)]
    public string? Version { get; set; }

    /// <summary>Hashes of the package's parts.</summary>
    [Property(LinkedCore.packageHash, Datatype = Xsd.string_)]
    public IReadOnlyList<string>? PackageHashes { get; set; }

    /// <summary>The name of the shapes graph of a package.</summary>
    public static string IriFor(string package) => PackageNames.IriOf(package) + "/graph/shapes";
}

/// <summary>The record of a package's component index.</summary>
[Shape(LinkedCore.ComponentsGraph, Description =
    "The registry record of a package's component index graph. (graph registry, components graph)")]
public class ComponentsGraph : NamedGraph
{
    /// <summary>The name of the package.</summary>
    [Property(LinkedCore.package, Datatype = Xsd.string_)]
    public string? Package { get; set; }

    /// <summary>The version of the package.</summary>
    [Property(LinkedCore.version, Datatype = Xsd.string_)]
    public string? Version { get; set; }

    /// <summary>The commit the index was made from.</summary>
    [Property(LinkedCore.commit, Datatype = Xsd.string_)]
    public string? Commit { get; set; }
}

/// <summary>The record of a draft graph a dataset owns.</summary>
[Shape(LinkedCore.DraftGraph, Description =
    "The registry record of a draft graph a dataset owns. (graph registry, draft graph)")]
public class DraftGraph : NamedGraph;

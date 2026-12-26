namespace Linked.Ontologies;

/// <summary>The vocabulary of Linked itself.</summary>
[Ontology("core", SuggestedPrefix = "core", Data = ["data/core.ttl"])]
public static class LinkedCore
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "https://linked.cm/ont/core/";

    /// <summary><c>core:Package</c></summary>
    public const string Package = Namespace + "Package";

    /// <summary><c>core:OntologyPackage</c></summary>
    public const string OntologyPackage = Namespace + "OntologyPackage";

    /// <summary><c>core:AssetPackage</c></summary>
    public const string AssetPackage = Namespace + "AssetPackage";

    /// <summary><c>core:ShapeClass</c></summary>
    public const string ShapeClass = Namespace + "ShapeClass";

    /// <summary><c>core:definesShape</c></summary>
    public const string definesShape = Namespace + "definesShape";

    /// <summary><c>core:module</c></summary>
    public const string module = Namespace + "module";

    /// <summary><c>core:usesShapeClass</c></summary>
    public const string usesShapeClass = Namespace + "usesShapeClass";

    /// <summary><c>core:editInline</c></summary>
    public const string editInline = Namespace + "editInline";

    /// <summary><c>core:isExtending</c></summary>
    public const string isExtending = Namespace + "isExtending";

    /// <summary><c>core:contains</c></summary>
    public const string contains = Namespace + "contains";

    /// <summary><c>core:dependent</c></summary>
    public const string dependent = Namespace + "dependent";

    /// <summary><c>core:PathNode</c></summary>
    public const string PathNode = Namespace + "PathNode";

    /// <summary><c>core:displayRank</c></summary>
    public const string displayRank = Namespace + "displayRank";

    /// <summary><c>core:displayHidden</c></summary>
    public const string displayHidden = Namespace + "displayHidden";

    /// <summary><c>core:generated</c></summary>
    public const string generated = Namespace + "generated";

    /// <summary><c>core:generatedShape</c></summary>
    public const string generatedShape = Namespace + "generatedShape";

    /// <summary><c>core:shapeHash</c></summary>
    public const string shapeHash = Namespace + "shapeHash";

    /// <summary><c>core:sharedTargetClass</c></summary>
    public const string sharedTargetClass = Namespace + "sharedTargetClass";

    /// <summary><c>core:OntologySync</c></summary>
    public const string OntologySync = Namespace + "OntologySync";

    /// <summary><c>core:ontologyHash</c></summary>
    public const string ontologyHash = Namespace + "ontologyHash";

    /// <summary><c>core:OntologyStatus</c></summary>
    public const string OntologyStatus = Namespace + "OntologyStatus";

    /// <summary><c>core:Draft</c></summary>
    public const string Draft = Namespace + "Draft";

    /// <summary><c>core:ReadyForReview</c></summary>
    public const string ReadyForReview = Namespace + "ReadyForReview";

    /// <summary><c>core:Published</c></summary>
    public const string Published = Namespace + "Published";

    /// <summary><c>core:OntologyGraph</c></summary>
    public const string OntologyGraph = Namespace + "OntologyGraph";

    /// <summary><c>core:ShapesGraph</c></summary>
    public const string ShapesGraph = Namespace + "ShapesGraph";

    /// <summary><c>core:DraftGraph</c></summary>
    public const string DraftGraph = Namespace + "DraftGraph";

    /// <summary><c>core:contentHash</c></summary>
    public const string contentHash = Namespace + "contentHash";

    /// <summary><c>core:feedsHierarchy</c></summary>
    public const string feedsHierarchy = Namespace + "feedsHierarchy";

    /// <summary><c>core:package</c></summary>
    public const string package = Namespace + "package";

    /// <summary><c>core:version</c></summary>
    public const string version = Namespace + "version";

    /// <summary><c>core:packageHash</c></summary>
    public const string packageHash = Namespace + "packageHash";

    /// <summary><c>core:Component</c></summary>
    public const string Component = Namespace + "Component";

    /// <summary><c>core:SetComponent</c></summary>
    public const string SetComponent = Namespace + "SetComponent";

    /// <summary><c>core:ComponentsGraph</c></summary>
    public const string ComponentsGraph = Namespace + "ComponentsGraph";

    /// <summary><c>core:definesComponent</c></summary>
    public const string definesComponent = Namespace + "definesComponent";

    /// <summary><c>core:exportName</c></summary>
    public const string exportName = Namespace + "exportName";

    /// <summary><c>core:startShape</c></summary>
    public const string startShape = Namespace + "startShape";

    /// <summary><c>core:queryShape</c></summary>
    public const string queryShape = Namespace + "queryShape";

    /// <summary><c>core:query</c></summary>
    public const string query = Namespace + "query";

    /// <summary><c>core:commit</c></summary>
    public const string commit = Namespace + "commit";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

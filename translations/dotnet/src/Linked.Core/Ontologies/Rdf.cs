namespace Linked.Ontologies;

/// <summary>The RDF vocabulary: the terms the library uses.</summary>
public static class Rdf
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

    /// <summary><c>rdf:langString</c></summary>
    public const string langString = Namespace + "langString";

    /// <summary><c>rdf:type</c></summary>
    public const string type = Namespace + "type";

    /// <summary><c>rdf:Property</c></summary>
    public const string Property = Namespace + "Property";

    /// <summary><c>rdf:List</c></summary>
    public const string List = Namespace + "List";

    /// <summary><c>rdf:rest</c></summary>
    public const string rest = Namespace + "rest";

    /// <summary><c>rdf:first</c></summary>
    public const string first = Namespace + "first";

    /// <summary><c>rdf:nil</c></summary>
    public const string nil = Namespace + "nil";

    /// <summary><c>rdf:JSON</c></summary>
    public const string JSON = Namespace + "JSON";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

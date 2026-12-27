namespace Linked.Ontologies;

/// <summary>OWL: the terms the library uses.</summary>
public static class Owl
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/2002/07/owl#";

    /// <summary><c>owl:ObjectProperty</c></summary>
    public const string ObjectProperty = Namespace + "ObjectProperty";

    /// <summary><c>owl:DataProperty</c></summary>
    public const string DataProperty = Namespace + "DataProperty";

    /// <summary><c>owl:DatatypeProperty</c></summary>
    public const string DatatypeProperty = Namespace + "DatatypeProperty";

    /// <summary><c>owl:equivalentClass</c></summary>
    public const string equivalentClass = Namespace + "equivalentClass";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

namespace Linked.Ontologies;

/// <summary>RDF Schema: the terms the library uses.</summary>
public static class Rdfs
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/2000/01/rdf-schema#";

    /// <summary><c>rdfs:subPropertyOf</c></summary>
    public const string subPropertyOf = Namespace + "subPropertyOf";

    /// <summary><c>rdfs:subClassOf</c></summary>
    public const string subClassOf = Namespace + "subClassOf";

    /// <summary><c>rdfs:range</c></summary>
    public const string range = Namespace + "range";

    /// <summary><c>rdfs:isDefinedBy</c></summary>
    public const string isDefinedBy = Namespace + "isDefinedBy";

    /// <summary><c>rdfs:label</c></summary>
    public const string label = Namespace + "label";

    /// <summary><c>rdfs:comment</c></summary>
    public const string comment = Namespace + "comment";

    /// <summary><c>rdfs:Literal</c></summary>
    public const string Literal = Namespace + "Literal";

    /// <summary><c>rdfs:Datatype</c></summary>
    public const string Datatype = Namespace + "Datatype";

    /// <summary><c>rdfs:Class</c></summary>
    public const string Class = Namespace + "Class";

    /// <summary><c>rdfs:Resource</c></summary>
    public const string Resource = Namespace + "Resource";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

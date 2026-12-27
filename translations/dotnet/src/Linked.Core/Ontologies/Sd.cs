namespace Linked.Ontologies;

/// <summary>SPARQL Service Description: the terms graph records use.</summary>
public static class Sd
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/ns/sparql-service-description#";

    /// <summary><c>sd:NamedGraph</c></summary>
    public const string NamedGraph = Namespace + "NamedGraph";

    /// <summary><c>sd:name</c></summary>
    public const string name = Namespace + "name";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

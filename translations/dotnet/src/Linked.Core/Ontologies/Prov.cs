namespace Linked.Ontologies;

/// <summary>PROV-O: the term graph records use.</summary>
public static class Prov
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/ns/prov#";

    /// <summary><c>prov:wasAttributedTo</c></summary>
    public const string wasAttributedTo = Namespace + "wasAttributedTo";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

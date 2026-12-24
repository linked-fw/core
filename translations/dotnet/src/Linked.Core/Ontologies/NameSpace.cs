namespace Linked.Ontologies;

/// <summary>Makes the terms of a vocabulary from its namespace.</summary>
public static class NameSpace
{
    /// <summary>A function from a local name to the IRI of the term: <c>Ns = NameSpace.Create("https://schema.org/")</c>, <c>Ns("Person")</c>.</summary>
    public static Func<string, string> Create(string iri)
    {
        ArgumentException.ThrowIfNullOrEmpty(iri);
        return name => iri + name;
    }
}

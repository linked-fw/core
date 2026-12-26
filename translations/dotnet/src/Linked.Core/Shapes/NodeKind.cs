using Linked.Ontologies;

namespace Linked;

/// <summary>What kind of RDF term the values of a property are.</summary>
public enum NodeKind
{
    /// <summary>Any term.</summary>
    Any,

    /// <summary>An IRI (<c>sh:IRI</c>): the default of a relation.</summary>
    Iri,

    /// <summary>A literal (<c>sh:Literal</c>): the default of a string, number, boolean or date.</summary>
    Literal,

    /// <summary>A blank node (<c>sh:BlankNode</c>).</summary>
    BlankNode,

    /// <summary>A blank node or an IRI (<c>sh:BlankNodeOrIRI</c>).</summary>
    BlankNodeOrIri,

    /// <summary>An IRI or a literal (<c>sh:IRIOrLiteral</c>).</summary>
    IriOrLiteral,

    /// <summary>A blank node or a literal (<c>sh:BlankNodeOrLiteral</c>).</summary>
    BlankNodeOrLiteral,
}

internal static class NodeKinds
{
    [Flags]
    private enum Atoms
    {
        None = 0,
        Blank = 1,
        Iri = 2,
        Literal = 4,
    }

    public static string? Iri(NodeKind kind) => kind switch
    {
        NodeKind.Iri => Shacl.IRI,
        NodeKind.Literal => Shacl.Literal,
        NodeKind.BlankNode => Shacl.BlankNode,
        NodeKind.BlankNodeOrIri => Shacl.BlankNodeOrIRI,
        NodeKind.IriOrLiteral => Shacl.IRIOrLiteral,
        NodeKind.BlankNodeOrLiteral => Shacl.BlankNodeOrLiteral,
        _ => null,
    };

    public static NodeKind? Of(string iri) =>
        Enum.GetValues<NodeKind>().Where(kind => Iri(kind) == iri).Select(kind => (NodeKind?)kind).FirstOrDefault();

    /// <summary>Whether every term <paramref name="narrow"/> admits is one <paramref name="wide"/> admits.</summary>
    public static bool Narrows(NodeKind wide, NodeKind narrow) =>
        wide == NodeKind.Any || (narrow != NodeKind.Any && (AtomsOf(narrow) & ~AtomsOf(wide)) == Atoms.None);

    private static Atoms AtomsOf(NodeKind kind) => kind switch
    {
        NodeKind.Iri => Atoms.Iri,
        NodeKind.Literal => Atoms.Literal,
        NodeKind.BlankNode => Atoms.Blank,
        NodeKind.BlankNodeOrIri => Atoms.Blank | Atoms.Iri,
        NodeKind.IriOrLiteral => Atoms.Iri | Atoms.Literal,
        NodeKind.BlankNodeOrLiteral => Atoms.Blank | Atoms.Literal,
        _ => Atoms.None,
    };
}

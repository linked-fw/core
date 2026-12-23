namespace Linked;

/// <summary>The XSD datatypes a literal property can declare.</summary>
public static class Xsd
{
    internal const string Namespace = "http://www.w3.org/2001/XMLSchema#";

    /// <summary><c>xsd:string</c>. A plain <c>string</c> property has no datatype, so it may carry a language.</summary>
    public const string String = Namespace + "string";

    /// <summary><c>xsd:boolean</c></summary>
    public const string Boolean = Namespace + "boolean";

    /// <summary><c>xsd:integer</c></summary>
    public const string Integer = Namespace + "integer";

    /// <summary><c>xsd:long</c></summary>
    public const string Long = Namespace + "long";

    /// <summary><c>xsd:decimal</c></summary>
    public const string Decimal = Namespace + "decimal";

    /// <summary><c>xsd:float</c></summary>
    public const string Float = Namespace + "float";

    /// <summary><c>xsd:double</c></summary>
    public const string Double = Namespace + "double";

    /// <summary><c>xsd:date</c></summary>
    public const string Date = Namespace + "date";

    /// <summary><c>xsd:dateTime</c></summary>
    public const string DateTime = Namespace + "dateTime";

    /// <summary><c>xsd:time</c></summary>
    public const string Time = Namespace + "time";
}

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
    private const string Shacl = "http://www.w3.org/ns/shacl#";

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
        NodeKind.Iri => Shacl + "IRI",
        NodeKind.Literal => Shacl + "Literal",
        NodeKind.BlankNode => Shacl + "BlankNode",
        NodeKind.BlankNodeOrIri => Shacl + "BlankNodeOrIRI",
        NodeKind.IriOrLiteral => Shacl + "IRIOrLiteral",
        NodeKind.BlankNodeOrLiteral => Shacl + "BlankNodeOrLiteral",
        _ => null,
    };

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

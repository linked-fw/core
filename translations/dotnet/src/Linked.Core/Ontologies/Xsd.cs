namespace Linked.Ontologies;

/// <summary>The XML Schema datatypes a literal property can declare.</summary>
public static class Xsd
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/2001/XMLSchema#";

    /// <summary><c>xsd:string</c></summary>
    public const string string_ = Namespace + "string";

    /// <summary><c>xsd:boolean</c></summary>
    public const string boolean = Namespace + "boolean";

    /// <summary><c>xsd:date</c></summary>
    public const string date = Namespace + "date";

    /// <summary><c>xsd:integer</c></summary>
    public const string integer = Namespace + "integer";

    /// <summary><c>xsd:float</c></summary>
    public const string float_ = Namespace + "float";

    /// <summary><c>xsd:double</c></summary>
    public const string double_ = Namespace + "double";

    /// <summary><c>xsd:time</c></summary>
    public const string time = Namespace + "time";

    /// <summary><c>xsd:duration</c></summary>
    public const string duration = Namespace + "duration";

    /// <summary><c>xsd:decimal</c></summary>
    public const string decimal_ = Namespace + "decimal";

    /// <summary><c>xsd:gYear</c></summary>
    public const string gYear = Namespace + "gYear";

    /// <summary><c>xsd:long</c></summary>
    public const string long_ = Namespace + "long";

    /// <summary><c>xsd:dateTime</c></summary>
    public const string dateTime = Namespace + "dateTime";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

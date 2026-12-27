namespace Linked.Ontologies;

/// <summary>SHACL, the vocabulary shapes are stored in.</summary>
public static class Shacl
{
    /// <summary>The start of every IRI of the vocabulary.</summary>
    public const string Namespace = "http://www.w3.org/ns/shacl#";

    /// <summary><c>sh:class</c></summary>
    public const string class_ = Namespace + "class";

    /// <summary><c>sh:datatype</c></summary>
    public const string datatype = Namespace + "datatype";

    /// <summary><c>sh:declare</c></summary>
    public const string declare = Namespace + "declare";

    /// <summary><c>sh:in</c></summary>
    public const string in_ = Namespace + "in";

    /// <summary><c>sh:maxCount</c></summary>
    public const string maxCount = Namespace + "maxCount";

    /// <summary><c>sh:minCount</c></summary>
    public const string minCount = Namespace + "minCount";

    /// <summary><c>sh:name</c></summary>
    public const string name = Namespace + "name";

    /// <summary><c>sh:description</c></summary>
    public const string description = Namespace + "description";

    /// <summary><c>sh:node</c></summary>
    public const string node = Namespace + "node";

    /// <summary><c>sh:NodeShape</c></summary>
    public const string NodeShape = Namespace + "NodeShape";

    /// <summary><c>sh:optional</c></summary>
    public const string optional = Namespace + "optional";

    /// <summary><c>sh:Parameter</c></summary>
    public const string Parameter = Namespace + "Parameter";

    /// <summary><c>sh:PrefixDeclaration</c></summary>
    public const string PrefixDeclaration = Namespace + "PrefixDeclaration";

    /// <summary><c>sh:path</c></summary>
    public const string path = Namespace + "path";

    /// <summary><c>sh:prefix</c></summary>
    public const string prefix = Namespace + "prefix";

    /// <summary><c>sh:property</c></summary>
    public const string property = Namespace + "property";

    /// <summary><c>sh:PropertyShape</c></summary>
    public const string PropertyShape = Namespace + "PropertyShape";

    /// <summary><c>sh:Shape</c></summary>
    public const string Shape = Namespace + "Shape";

    /// <summary><c>sh:targetClass</c></summary>
    public const string targetClass = Namespace + "targetClass";

    /// <summary><c>sh:targetNode</c></summary>
    public const string targetNode = Namespace + "targetNode";

    /// <summary><c>sh:targetObjectsOf</c></summary>
    public const string targetObjectsOf = Namespace + "targetObjectsOf";

    /// <summary><c>sh:qualifiedValueShape</c></summary>
    public const string qualifiedValueShape = Namespace + "qualifiedValueShape";

    /// <summary><c>sh:qualifiedMaxCount</c></summary>
    public const string qualifiedMaxCount = Namespace + "qualifiedMaxCount";

    /// <summary><c>sh:qualifiedMinCount</c></summary>
    public const string qualifiedMinCount = Namespace + "qualifiedMinCount";

    /// <summary><c>sh:targetSubjectsOf</c></summary>
    public const string targetSubjectsOf = Namespace + "targetSubjectsOf";

    /// <summary><c>sh:or</c></summary>
    public const string or = Namespace + "or";

    /// <summary><c>sh:and</c></summary>
    public const string and = Namespace + "and";

    /// <summary><c>sh:not</c></summary>
    public const string not = Namespace + "not";

    /// <summary><c>sh:xone</c></summary>
    public const string xone = Namespace + "xone";

    /// <summary><c>sh:flags</c></summary>
    public const string flags = Namespace + "flags";

    /// <summary><c>sh:deactivated</c></summary>
    public const string deactivated = Namespace + "deactivated";

    /// <summary><c>sh:severity</c></summary>
    public const string severity = Namespace + "severity";

    /// <summary><c>sh:PropertyGroup</c></summary>
    public const string PropertyGroup = Namespace + "PropertyGroup";

    /// <summary><c>sh:BlankNode</c></summary>
    public const string BlankNode = Namespace + "BlankNode";

    /// <summary><c>sh:IRI</c></summary>
    public const string IRI = Namespace + "IRI";

    /// <summary><c>sh:Literal</c></summary>
    public const string Literal = Namespace + "Literal";

    /// <summary><c>sh:BlankNodeOrIRI</c></summary>
    public const string BlankNodeOrIRI = Namespace + "BlankNodeOrIRI";

    /// <summary><c>sh:BlankNodeOrLiteral</c></summary>
    public const string BlankNodeOrLiteral = Namespace + "BlankNodeOrLiteral";

    /// <summary><c>sh:IRIOrLiteral</c></summary>
    public const string IRIOrLiteral = Namespace + "IRIOrLiteral";

    /// <summary><c>sh:nodeKind</c></summary>
    public const string nodeKind = Namespace + "nodeKind";

    /// <summary><c>sh:inList</c></summary>
    public const string inList = Namespace + "inList";

    /// <summary><c>sh:equals</c></summary>
    public const string equals = Namespace + "equals";

    /// <summary><c>sh:disjoint</c></summary>
    public const string disjoint = Namespace + "disjoint";

    /// <summary><c>sh:hasValue</c></summary>
    public const string hasValue = Namespace + "hasValue";

    /// <summary><c>sh:defaultValue</c></summary>
    public const string defaultValue = Namespace + "defaultValue";

    /// <summary><c>sh:order</c></summary>
    public const string order = Namespace + "order";

    /// <summary><c>sh:group</c></summary>
    public const string group = Namespace + "group";

    /// <summary><c>sh:closed</c></summary>
    public const string closed = Namespace + "closed";

    /// <summary><c>sh:ignoredProperties</c></summary>
    public const string ignoredProperties = Namespace + "ignoredProperties";

    /// <summary><c>sh:languageIn</c></summary>
    public const string languageIn = Namespace + "languageIn";

    /// <summary><c>sh:lessThan</c></summary>
    public const string lessThan = Namespace + "lessThan";

    /// <summary><c>sh:lessThanOrEquals</c></summary>
    public const string lessThanOrEquals = Namespace + "lessThanOrEquals";

    /// <summary><c>sh:maxExclusive</c></summary>
    public const string maxExclusive = Namespace + "maxExclusive";

    /// <summary><c>sh:maxInclusive</c></summary>
    public const string maxInclusive = Namespace + "maxInclusive";

    /// <summary><c>sh:maxLength</c></summary>
    public const string maxLength = Namespace + "maxLength";

    /// <summary><c>sh:minExclusive</c></summary>
    public const string minExclusive = Namespace + "minExclusive";

    /// <summary><c>sh:minInclusive</c></summary>
    public const string minInclusive = Namespace + "minInclusive";

    /// <summary><c>sh:minLength</c></summary>
    public const string minLength = Namespace + "minLength";

    /// <summary><c>sh:pattern</c></summary>
    public const string pattern = Namespace + "pattern";

    /// <summary><c>sh:uniqueLang</c></summary>
    public const string uniqueLang = Namespace + "uniqueLang";

    /// <summary><c>sh:ValidationReport</c></summary>
    public const string ValidationReport = Namespace + "ValidationReport";

    /// <summary><c>sh:conforms</c></summary>
    public const string conforms = Namespace + "conforms";

    /// <summary><c>sh:ValidationResult</c></summary>
    public const string ValidationResult = Namespace + "ValidationResult";

    /// <summary><c>sh:focusNode</c></summary>
    public const string focusNode = Namespace + "focusNode";

    /// <summary><c>sh:sourceShape</c></summary>
    public const string sourceShape = Namespace + "sourceShape";

    /// <summary><c>sh:resultSeverity</c></summary>
    public const string resultSeverity = Namespace + "resultSeverity";

    /// <summary><c>sh:resultPath</c></summary>
    public const string resultPath = Namespace + "resultPath";

    /// <summary><c>sh:value</c></summary>
    public const string value = Namespace + "value";

    /// <summary><c>sh:message</c></summary>
    public const string message = Namespace + "message";

    /// <summary><c>sh:resultMessage</c></summary>
    public const string resultMessage = Namespace + "resultMessage";

    /// <summary><c>sh:detail</c></summary>
    public const string detail = Namespace + "detail";

    /// <summary><c>sh:Violation</c></summary>
    public const string Violation = Namespace + "Violation";

    /// <summary><c>sh:sourceConstraintComponent</c></summary>
    public const string sourceConstraintComponent = Namespace + "sourceConstraintComponent";

    /// <summary><c>sh:ClassConstraintComponent</c></summary>
    public const string ClassConstraintComponent = Namespace + "ClassConstraintComponent";

    /// <summary><c>sh:NodeConstraintComponent</c></summary>
    public const string NodeConstraintComponent = Namespace + "NodeConstraintComponent";

    /// <summary><c>sh:DatatypeConstraintComponent</c></summary>
    public const string DatatypeConstraintComponent = Namespace + "DatatypeConstraintComponent";

    /// <summary><c>sh:MinLengthConstraintComponent</c></summary>
    public const string MinLengthConstraintComponent = Namespace + "MinLengthConstraintComponent";

    /// <summary><c>sh:MaxLengthConstraintComponent</c></summary>
    public const string MaxLengthConstraintComponent = Namespace + "MaxLengthConstraintComponent";

    /// <summary><c>sh:MinCountConstraintComponent</c></summary>
    public const string MinCountConstraintComponent = Namespace + "MinCountConstraintComponent";

    /// <summary><c>sh:MaxCountConstraintComponent</c></summary>
    public const string MaxCountConstraintComponent = Namespace + "MaxCountConstraintComponent";

    /// <summary><c>sh:MinInclusiveConstraintComponent</c></summary>
    public const string MinInclusiveConstraintComponent = Namespace + "MinInclusiveConstraintComponent";

    /// <summary><c>sh:MaxInclusiveConstraintComponent</c></summary>
    public const string MaxInclusiveConstraintComponent = Namespace + "MaxInclusiveConstraintComponent";

    /// <summary><c>sh:MinExclusiveConstraintComponent</c></summary>
    public const string MinExclusiveConstraintComponent = Namespace + "MinExclusiveConstraintComponent";

    /// <summary><c>sh:MaxExclusiveConstraintComponent</c></summary>
    public const string MaxExclusiveConstraintComponent = Namespace + "MaxExclusiveConstraintComponent";

    /// <summary><c>sh:PatternConstraintComponent</c></summary>
    public const string PatternConstraintComponent = Namespace + "PatternConstraintComponent";

    /// <summary><c>sh:InConstraintComponent</c></summary>
    public const string InConstraintComponent = Namespace + "InConstraintComponent";

    /// <summary><c>sh:NodeKindConstraintComponent</c></summary>
    public const string NodeKindConstraintComponent = Namespace + "NodeKindConstraintComponent";

    /// <summary><c>sh:ClosedConstraintComponent</c></summary>
    public const string ClosedConstraintComponent = Namespace + "ClosedConstraintComponent";

    /// <summary><c>sh:Warning</c></summary>
    public const string Warning = Namespace + "Warning";

    /// <summary><c>sh:Info</c></summary>
    public const string Info = Namespace + "Info";

    /// <summary><c>sh:AbstractResult</c></summary>
    public const string AbstractResult = Namespace + "AbstractResult";

    /// <summary><c>sh:result</c></summary>
    public const string result = Namespace + "result";

    /// <summary><c>sh:alternativePath</c></summary>
    public const string alternativePath = Namespace + "alternativePath";

    /// <summary><c>sh:inversePath</c></summary>
    public const string inversePath = Namespace + "inversePath";

    /// <summary><c>sh:zeroOrMorePath</c></summary>
    public const string zeroOrMorePath = Namespace + "zeroOrMorePath";

    /// <summary><c>sh:oneOrMorePath</c></summary>
    public const string oneOrMorePath = Namespace + "oneOrMorePath";

    /// <summary><c>sh:zeroOrOnePath</c></summary>
    public const string zeroOrOnePath = Namespace + "zeroOrOnePath";

    /// <summary>The IRI of a term by its local name.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}

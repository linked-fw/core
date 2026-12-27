package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of SHACL, the language shapes are stored in. */
public final class Shacl {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/ns/shacl#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/ns/shacl#";

    /** {@code sh:class}. */
    public static final String class_ = NAMESPACE + "class";

    /** {@code sh:datatype}. */
    public static final String datatype = NAMESPACE + "datatype";

    /** {@code sh:declare}. */
    public static final String declare = NAMESPACE + "declare";

    /** {@code sh:in}. */
    public static final String in = NAMESPACE + "in";

    /** {@code sh:maxCount}. */
    public static final String maxCount = NAMESPACE + "maxCount";

    /** {@code sh:minCount}. */
    public static final String minCount = NAMESPACE + "minCount";

    /** {@code sh:name}. */
    public static final String name = NAMESPACE + "name";

    /** {@code sh:description}. */
    public static final String description = NAMESPACE + "description";

    /** {@code sh:node}. */
    public static final String node = NAMESPACE + "node";

    /** {@code sh:NodeShape}. */
    public static final String NodeShape = NAMESPACE + "NodeShape";

    /** {@code sh:optional}. */
    public static final String optional = NAMESPACE + "optional";

    /** {@code sh:Parameter}. */
    public static final String Parameter = NAMESPACE + "Parameter";

    /** {@code sh:PrefixDeclaration}. */
    public static final String PrefixDeclaration = NAMESPACE + "PrefixDeclaration";

    /** {@code sh:path}. */
    public static final String path = NAMESPACE + "path";

    /** {@code sh:prefix}. */
    public static final String prefix = NAMESPACE + "prefix";

    /** {@code sh:property}. */
    public static final String property = NAMESPACE + "property";

    /** {@code sh:PropertyShape}. */
    public static final String PropertyShape = NAMESPACE + "PropertyShape";

    /** {@code sh:Shape}. */
    public static final String Shape = NAMESPACE + "Shape";

    /** {@code sh:targetClass}. */
    public static final String targetClass = NAMESPACE + "targetClass";

    /** {@code sh:targetNode}. */
    public static final String targetNode = NAMESPACE + "targetNode";

    /** {@code sh:targetObjectsOf}. */
    public static final String targetObjectsOf = NAMESPACE + "targetObjectsOf";

    /** {@code sh:qualifiedValueShape}. */
    public static final String qualifiedValueShape = NAMESPACE + "qualifiedValueShape";

    /** {@code sh:qualifiedMaxCount}. */
    public static final String qualifiedMaxCount = NAMESPACE + "qualifiedMaxCount";

    /** {@code sh:qualifiedMinCount}. */
    public static final String qualifiedMinCount = NAMESPACE + "qualifiedMinCount";

    /** {@code sh:targetSubjectsOf}. */
    public static final String targetSubjectsOf = NAMESPACE + "targetSubjectsOf";

    /** {@code sh:or}. */
    public static final String or = NAMESPACE + "or";

    /** {@code sh:and}. */
    public static final String and = NAMESPACE + "and";

    /** {@code sh:not}. */
    public static final String not = NAMESPACE + "not";

    /** {@code sh:xone}. */
    public static final String xone = NAMESPACE + "xone";

    /** {@code sh:flags}. */
    public static final String flags = NAMESPACE + "flags";

    /** {@code sh:deactivated}. */
    public static final String deactivated = NAMESPACE + "deactivated";

    /** {@code sh:severity}. */
    public static final String severity = NAMESPACE + "severity";

    /** {@code sh:PropertyGroup}. */
    public static final String PropertyGroup = NAMESPACE + "PropertyGroup";

    /** {@code sh:BlankNode}. */
    public static final String BlankNode = NAMESPACE + "BlankNode";

    /** {@code sh:IRI}. */
    public static final String IRI = NAMESPACE + "IRI";

    /** {@code sh:Literal}. */
    public static final String Literal = NAMESPACE + "Literal";

    /** {@code sh:BlankNodeOrIRI}. */
    public static final String BlankNodeOrIRI = NAMESPACE + "BlankNodeOrIRI";

    /** {@code sh:BlankNodeOrLiteral}. */
    public static final String BlankNodeOrLiteral = NAMESPACE + "BlankNodeOrLiteral";

    /** {@code sh:IRIOrLiteral}. */
    public static final String IRIOrLiteral = NAMESPACE + "IRIOrLiteral";

    /** {@code sh:nodeKind}. */
    public static final String nodeKind = NAMESPACE + "nodeKind";

    /** {@code sh:inList}. */
    public static final String inList = NAMESPACE + "inList";

    /** {@code sh:equals}. */
    public static final String equals = NAMESPACE + "equals";

    /** {@code sh:disjoint}. */
    public static final String disjoint = NAMESPACE + "disjoint";

    /** {@code sh:hasValue}. */
    public static final String hasValue = NAMESPACE + "hasValue";

    /** {@code sh:defaultValue}. */
    public static final String defaultValue = NAMESPACE + "defaultValue";

    /** {@code sh:order}. */
    public static final String order = NAMESPACE + "order";

    /** {@code sh:group}. */
    public static final String group = NAMESPACE + "group";

    /** {@code sh:closed}. */
    public static final String closed = NAMESPACE + "closed";

    /** {@code sh:ignoredProperties}. */
    public static final String ignoredProperties = NAMESPACE + "ignoredProperties";

    /** {@code sh:languageIn}. */
    public static final String languageIn = NAMESPACE + "languageIn";

    /** {@code sh:lessThan}. */
    public static final String lessThan = NAMESPACE + "lessThan";

    /** {@code sh:lessThanOrEquals}. */
    public static final String lessThanOrEquals = NAMESPACE + "lessThanOrEquals";

    /** {@code sh:maxExclusive}. */
    public static final String maxExclusive = NAMESPACE + "maxExclusive";

    /** {@code sh:maxInclusive}. */
    public static final String maxInclusive = NAMESPACE + "maxInclusive";

    /** {@code sh:maxLength}. */
    public static final String maxLength = NAMESPACE + "maxLength";

    /** {@code sh:minExclusive}. */
    public static final String minExclusive = NAMESPACE + "minExclusive";

    /** {@code sh:minInclusive}. */
    public static final String minInclusive = NAMESPACE + "minInclusive";

    /** {@code sh:minLength}. */
    public static final String minLength = NAMESPACE + "minLength";

    /** {@code sh:pattern}. */
    public static final String pattern = NAMESPACE + "pattern";

    /** {@code sh:uniqueLang}. */
    public static final String uniqueLang = NAMESPACE + "uniqueLang";

    /** {@code sh:ValidationReport}. */
    public static final String ValidationReport = NAMESPACE + "ValidationReport";

    /** {@code sh:conforms}. */
    public static final String conforms = NAMESPACE + "conforms";

    /** {@code sh:ValidationResult}. */
    public static final String ValidationResult = NAMESPACE + "ValidationResult";

    /** {@code sh:focusNode}. */
    public static final String focusNode = NAMESPACE + "focusNode";

    /** {@code sh:sourceShape}. */
    public static final String sourceShape = NAMESPACE + "sourceShape";

    /** {@code sh:resultSeverity}. */
    public static final String resultSeverity = NAMESPACE + "resultSeverity";

    /** {@code sh:resultPath}. */
    public static final String resultPath = NAMESPACE + "resultPath";

    /** {@code sh:value}. */
    public static final String value = NAMESPACE + "value";

    /** {@code sh:message}. */
    public static final String message = NAMESPACE + "message";

    /** {@code sh:resultMessage}. */
    public static final String resultMessage = NAMESPACE + "resultMessage";

    /** {@code sh:detail}. */
    public static final String detail = NAMESPACE + "detail";

    /** {@code sh:Violation}. */
    public static final String Violation = NAMESPACE + "Violation";

    /** {@code sh:sourceConstraintComponent}. */
    public static final String sourceConstraintComponent = NAMESPACE + "sourceConstraintComponent";

    /** {@code sh:ClassConstraintComponent}. */
    public static final String ClassConstraintComponent = NAMESPACE + "ClassConstraintComponent";

    /** {@code sh:NodeConstraintComponent}. */
    public static final String NodeConstraintComponent = NAMESPACE + "NodeConstraintComponent";

    /** {@code sh:DatatypeConstraintComponent}. */
    public static final String DatatypeConstraintComponent = NAMESPACE + "DatatypeConstraintComponent";

    /** {@code sh:MinLengthConstraintComponent}. */
    public static final String MinLengthConstraintComponent = NAMESPACE + "MinLengthConstraintComponent";

    /** {@code sh:MaxLengthConstraintComponent}. */
    public static final String MaxLengthConstraintComponent = NAMESPACE + "MaxLengthConstraintComponent";

    /** {@code sh:MinCountConstraintComponent}. */
    public static final String MinCountConstraintComponent = NAMESPACE + "MinCountConstraintComponent";

    /** {@code sh:MaxCountConstraintComponent}. */
    public static final String MaxCountConstraintComponent = NAMESPACE + "MaxCountConstraintComponent";

    /** {@code sh:MinInclusiveConstraintComponent}. */
    public static final String MinInclusiveConstraintComponent = NAMESPACE + "MinInclusiveConstraintComponent";

    /** {@code sh:MaxInclusiveConstraintComponent}. */
    public static final String MaxInclusiveConstraintComponent = NAMESPACE + "MaxInclusiveConstraintComponent";

    /** {@code sh:MinExclusiveConstraintComponent}. */
    public static final String MinExclusiveConstraintComponent = NAMESPACE + "MinExclusiveConstraintComponent";

    /** {@code sh:MaxExclusiveConstraintComponent}. */
    public static final String MaxExclusiveConstraintComponent = NAMESPACE + "MaxExclusiveConstraintComponent";

    /** {@code sh:PatternConstraintComponent}. */
    public static final String PatternConstraintComponent = NAMESPACE + "PatternConstraintComponent";

    /** {@code sh:InConstraintComponent}. */
    public static final String InConstraintComponent = NAMESPACE + "InConstraintComponent";

    /** {@code sh:NodeKindConstraintComponent}. */
    public static final String NodeKindConstraintComponent = NAMESPACE + "NodeKindConstraintComponent";

    /** {@code sh:ClosedConstraintComponent}. */
    public static final String ClosedConstraintComponent = NAMESPACE + "ClosedConstraintComponent";

    /** {@code sh:Warning}. */
    public static final String Warning = NAMESPACE + "Warning";

    /** {@code sh:Info}. */
    public static final String Info = NAMESPACE + "Info";

    /** {@code sh:AbstractResult}. */
    public static final String AbstractResult = NAMESPACE + "AbstractResult";

    /** {@code sh:result}. */
    public static final String result = NAMESPACE + "result";

    /** {@code sh:alternativePath}. */
    public static final String alternativePath = NAMESPACE + "alternativePath";

    /** {@code sh:inversePath}. */
    public static final String inversePath = NAMESPACE + "inversePath";

    /** {@code sh:zeroOrMorePath}. */
    public static final String zeroOrMorePath = NAMESPACE + "zeroOrMorePath";

    /** {@code sh:oneOrMorePath}. */
    public static final String oneOrMorePath = NAMESPACE + "oneOrMorePath";

    /** {@code sh:zeroOrOnePath}. */
    public static final String zeroOrOnePath = NAMESPACE + "zeroOrOnePath";

    private Shacl() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}

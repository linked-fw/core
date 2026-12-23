namespace Linked;

// The shapes of shapes: a shape class is stored as a node of the shape NodeShape. They are declared the way any shape is, and
// their properties are the RDF terms a sync and a Turtle file use.

/// <summary>A shape as stored data. <see cref="ShapeMetadata.ToNodeData"/> describes a shape class as one.</summary>
[Shape("http://www.w3.org/ns/shacl#NodeShape", Description =
    "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. " +
    "(schema, constraint, class validation)")]
public class NodeShape : Shape
{
    /// <summary>The properties the shape declares itself.</summary>
    [Property("http://www.w3.org/ns/shacl#property", Contains = true)]
    public IReadOnlyList<PropertyShape>? Properties { get; set; }

    /// <summary>What the shape describes.</summary>
    [Property("http://www.w3.org/2000/01/rdf-schema#comment")]
    public string? Description { get; set; }

    /// <summary>The type of the node.</summary>
    [Property("http://www.w3.org/1999/02/22-rdf-syntax-ns#type", ValueShape = typeof(Shape))]
    public Shape? Type { get; set; }

    /// <summary>The class whose instances the shape describes.</summary>
    [Property("http://www.w3.org/ns/shacl#targetClass", ValueShape = typeof(Shape))]
    public Shape? TargetClass { get; set; }

    /// <summary>Single nodes the shape describes.</summary>
    [Property("http://www.w3.org/ns/shacl#targetNode", ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetNode { get; set; }

    /// <summary>The shapes this one extends.</summary>
    [Property("https://linked.cm/ont/core/isExtending")]
    public IReadOnlyList<NodeShape>? Extends { get; set; }

    /// <summary>Whether undeclared properties make a node invalid.</summary>
    [Property("http://www.w3.org/ns/shacl#closed")]
    public bool? Closed { get; set; }

    /// <summary>The properties a closed shape allows besides its own.</summary>
    [Property("http://www.w3.org/ns/shacl#ignoredProperties", List = true)]
    public IReadOnlyList<Shape>? IgnoredProperties { get; set; }

    /// <summary>Whether the nodes exist only as part of another node.</summary>
    [Property("https://linked.cm/ont/core/dependent")]
    public bool? Dependent { get; set; }

    /// <summary>Whether the shape shares its target class on purpose.</summary>
    [Property("https://linked.cm/ont/core/sharedTargetClass")]
    public bool? SharedTargetClass { get; set; }

    /// <summary>The properties whose values the shape describes.</summary>
    [Property("http://www.w3.org/ns/shacl#targetObjectsOf", ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetObjectsOf { get; set; }

    /// <summary>Whether a sync made the shape from another one.</summary>
    [Property("https://linked.cm/ont/core/generated")]
    public bool? Generated { get; set; }

    /// <summary>The shapes a sync made from this one.</summary>
    [Property("https://linked.cm/ont/core/generatedShape", Contains = true)]
    public IReadOnlyList<NodeShape>? GeneratedShapes { get; set; }

    /// <summary>The hash of what the last sync wrote.</summary>
    [Property("https://linked.cm/ont/core/shapeHash", Datatype = Xsd.String)]
    public string? ShapeHash { get; set; }

    /// <summary>The class every node must be an instance of.</summary>
    [Property("http://www.w3.org/ns/shacl#class", ValueShape = typeof(Shape))]
    public Shape? Class { get; set; }

    /// <summary>The list of shapes of which a node must have at least one.</summary>
    [Property("http://www.w3.org/ns/shacl#or", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? OrShapes { get; set; }

    /// <summary>A name for people.</summary>
    [Property("http://www.w3.org/ns/shacl#name")]
    public string? Name { get; set; }

    /// <summary>The properties whose subjects the shape describes.</summary>
    [Property("http://www.w3.org/ns/shacl#targetSubjectsOf", ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetSubjectsOf { get; set; }

    /// <summary>Whether nothing about the shape is checked.</summary>
    [Property("http://www.w3.org/ns/shacl#deactivated")]
    public bool? Deactivated { get; set; }

    /// <summary>What to say about a node that is invalid.</summary>
    [Property("http://www.w3.org/ns/shacl#message")]
    public IReadOnlyList<string>? Message { get; set; }

    /// <summary>How bad an invalid node is.</summary>
    [Property("http://www.w3.org/ns/shacl#severity", ValueShape = typeof(Shape))]
    public Shape? Severity { get; set; }

    /// <summary>The list of shapes a node must all have.</summary>
    [Property("http://www.w3.org/ns/shacl#and", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? AndShapes { get; set; }

    /// <summary>The list of shapes of which a node must have exactly one.</summary>
    [Property("http://www.w3.org/ns/shacl#xone", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? XoneShapes { get; set; }

    /// <summary>A shape no node may have.</summary>
    [Property("http://www.w3.org/ns/shacl#not")]
    public NodeShape? NotShape { get; set; }
}

/// <summary>A property of a shape as stored data.</summary>
[Shape("http://www.w3.org/ns/shacl#PropertyShape", Description =
    "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). " +
    "(validation rule, property constraint)")]
public class PropertyShape : Shape
{
    /// <summary>The path from the node to the values: a predicate, or a <see cref="PathNode"/> or <see cref="PathList"/>.</summary>
    [Property("http://www.w3.org/ns/shacl#path", NodeKind = Linked.NodeKind.BlankNodeOrIri)]
    public Shape? Path { get; set; }

    /// <summary>The shape of the values.</summary>
    [Property("http://www.w3.org/ns/shacl#node")]
    public NodeShape? ValueShape { get; set; }

    /// <summary>The kind of the values.</summary>
    [Property("http://www.w3.org/ns/shacl#nodeKind", ValueShape = typeof(Shape))]
    public Shape? NodeKind { get; set; }

    /// <summary>The datatype of the values.</summary>
    [Property("http://www.w3.org/ns/shacl#datatype", ValueShape = typeof(Shape))]
    public Shape? Datatype { get; set; }

    /// <summary>The most values.</summary>
    [Property("http://www.w3.org/ns/shacl#maxCount")]
    public int? MaxCount { get; set; }

    /// <summary>The fewest values.</summary>
    [Property("http://www.w3.org/ns/shacl#minCount")]
    public int? MinCount { get; set; }

    /// <summary>A name for people.</summary>
    [Property("http://www.w3.org/ns/shacl#name")]
    public string? Name { get; set; }

    /// <summary>What the property means.</summary>
    [Property("http://www.w3.org/ns/shacl#description")]
    public string? Description { get; set; }

    /// <summary>The class of the values.</summary>
    [Property("http://www.w3.org/ns/shacl#class", ValueShape = typeof(Shape))]
    public Shape? Class { get; set; }

    /// <summary>The allowed values.</summary>
    [Property("http://www.w3.org/ns/shacl#in", List = true)]
    public IReadOnlyList<object>? In { get; set; }

    /// <summary>A property with the same values.</summary>
    [Property("http://www.w3.org/ns/shacl#equals", ValueShape = typeof(Shape))]
    public Shape? EqualsConstraint { get; set; }

    /// <summary>A property that shares no value with this one.</summary>
    [Property("http://www.w3.org/ns/shacl#disjoint", ValueShape = typeof(Shape))]
    public Shape? Disjoint { get; set; }

    /// <summary>A property whose values are all greater.</summary>
    [Property("http://www.w3.org/ns/shacl#lessThan", ValueShape = typeof(Shape))]
    public Shape? LessThan { get; set; }

    /// <summary>A property whose values are all greater or equal.</summary>
    [Property("http://www.w3.org/ns/shacl#lessThanOrEquals", ValueShape = typeof(Shape))]
    public Shape? LessThanOrEquals { get; set; }

    /// <summary>A value every node must have.</summary>
    [Property("http://www.w3.org/ns/shacl#hasValue")]
    public object? HasValue { get; set; }

    /// <summary>The value a form starts with.</summary>
    [Property("http://www.w3.org/ns/shacl#defaultValue")]
    public object? DefaultValue { get; set; }

    /// <summary>The lowest value allowed.</summary>
    [Property("http://www.w3.org/ns/shacl#minInclusive", NodeKind = Linked.NodeKind.Literal)]
    public object? MinInclusive { get; set; }

    /// <summary>The highest value allowed.</summary>
    [Property("http://www.w3.org/ns/shacl#maxInclusive", NodeKind = Linked.NodeKind.Literal)]
    public object? MaxInclusive { get; set; }

    /// <summary>The value every other is above.</summary>
    [Property("http://www.w3.org/ns/shacl#minExclusive", NodeKind = Linked.NodeKind.Literal)]
    public object? MinExclusive { get; set; }

    /// <summary>The value every other is below.</summary>
    [Property("http://www.w3.org/ns/shacl#maxExclusive", NodeKind = Linked.NodeKind.Literal)]
    public object? MaxExclusive { get; set; }

    /// <summary>The fewest characters.</summary>
    [Property("http://www.w3.org/ns/shacl#minLength")]
    public int? MinLength { get; set; }

    /// <summary>The most characters.</summary>
    [Property("http://www.w3.org/ns/shacl#maxLength")]
    public int? MaxLength { get; set; }

    /// <summary>The source of a JavaScript regular expression.</summary>
    [Property("http://www.w3.org/ns/shacl#pattern", Datatype = Xsd.String)]
    public string? Pattern { get; set; }

    /// <summary>The place among the other properties.</summary>
    [Property("http://www.w3.org/ns/shacl#order")]
    public int? Order { get; set; }

    /// <summary>The group the property is shown in.</summary>
    [Property("http://www.w3.org/ns/shacl#group")]
    public PropertyGroup? Group { get; set; }

    /// <summary>How important the property is to show, 1 first.</summary>
    [Property("https://linked.cm/ont/core/displayRank")]
    public int? DisplayRank { get; set; }

    /// <summary>Whether generated views leave the property out.</summary>
    [Property("https://linked.cm/ont/core/displayHidden")]
    public bool? DisplayHidden { get; set; }

    /// <summary>Whether the node owns the values.</summary>
    [Property("https://linked.cm/ont/core/contains")]
    public bool? Contains { get; set; }

    /// <summary>A shape that a limited number of the values have.</summary>
    [Property("http://www.w3.org/ns/shacl#qualifiedValueShape", NodeKind = Linked.NodeKind.BlankNodeOrIri)]
    public NodeShape? QualifiedValueShape { get; set; }

    /// <summary>The most values with that shape.</summary>
    [Property("http://www.w3.org/ns/shacl#qualifiedMaxCount")]
    public int? QualifiedMaxCount { get; set; }

    /// <summary>Whether nothing about the property is checked.</summary>
    [Property("http://www.w3.org/ns/shacl#deactivated")]
    public bool? Deactivated { get; set; }

    /// <summary>What to say about a value that is invalid.</summary>
    [Property("http://www.w3.org/ns/shacl#message")]
    public IReadOnlyList<string>? Message { get; set; }

    /// <summary>How bad an invalid value is.</summary>
    [Property("http://www.w3.org/ns/shacl#severity", ValueShape = typeof(Shape))]
    public Shape? Severity { get; set; }

    /// <summary>The flags of the pattern.</summary>
    [Property("http://www.w3.org/ns/shacl#flags", Datatype = Xsd.String)]
    public string? Flags { get; set; }

    /// <summary>The list of languages a string may carry.</summary>
    [Property("http://www.w3.org/ns/shacl#languageIn", Contains = true)]
    public List? LanguageIn { get; set; }

    /// <summary>Whether there is at most one value per language.</summary>
    [Property("http://www.w3.org/ns/shacl#uniqueLang")]
    public bool? UniqueLang { get; set; }

    /// <summary>The fewest values with the shape <see cref="QualifiedValueShape"/>.</summary>
    [Property("http://www.w3.org/ns/shacl#qualifiedMinCount")]
    public int? QualifiedMinCount { get; set; }

    /// <summary>The properties of the values.</summary>
    [Property("http://www.w3.org/ns/shacl#property", Contains = true)]
    public IReadOnlyList<PropertyShape>? Properties { get; set; }
}

/// <summary>A path of a property that is more than a predicate or a sequence. It has one of its properties.</summary>
[Shape("https://linked.cm/ont/core/PathNode")]
public class PathNode : Shape
{
    /// <summary>The path to follow backwards.</summary>
    [Property("http://www.w3.org/ns/shacl#inversePath", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? InversePath { get; set; }

    /// <summary>The paths of which any will do.</summary>
    [Property("http://www.w3.org/ns/shacl#alternativePath", NodeKind = NodeKind.BlankNodeOrIri, Contains = true)]
    public PathList? AlternativePath { get; set; }

    /// <summary>The path to follow any number of times.</summary>
    [Property("http://www.w3.org/ns/shacl#zeroOrMorePath", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? ZeroOrMorePath { get; set; }

    /// <summary>The path to follow at least once.</summary>
    [Property("http://www.w3.org/ns/shacl#oneOrMorePath", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? OneOrMorePath { get; set; }

    /// <summary>The path to follow at most once.</summary>
    [Property("http://www.w3.org/ns/shacl#zeroOrOnePath", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? ZeroOrOnePath { get; set; }
}

/// <summary>A cell of the list of steps of a path.</summary>
[Shape("http://www.w3.org/1999/02/22-rdf-syntax-ns#List", SharedTargetClass = true)]
public class PathList : Shape
{
    /// <summary>The step: a predicate or another path.</summary>
    [Property("http://www.w3.org/1999/02/22-rdf-syntax-ns#first", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? First { get; set; }

    /// <summary>The next cell, or <c>rdf:nil</c>.</summary>
    [Property("http://www.w3.org/1999/02/22-rdf-syntax-ns#rest", NodeKind = NodeKind.BlankNodeOrIri, Contains = true)]
    public PathList? Rest { get; set; }
}

/// <summary>A group of properties that are shown together.</summary>
[Shape("http://www.w3.org/ns/shacl#PropertyGroup", Description =
    "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. " +
    "(form section, grouping)")]
public class PropertyGroup : Shape
{
    /// <summary>What the properties have in common.</summary>
    [Property("http://www.w3.org/2000/01/rdf-schema#comment")]
    public string? Description { get; set; }

    /// <summary>The place among the other groups.</summary>
    [Property("http://www.w3.org/ns/shacl#order")]
    public decimal? Order { get; set; }
}

/// <summary>The record of an ontology sync into the default graph.</summary>
[Shape("https://linked.cm/ont/core/OntologySync", Description =
    "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)")]
public class OntologySync : Shape
{
    /// <summary>The hash.</summary>
    [Property("https://linked.cm/ont/core/ontologyHash", Datatype = Xsd.String)]
    public string? OntologyHash { get; set; }
}

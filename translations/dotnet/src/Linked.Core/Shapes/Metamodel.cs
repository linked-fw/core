using Linked.Ontologies;

namespace Linked;

// The shapes of shapes: a shape class is stored as a node of the shape NodeShape. They are declared the way any shape is, and
// their properties are the RDF terms a sync and a Turtle file use.

/// <summary>A shape as stored data. <see cref="ShapeMetadata.ToNodeData"/> describes a shape class as one.</summary>
[Shape(Shacl.NodeShape, Description =
    "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. " +
    "(schema, constraint, class validation)")]
public class NodeShape : Shape
{
    /// <summary>The properties the shape declares itself.</summary>
    [Property(Shacl.property, Contains = true)]
    public IReadOnlyList<PropertyShape>? Properties { get; set; }

    /// <summary>What the shape describes.</summary>
    [Property(Rdfs.comment)]
    public string? Description { get; set; }

    /// <summary>The type of the node.</summary>
    [Property(Rdf.type, ValueShape = typeof(Shape))]
    public Shape? Type { get; set; }

    /// <summary>The class whose instances the shape describes.</summary>
    [Property(Shacl.targetClass, ValueShape = typeof(Shape))]
    public Shape? TargetClass { get; set; }

    /// <summary>Single nodes the shape describes.</summary>
    [Property(Shacl.targetNode, ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetNode { get; set; }

    /// <summary>The shapes this one extends.</summary>
    [Property(LinkedCore.isExtending)]
    public IReadOnlyList<NodeShape>? Extends { get; set; }

    /// <summary>Whether undeclared properties make a node invalid.</summary>
    [Property(Shacl.closed)]
    public bool? Closed { get; set; }

    /// <summary>The properties a closed shape allows besides its own.</summary>
    [Property(Shacl.ignoredProperties, List = true)]
    public IReadOnlyList<Shape>? IgnoredProperties { get; set; }

    /// <summary>Whether the nodes exist only as part of another node.</summary>
    [Property(LinkedCore.dependent)]
    public bool? Dependent { get; set; }

    /// <summary>Whether the shape shares its target class on purpose.</summary>
    [Property(LinkedCore.sharedTargetClass)]
    public bool? SharedTargetClass { get; set; }

    /// <summary>The properties whose values the shape describes.</summary>
    [Property(Shacl.targetObjectsOf, ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetObjectsOf { get; set; }

    /// <summary>Whether a sync made the shape from another one.</summary>
    [Property(LinkedCore.generated)]
    public bool? Generated { get; set; }

    /// <summary>The shapes a sync made from this one.</summary>
    [Property(LinkedCore.generatedShape, Contains = true)]
    public IReadOnlyList<NodeShape>? GeneratedShapes { get; set; }

    /// <summary>The hash of what the last sync wrote.</summary>
    [Property(LinkedCore.shapeHash, Datatype = Xsd.string_)]
    public string? ShapeHash { get; set; }

    /// <summary>The class every node must be an instance of.</summary>
    [Property(Shacl.class_, ValueShape = typeof(Shape))]
    public Shape? Class { get; set; }

    /// <summary>The list of shapes of which a node must have at least one.</summary>
    [Property(Shacl.or, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? OrShapes { get; set; }

    /// <summary>A name for people.</summary>
    [Property(Shacl.name)]
    public string? Name { get; set; }

    /// <summary>The properties whose subjects the shape describes.</summary>
    [Property(Shacl.targetSubjectsOf, ValueShape = typeof(Shape))]
    public IReadOnlyList<Shape>? TargetSubjectsOf { get; set; }

    /// <summary>Whether nothing about the shape is checked.</summary>
    [Property(Shacl.deactivated)]
    public bool? Deactivated { get; set; }

    /// <summary>What to say about a node that is invalid.</summary>
    [Property(Shacl.message)]
    public IReadOnlyList<string>? Message { get; set; }

    /// <summary>How bad an invalid node is.</summary>
    [Property(Shacl.severity, ValueShape = typeof(Shape))]
    public Shape? Severity { get; set; }

    /// <summary>The list of shapes a node must all have.</summary>
    [Property(Shacl.and, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? AndShapes { get; set; }

    /// <summary>The list of shapes of which a node must have exactly one.</summary>
    [Property(Shacl.xone, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? XoneShapes { get; set; }

    /// <summary>A shape no node may have.</summary>
    [Property(Shacl.not)]
    public NodeShape? NotShape { get; set; }
}

/// <summary>A property of a shape as stored data.</summary>
[Shape(Shacl.PropertyShape, Description =
    "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). " +
    "(validation rule, property constraint)")]
public class PropertyShape : Shape
{
    /// <summary>The path from the node to the values: a predicate, or a <see cref="PathNode"/> or <see cref="PathList"/>.</summary>
    [Property(Shacl.path, NodeKind = Linked.NodeKind.BlankNodeOrIri)]
    public Shape? Path { get; set; }

    /// <summary>The shape of the values.</summary>
    [Property(Shacl.node)]
    public NodeShape? ValueShape { get; set; }

    /// <summary>The kind of the values.</summary>
    [Property(Shacl.nodeKind, ValueShape = typeof(Shape))]
    public Shape? NodeKind { get; set; }

    /// <summary>The datatype of the values.</summary>
    [Property(Shacl.datatype, ValueShape = typeof(Shape))]
    public Shape? Datatype { get; set; }

    /// <summary>The most values.</summary>
    [Property(Shacl.maxCount)]
    public int? MaxCount { get; set; }

    /// <summary>The fewest values.</summary>
    [Property(Shacl.minCount)]
    public int? MinCount { get; set; }

    /// <summary>A name for people.</summary>
    [Property(Shacl.name)]
    public string? Name { get; set; }

    /// <summary>What the property means.</summary>
    [Property(Shacl.description)]
    public string? Description { get; set; }

    /// <summary>The class of the values.</summary>
    [Property(Shacl.class_, ValueShape = typeof(Shape))]
    public Shape? Class { get; set; }

    /// <summary>The allowed values.</summary>
    [Property(Shacl.in_, List = true)]
    public IReadOnlyList<object>? In { get; set; }

    /// <summary>A property with the same values.</summary>
    [Property(Shacl.equals, ValueShape = typeof(Shape))]
    public Shape? EqualsConstraint { get; set; }

    /// <summary>A property that shares no value with this one.</summary>
    [Property(Shacl.disjoint, ValueShape = typeof(Shape))]
    public Shape? Disjoint { get; set; }

    /// <summary>A property whose values are all greater.</summary>
    [Property(Shacl.lessThan, ValueShape = typeof(Shape))]
    public Shape? LessThan { get; set; }

    /// <summary>A property whose values are all greater or equal.</summary>
    [Property(Shacl.lessThanOrEquals, ValueShape = typeof(Shape))]
    public Shape? LessThanOrEquals { get; set; }

    /// <summary>A value every node must have.</summary>
    [Property(Shacl.hasValue)]
    public object? HasValue { get; set; }

    /// <summary>The value a form starts with.</summary>
    [Property(Shacl.defaultValue)]
    public object? DefaultValue { get; set; }

    /// <summary>The lowest value allowed.</summary>
    [Property(Shacl.minInclusive, NodeKind = Linked.NodeKind.Literal)]
    public object? MinInclusive { get; set; }

    /// <summary>The highest value allowed.</summary>
    [Property(Shacl.maxInclusive, NodeKind = Linked.NodeKind.Literal)]
    public object? MaxInclusive { get; set; }

    /// <summary>The value every other is above.</summary>
    [Property(Shacl.minExclusive, NodeKind = Linked.NodeKind.Literal)]
    public object? MinExclusive { get; set; }

    /// <summary>The value every other is below.</summary>
    [Property(Shacl.maxExclusive, NodeKind = Linked.NodeKind.Literal)]
    public object? MaxExclusive { get; set; }

    /// <summary>The fewest characters.</summary>
    [Property(Shacl.minLength)]
    public int? MinLength { get; set; }

    /// <summary>The most characters.</summary>
    [Property(Shacl.maxLength)]
    public int? MaxLength { get; set; }

    /// <summary>The source of a JavaScript regular expression.</summary>
    [Property(Shacl.pattern, Datatype = Xsd.string_)]
    public string? Pattern { get; set; }

    /// <summary>The place among the other properties.</summary>
    [Property(Shacl.order)]
    public int? Order { get; set; }

    /// <summary>The group the property is shown in.</summary>
    [Property(Shacl.group)]
    public PropertyGroup? Group { get; set; }

    /// <summary>How important the property is to show, 1 first.</summary>
    [Property(LinkedCore.displayRank)]
    public int? DisplayRank { get; set; }

    /// <summary>Whether generated views leave the property out.</summary>
    [Property(LinkedCore.displayHidden)]
    public bool? DisplayHidden { get; set; }

    /// <summary>Whether the node owns the values.</summary>
    [Property(LinkedCore.contains)]
    public bool? Contains { get; set; }

    /// <summary>A shape that a limited number of the values have.</summary>
    [Property(Shacl.qualifiedValueShape, NodeKind = Linked.NodeKind.BlankNodeOrIri)]
    public NodeShape? QualifiedValueShape { get; set; }

    /// <summary>The most values with that shape.</summary>
    [Property(Shacl.qualifiedMaxCount)]
    public int? QualifiedMaxCount { get; set; }

    /// <summary>Whether nothing about the property is checked.</summary>
    [Property(Shacl.deactivated)]
    public bool? Deactivated { get; set; }

    /// <summary>What to say about a value that is invalid.</summary>
    [Property(Shacl.message)]
    public IReadOnlyList<string>? Message { get; set; }

    /// <summary>How bad an invalid value is.</summary>
    [Property(Shacl.severity, ValueShape = typeof(Shape))]
    public Shape? Severity { get; set; }

    /// <summary>The flags of the pattern.</summary>
    [Property(Shacl.flags, Datatype = Xsd.string_)]
    public string? Flags { get; set; }

    /// <summary>The list of languages a string may carry.</summary>
    [Property(Shacl.languageIn, Contains = true)]
    public List? LanguageIn { get; set; }

    /// <summary>Whether there is at most one value per language.</summary>
    [Property(Shacl.uniqueLang)]
    public bool? UniqueLang { get; set; }

    /// <summary>The fewest values with the shape <see cref="QualifiedValueShape"/>.</summary>
    [Property(Shacl.qualifiedMinCount)]
    public int? QualifiedMinCount { get; set; }

    /// <summary>The properties of the values.</summary>
    [Property(Shacl.property, Contains = true)]
    public IReadOnlyList<PropertyShape>? Properties { get; set; }
}

/// <summary>A path of a property that is more than a predicate or a sequence. It has one of its properties.</summary>
[Shape(LinkedCore.PathNode)]
public class PathNode : Shape
{
    /// <summary>The path to follow backwards.</summary>
    [Property(Shacl.inversePath, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? InversePath { get; set; }

    /// <summary>The paths of which any will do.</summary>
    [Property(Shacl.alternativePath, NodeKind = NodeKind.BlankNodeOrIri, Contains = true)]
    public PathList? AlternativePath { get; set; }

    /// <summary>The path to follow any number of times.</summary>
    [Property(Shacl.zeroOrMorePath, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? ZeroOrMorePath { get; set; }

    /// <summary>The path to follow at least once.</summary>
    [Property(Shacl.oneOrMorePath, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? OneOrMorePath { get; set; }

    /// <summary>The path to follow at most once.</summary>
    [Property(Shacl.zeroOrOnePath, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? ZeroOrOnePath { get; set; }
}

/// <summary>A cell of the list of steps of a path.</summary>
[Shape(Rdf.List, SharedTargetClass = true)]
public class PathList : Shape
{
    /// <summary>The step: a predicate or another path.</summary>
    [Property(Rdf.first, NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? First { get; set; }

    /// <summary>The next cell, or <c>rdf:nil</c>.</summary>
    [Property(Rdf.rest, NodeKind = NodeKind.BlankNodeOrIri, Contains = true)]
    public PathList? Rest { get; set; }
}

/// <summary>A group of properties that are shown together.</summary>
[Shape(Shacl.PropertyGroup, Description =
    "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. " +
    "(form section, grouping)")]
public class PropertyGroup : Shape
{
    /// <summary>What the properties have in common.</summary>
    [Property(Rdfs.comment)]
    public string? Description { get; set; }

    /// <summary>The place among the other groups.</summary>
    [Property(Shacl.order)]
    public decimal? Order { get; set; }
}

/// <summary>The record of an ontology sync into the default graph.</summary>
[Shape(LinkedCore.OntologySync, Description =
    "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)")]
public class OntologySync : Shape
{
    /// <summary>The hash.</summary>
    [Property(LinkedCore.ontologyHash, Datatype = Xsd.string_)]
    public string? OntologyHash { get; set; }
}

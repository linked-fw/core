using Linked.Ontologies;

namespace Linked;

/// <summary>What the library knows about a shape class: the SHACL node shape its declaration stands for.</summary>
public sealed class ShapeMetadata
{
    private readonly Dictionary<string, PropertyMetadata> _byLabel;

    internal ShapeMetadata(ShapeIdentity identity, ShapeMetadata? parent, IReadOnlyList<PropertyMetadata> properties)
        : this(parent, properties)
    {
        Type = identity.Type;
        Id = identity.Id;
        Name = identity.Name;
        Package = identity.Package;
        TargetClass = identity.TargetClass;
        Description = ShapeReader.TextOrNull(identity.Attribute.Description);
        Closed = identity.Attribute.GivenClosed;
        IgnoredProperties = identity.Attribute.IgnoredProperties ?? [];
        Dependent = identity.Attribute.Dependent;
        SharedTargetClass = identity.Attribute.SharedTargetClass;
    }

    /// <summary>A shape that is data, and has no class.</summary>
    internal ShapeMetadata(ShapeCatalog catalog, string id, ShapeMetadata parent, IReadOnlyList<PropertyMetadata> properties)
        : this(parent, properties)
    {
        Catalog = catalog;
        Type = typeof(Shape);
        Id = id;
        Name = id;
        Package = "";
    }

    private ShapeMetadata(ShapeMetadata? parent, IReadOnlyList<PropertyMetadata> properties)
    {
        (Type, Id, Name, Package) = (typeof(Shape), "", "", "");
        Parent = parent;
        Properties = properties;
        AllProperties = parent is null
            ? properties
            : [.. properties, .. parent.AllProperties.Where(p => properties.All(own => own.Label != p.Label))];
        _byLabel = AllProperties.ToDictionary(p => p.Label, StringComparer.Ordinal);
    }

    /// <summary>The C# class. A shape of a <see cref="ShapeCatalog"/> has none, and has <see cref="Shape"/> here.</summary>
    public Type Type { get; private init; }

    /// <summary>The catalog that holds the shape; null for a shape with a class.</summary>
    public ShapeCatalog? Catalog { get; }

    /// <summary>The IRI of the shape.</summary>
    public string Id { get; private init; }

    /// <summary>The name of the shape. With a class it is the last part of the IRI.</summary>
    public string Name { get; internal init; }

    /// <summary>The name of the package the shape belongs to; empty for a shape of a catalog, which does not say.</summary>
    public string Package { get; private init; }

    /// <summary>The IRI of the class the shape describes.</summary>
    public string? TargetClass { get; internal init; }

    /// <summary>What the shape describes.</summary>
    public string? Description { get; internal init; }

    /// <summary>Whether undeclared properties make a node invalid; null when the shape does not say.</summary>
    public bool? Closed { get; internal init; }

    /// <summary>The IRIs a closed shape allows besides its own.</summary>
    public IReadOnlyList<string> IgnoredProperties { get; internal init; } = [];

    /// <summary>Whether the nodes exist only as part of another node.</summary>
    public bool Dependent { get; internal init; }

    /// <summary>Whether the shape shares its target class on purpose.</summary>
    public bool SharedTargetClass { get; internal init; }

    /// <summary>The shape of the base class; <see cref="Shape"/> itself has none.</summary>
    public ShapeMetadata? Parent { get; }

    /// <summary>The IRI a shape of a catalog says it extends. The catalog may not hold that one, and then <see cref="Parent"/> is not it.</summary>
    internal string? Extends { get; init; }

    /// <summary>The shapes this one extends, the nearest first; the last is <see cref="Shape"/>.</summary>
    public IReadOnlyList<ShapeMetadata> SuperShapes => Parent is null ? [] : [Parent, .. Parent.SuperShapes];

    /// <summary>The properties the class declares itself, in declaration order.</summary>
    public IReadOnlyList<PropertyMetadata> Properties { get; }

    /// <summary>Every property, one per label: its own first, then those it inherits.</summary>
    public IReadOnlyList<PropertyMetadata> AllProperties { get; }

    /// <summary>The property with this label, or null. <c>$type</c>, the types of a node, is found on every shape.</summary>
    public PropertyMetadata? Find(string label) =>
        label == PropertyMetadata.TypesLabel ? PropertyMetadata.Types : _byLabel.GetValueOrDefault(label);

    /// <summary>Whether this shape extends the other one, directly or not. No shape extends itself.</summary>
    public bool IsSubShapeOf(ShapeMetadata other)
    {
        ArgumentNullException.ThrowIfNull(other);
        return this != other && IsOrExtends(other);
    }

    /// <summary>
    /// The shape as data: what a sync stores, as a node of the shape <see cref="NodeShape"/>. The constraints that give each
    /// owned node one owner are in it, under <c>generatedShapes</c>.
    /// </summary>
    /// <exception cref="ShapeException">The path of a property has no form in SHACL, or the shape is one of a catalog.</exception>
    public NodeData ToNodeData() => Catalog is null
        ? ShapeData.Of(this)
        : throw new ShapeException($"{Name} is a shape of {Catalog}, which keeps only what queries need. Store the data it was read from.");

    /// <summary>Whether this is <see cref="Shape"/> itself.</summary>
    internal bool IsRoot => Parent is null;

    internal bool IsOrExtends(ShapeMetadata other)
    {
        for (var shape = this; shape is not null; shape = shape.Parent)
        {
            if (shape == other)
            {
                return true;
            }
        }

        return false;
    }

    /// <inheritdoc/>
    public override string ToString() => Name;
}

/// <summary>What the library knows about one property: the SHACL property shape its declaration stands for.</summary>
public sealed record PropertyMetadata
{
    internal const string TypesLabel = "$type";

    /// <summary>The types of a node: readable on every shape, declared by none.</summary>
    internal static readonly PropertyMetadata Types = new()
    {
        Id = "https://linked.cm/shape/core/Shape.$type",
        Label = TypesLabel,
        Path = PropertyPath.Parse(Rdf.type),
        NodeKind = NodeKind.Iri,
    };

    /// <summary>A relation nobody declares, from any node to all nodes of a shape: <c>match(Article)</c> (SPEC section 3).</summary>
    internal static PropertyMetadata Match(ShapeMetadata shape) => new()
    {
        Id = "https://linked.cm/shape/core/Shape.$match/" + shape.Id,
        Label = $"match({shape.Name})",
        Path = Types.Path,
        NodeKind = NodeKind.Iri,
        ValueShapeType = shape.Type,
        IsMatch = true,
    };

    internal PropertyMetadata()
    {
    }

    /// <summary>Whether it stands for the nodes of a shape, and for no property.</summary>
    internal bool IsMatch { get; init; }

    /// <summary>The IRI of the property shape: the shape that declares it, a dot and the label.</summary>
    public string Id { get; internal init; } = "";

    /// <summary>The name of the property in queries and JSON.</summary>
    public string Label { get; internal init; } = "";

    /// <summary>The path from the node to the values.</summary>
    public required PropertyPath Path { get; init; }

    /// <summary>A name for people.</summary>
    public string? Name { get; internal init; }

    /// <summary>What the property means.</summary>
    public string? Description { get; internal init; }

    /// <summary>The fewest values.</summary>
    public int? MinCount { get; internal init; }

    /// <summary>The most values.</summary>
    public int? MaxCount { get; internal init; }

    /// <summary>The kind of the values.</summary>
    public NodeKind NodeKind { get; internal init; }

    /// <summary>The IRI of the datatype.</summary>
    public string? Datatype { get; internal init; }

    /// <summary>The IRI of the class of the values.</summary>
    public string? Class { get; internal init; }

    /// <summary>The IRI of the shape of the values.</summary>
    public string? ValueShape => ValueShapeType is null ? CatalogValueShape : Shapes.IriOf(ValueShapeType);

    /// <summary>The class of the shape of the values; null for a property of a shape of a catalog.</summary>
    public Type? ValueShapeType { get; internal init; }

    /// <summary>The IRI of the shape of the values, in the <see cref="Catalog"/>.</summary>
    internal string? CatalogValueShape { get; init; }

    /// <summary>The catalog of the shape that declares the property.</summary>
    internal ShapeCatalog? Catalog { get; init; }

    /// <summary>The shape of the values. Null when the property names none, or one its catalog does not hold.</summary>
    internal ShapeMetadata? ValueShapeMetadata =>
        ValueShapeType is not null ? Shapes.Get(ValueShapeType)
        : CatalogValueShape is not null ? Catalog!.Find(CatalogValueShape)
        : null;

    /// <summary>Whether the node owns the values.</summary>
    public bool Contains { get; internal init; }

    /// <summary>Whether the value is one ordered list.</summary>
    public bool List { get; internal init; }

    /// <summary>The kind of the members of a list.</summary>
    public NodeKind ListMemberKind { get; internal init; }

    /// <summary>The allowed values: strings, numbers and booleans, or <see cref="NodeId"/>s.</summary>
    public IReadOnlyList<object>? In { get; internal init; }

    /// <summary>The value a form starts with: a string, number, boolean, <see cref="DateTime"/> or <see cref="NodeId"/>.</summary>
    public object? DefaultValue { get; internal init; }

    /// <summary>A value every node must have.</summary>
    public object? HasValue { get; internal init; }

    /// <summary>The IRI of a property with the same values.</summary>
    public string? EqualTo { get; internal init; }

    /// <summary>The IRI of a property that shares no value with this one.</summary>
    public string? Disjoint { get; internal init; }

    /// <summary>The IRI of a property whose values are all greater.</summary>
    public string? LessThan { get; internal init; }

    /// <summary>The IRI of a property whose values are all greater or equal.</summary>
    public string? LessThanOrEquals { get; internal init; }

    /// <summary>The regular expression of strings, in JavaScript's syntax.</summary>
    public string? Pattern { get; internal init; }

    /// <summary>The flags of the pattern.</summary>
    public string? PatternFlags { get; internal init; }

    /// <summary>The languages a text may be in; null when the property does not say.</summary>
    public IReadOnlyList<string>? LanguageIn { get; internal init; }

    /// <summary>Whether a node has at most one text in each language; null when the property does not say.</summary>
    public bool? UniqueLang { get; internal init; }

    /// <summary>The fewest characters.</summary>
    public int? MinLength { get; internal init; }

    /// <summary>The most characters.</summary>
    public int? MaxLength { get; internal init; }

    /// <summary>The lowest number allowed.</summary>
    public double? MinInclusive { get; internal init; }

    /// <summary>The highest number allowed.</summary>
    public double? MaxInclusive { get; internal init; }

    /// <summary>The number every value is above.</summary>
    public double? MinExclusive { get; internal init; }

    /// <summary>The number every value is below.</summary>
    public double? MaxExclusive { get; internal init; }

    /// <summary>The place among the other properties.</summary>
    public int? Order { get; internal init; }

    /// <summary>The IRI of the group.</summary>
    public string? Group { get; internal init; }

    /// <summary>How important the property is to show, 1 first.</summary>
    public int? DisplayRank { get; internal init; }

    /// <summary>Whether generated views leave the property out; null when the property does not say.</summary>
    public bool? DisplayHidden { get; internal init; }

    /// <summary>Whether nothing about the property is checked; null when the property does not say.</summary>
    public bool? Deactivated { get; internal init; }

    /// <summary>The path the values are sorted by.</summary>
    public PropertyPath? SortBy { get; internal init; }

    /// <summary>The C# property; the two every node has are none.</summary>
    internal System.Reflection.PropertyInfo? Member { get; init; }

    /// <summary>Whether the C# type promises a value, as <c>string</c> does and <c>string?</c> does not.</summary>
    internal bool MustHaveValue { get; init; }

    /// <summary>Whether a node may have several values.</summary>
    internal bool IsMany => MaxCount is not 1;

    /// <summary>Whether the values are nodes a query can go through.</summary>
    internal bool IsRelation => !List && (ValueShape is not null || Class is not null
        || NodeKind is NodeKind.Iri or NodeKind.BlankNode or NodeKind.BlankNodeOrIri);

    /// <summary>Whether the values can be nodes although the property is not only for them.</summary>
    internal bool HoldsNodes => !List && !IsRelation && Datatype is null && NodeKind is NodeKind.Any or NodeKind.IriOrLiteral or NodeKind.BlankNodeOrLiteral;

    /// <summary>The IRI of the shape that declares the property.</summary>
    internal string DeclaringShape => Id[..Id.LastIndexOf('.')];

    /// <inheritdoc/>
    public override string ToString() => Label;
}

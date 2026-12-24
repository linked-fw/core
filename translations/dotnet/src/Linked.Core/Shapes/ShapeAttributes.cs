using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Names the package the shapes of an assembly belong to. The package name gives the IRIs of its shapes:
/// <c>@acme/field-notes</c> publishes <c>https://linked.cm/shape/field-notes/Article</c>.
/// </summary>
/// <remarks>
/// An assembly usually is one package. When it holds several, each shape says which one is its own with
/// <see cref="ShapeAttribute.Package"/>.
/// </remarks>
[AttributeUsage(AttributeTargets.Assembly, AllowMultiple = true)]
public sealed class LinkedPackageAttribute(string name) : Attribute
{
    /// <summary>The package name, scope included (<c>@acme/field-notes</c>).</summary>
    public string Name { get; } = name;

    /// <summary>The root of the package's IRIs, ending in a slash. <c>https://linked.cm/</c> unless given.</summary>
    public string? BaseUri { get; set; }
}

/// <summary>Makes a class a shape: a typed view on the nodes of one class.</summary>
[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public sealed class ShapeAttribute : Attribute
{
    private bool? _closed;

    /// <summary>A shape without a class of its own: it takes the target class of its base shape, if any.</summary>
    public ShapeAttribute()
    {
    }

    /// <summary>A shape for the instances of a class.</summary>
    /// <param name="targetClass">The IRI of the class.</param>
    public ShapeAttribute(string targetClass) => TargetClass = targetClass;

    /// <summary>The IRI of the class whose instances the shape describes.</summary>
    public string? TargetClass { get; }

    /// <summary>The name of the shape in its IRI. The class name unless given.</summary>
    public string? Name { get; set; }

    /// <summary>The package of the shape, one of those the assembly names. Needed only when it names several.</summary>
    public string? Package { get; set; }

    /// <summary>What the shape describes.</summary>
    public string? Description { get; set; }

    /// <summary>Nodes with properties the shape does not declare are invalid.</summary>
    public bool Closed { get => _closed ?? false; set => _closed = value; }

    /// <summary>The IRIs of properties a closed shape allows without declaring them.</summary>
    public string[]? IgnoredProperties { get; set; }

    /// <summary>The nodes exist only as part of another node.</summary>
    public bool Dependent { get; set; }

    /// <summary>The shape shares its target class with another shape on purpose.</summary>
    public bool SharedTargetClass { get; set; }

    internal bool? GivenClosed => _closed;
}

/// <summary>
/// Makes a C# property a property of the shape. Its type says the rest: a single value or a list, required or
/// not, a relation or a literal, and which datatype. The options below override or add to that.
/// </summary>
/// <remarks>
/// <list type="bullet">
/// <item><c>string?</c>, <c>int?</c>, <c>Person?</c>: at most one value; <c>string</c>, <c>int</c>, <c>Person</c>: exactly one.</item>
/// <item><c>IReadOnlyList&lt;T&gt;</c>: any number of values.</item>
/// <item>A shape class: a relation whose values have that shape. Plain <see cref="Shape"/>: a relation that names none.</item>
/// <item><c>int</c>, <c>long</c> and the other whole numbers → <c>xsd:integer</c>, <c>double</c> and <c>float</c> → <c>xsd:double</c>,
/// <c>decimal</c>, <c>bool</c>, <c>DateTime(Offset)</c> → <c>xsd:dateTime</c>, <c>DateOnly</c> → <c>xsd:date</c>, <c>TimeOnly</c> →
/// <c>xsd:time</c>. A <c>string</c> has none, so it may carry a language: say <c>Datatype = Xsd.string_</c> to fix it.</item>
/// <item><c>object</c>: nodes and literals.</item>
/// </list>
/// </remarks>
/// <param name="path">
/// The IRI or prefixed name of the predicate, or a SPARQL property path: <c>"foaf:knows/foaf:name"</c>,
/// <c>"^ex:parent"</c>, <c>"ex:next+"</c>, <c>"&lt;https://example.org/a&gt;|ex:b"</c>.
/// </param>
[AttributeUsage(AttributeTargets.Property)]
public sealed class PropertyAttribute(string path) : Attribute
{
    private int? _minCount;
    private int? _maxCount;
    private int? _minLength;
    private int? _maxLength;
    private int? _order;
    private int? _displayRank;
    private double? _minInclusive;
    private double? _maxInclusive;
    private double? _minExclusive;
    private double? _maxExclusive;
    private bool? _required;
    private bool? _contains;
    private bool? _deactivated;
    private bool? _uniqueLang;
    private bool? _displayHidden;

    /// <summary>The path of the property.</summary>
    public string Path { get; } = path;

    /// <summary>The name of the property in queries and JSON. The C# name in camel case unless given.</summary>
    public string? Label { get; set; }

    /// <summary>A name for people.</summary>
    public string? Name { get; set; }

    /// <summary>What the property means.</summary>
    public string? Description { get; set; }

    /// <summary>The datatype IRI of the literals, one of <see cref="Xsd"/> or another. From the C# type unless given.</summary>
    public string? Datatype { get; set; }

    /// <summary>The kind of the values. From the C# type unless given.</summary>
    public NodeKind NodeKind { get; set; }

    /// <summary>The IRI of the class the values are instances of.</summary>
    public string? Class { get; set; }

    /// <summary>The shape of the values, when the C# type does not say it.</summary>
    public Type? ValueShape { get; set; }

    /// <summary>The fewest values a node may have.</summary>
    public int MinCount { get => _minCount ?? 0; set => _minCount = value; }

    /// <summary>
    /// A node must have a value: the same as <c>MinCount = 1</c>. A type that cannot be null says it by itself, so this is for lists and
    /// for <c>string?</c>. <c>false</c> says that a node may go without, whatever the type.
    /// </summary>
    public bool Required { get => _required ?? false; set => _required = value; }

    /// <summary>The most values a node may have.</summary>
    public int MaxCount { get => _maxCount ?? 0; set => _maxCount = value; }

    /// <summary>The node owns the values: they are deleted with it.</summary>
    public bool Contains { get => _contains ?? false; set => _contains = value; }

    /// <summary>The value is one ordered list, read and written whole.</summary>
    public bool List { get; set; }

    /// <summary>
    /// The allowed values: literals, or the IRIs of nodes for a relation. A node among literals is written <c>Node.Iri + "https://…"</c>.
    /// </summary>
    public object[]? In { get; set; }

    /// <summary>
    /// The value a form starts with: a literal, or the IRI of a node for a relation. A date is written as text,
    /// <c>"2024-02-29"</c> or <c>"2024-02-29T10:00:00Z"</c>.
    /// </summary>
    public object? DefaultValue { get; set; }

    /// <summary>A value every node must have: a literal, or the IRI of a node for a relation.</summary>
    public object? HasValue { get; set; }

    /// <summary>The IRI of a property with the same values.</summary>
    public string? EqualTo { get; set; }

    /// <summary>The IRI of a property that shares no value with this one.</summary>
    public string? Disjoint { get; set; }

    /// <summary>The IRI of a property whose values are all greater.</summary>
    public string? LessThan { get; set; }

    /// <summary>The IRI of a property whose values are all greater or equal.</summary>
    public string? LessThanOrEquals { get; set; }

    /// <summary>A regular expression, in JavaScript's syntax, that every string must match somewhere.</summary>
    public string? Pattern { get; set; }

    /// <summary>
    /// The flags of <see cref="Pattern"/>: any of <c>i</c> (upper and lower case are the same), <c>m</c> (<c>^</c> and <c>$</c> match at
    /// each line), <c>s</c> (a dot matches the end of a line too) and <c>u</c> (whole Unicode characters). Stored shapes keep the first three.
    /// </summary>
    public string? PatternFlags { get; set; }

    /// <summary>
    /// The languages a text may be in, such as <c>["nl", "en-GB"]</c>. Stored with the shape for the server; this library sends texts
    /// without a language and does not check it.
    /// </summary>
    public string[]? LanguageIn { get; set; }

    /// <summary>A node has at most one text in each language. Stored with the shape for the server, not checked here.</summary>
    public bool UniqueLang { get => _uniqueLang ?? false; set => _uniqueLang = value; }

    /// <summary>The fewest characters of a string.</summary>
    public int MinLength { get => _minLength ?? 0; set => _minLength = value; }

    /// <summary>The most characters of a string.</summary>
    public int MaxLength { get => _maxLength ?? 0; set => _maxLength = value; }

    /// <summary>The lowest number allowed.</summary>
    public double MinInclusive { get => _minInclusive ?? 0; set => _minInclusive = value; }

    /// <summary>The highest number allowed.</summary>
    public double MaxInclusive { get => _maxInclusive ?? 0; set => _maxInclusive = value; }

    /// <summary>The number every value must be above.</summary>
    public double MinExclusive { get => _minExclusive ?? 0; set => _minExclusive = value; }

    /// <summary>The number every value must be below.</summary>
    public double MaxExclusive { get => _maxExclusive ?? 0; set => _maxExclusive = value; }

    /// <summary>The place of the property among the others.</summary>
    public int Order { get => _order ?? 0; set => _order = value; }

    /// <summary>The IRI of the group the property is shown in.</summary>
    public string? Group { get; set; }

    /// <summary>How important the property is to show, 1 first.</summary>
    public int DisplayRank { get => _displayRank ?? 0; set => _displayRank = value; }

    /// <summary>Leave the property out of generated views.</summary>
    public bool DisplayHidden { get => _displayHidden ?? false; set => _displayHidden = value; }

    /// <summary>The property is declared, but nothing about it is checked.</summary>
    public bool Deactivated { get => _deactivated ?? false; set => _deactivated = value; }

    /// <summary>The path the values are sorted by.</summary>
    public string? SortBy { get; set; }

    // An attribute argument cannot be nullable, so "not given" is read here.
    internal int? GivenMinCount => _minCount;

    internal bool? GivenRequired => _required;

    internal int? GivenMaxCount => _maxCount;

    internal int? GivenMinLength => _minLength;

    internal int? GivenMaxLength => _maxLength;

    internal double? GivenMinInclusive => _minInclusive;

    internal double? GivenMaxInclusive => _maxInclusive;

    internal double? GivenMinExclusive => _minExclusive;

    internal double? GivenMaxExclusive => _maxExclusive;

    internal int? GivenOrder => _order;

    internal int? GivenDisplayRank => _displayRank;

    internal bool? GivenContains => _contains;

    internal bool? GivenDeactivated => _deactivated;

    internal bool? GivenUniqueLang => _uniqueLang;

    internal bool? GivenDisplayHidden => _displayHidden;
}

/// <summary>On a property that hides an inherited one: instances of this shape may not have it.</summary>
/// <remarks>It has a maximum of 0 values then: queries can still name it, and data that gives it a value is refused.</remarks>
[AttributeUsage(AttributeTargets.Property)]
public sealed class DisallowedAttribute : Attribute;

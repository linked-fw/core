namespace Linked.Tests.Fixtures;

// The shapes that only the shapes layer of the contract uses.

[Shape(Package = Packages.FieldNotes)]
public class SubTopic : Topic
{
    [Property(Ns.Field + "scope")]
    public string? Scope { get; set; }
}

[Shape(Ns.Field + "Trail", Package = Packages.FieldNotes)]
public class IndexCard : Shape
{
    [Property(Ns.Field + "heading")]
    public string? Heading { get; set; }
}

[Shape(Ns.Field + "Trail", Package = Packages.FieldNotes)]
public class Trail : Shape
{
    [Property(Ns.Field + "iri")]
    public string? Iri { get; set; }

    [Property("field:prefixed")]
    public string? Prefixed { get; set; }

    [Property("field:a/field:b")]
    public IReadOnlyList<string> Sequence { get; set; } = [];

    [Property($"<{Ns.Field}a>/<{Ns.Field}b>/<{Ns.Field}c>")]
    public IReadOnlyList<string> SequenceList { get; set; } = [];

    [Property("field:a|field:b/field:c")]
    public IReadOnlyList<string> Alternative { get; set; } = [];

    [Property("^field:next")]
    public IReadOnlyList<Trail> Previous { get; set; } = [];

    [Property("field:next*")]
    public IReadOnlyList<Trail> ZeroOrMore { get; set; } = [];

    [Property("field:next+")]
    public IReadOnlyList<Trail> OneOrMore { get; set; } = [];

    [Property("field:next?")]
    public IReadOnlyList<Trail> ZeroOrOne { get; set; } = [];

    [Property($"(field:a|^field:b)/<{Ns.Field}c>+")]
    public IReadOnlyList<string> Grouped { get; set; } = [];

    [Property($"^<{Ns.Field}a>|(<{Ns.Field}b>/<{Ns.Field}c>)?")]
    public IReadOnlyList<string> Structured { get; set; } = [];

    [Property($"(<{Ns.Field}single>)", EqualTo = Ns.Field + "iri")]
    public IReadOnlyList<string> Single { get; set; } = [];

    [Property($"<{Ns.Field}stage>/<{Ns.Field}stop>", Contains = true)]
    public IReadOnlyList<Trail> Stops { get; set; } = [];
}

[Shape(Ns.Field + "Specimen", Package = Packages.FieldNotes, Description = "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉")]
public class Specimen : Shape
{
    [Property(Ns.Field + "amount", MinInclusive = -0.5, MaxExclusive = 1e21, DefaultValue = 1e-7)]
    public IReadOnlyList<decimal> Amount { get; set; } = [];

    [Property(Ns.Field + "level", In = [3, 1, 2.5], HasValue = 3)]
    public IReadOnlyList<int> Levels { get; set; } = [];

    [Property(Ns.Field + "active", DefaultValue = false, HasValue = true)]
    public bool? Active { get; set; }

    [Property(Ns.Field + "seenOn", DefaultValue = "2024-02-29")]
    public DateOnly? SeenOn { get; set; }

    [Property(Ns.Field + "opensAt", DefaultValue = "09:30:00")]
    public TimeOnly? OpensAt { get; set; }

    [Property(Ns.Field + "mark", In = ["b", "a", "b", "", Node.Iri + Ns.Field + "Mark", true])]
    public IReadOnlyList<string> Marks { get; set; } = [];

    [Property(Ns.Field + "code", Pattern = @"^\d+/""[\\w]""$", Order = 0, DisplayRank = 2, DisplayHidden = false)]
    public IReadOnlyList<string> Code { get; set; } = [];

    [Property(Ns.Field + "habitat", NodeKind = NodeKind.BlankNode, Class = Ns.Field + "Habitat", MinCount = 0)]
    public IReadOnlyList<Shape> Habitats { get; set; } = [];

    [Property(Ns.Field + "a/b", HasValue = Ns.Field + "ends-with.", DefaultValue = Ns.Field)]
    public IReadOnlyList<Shape> Awkward { get; set; } = [];
}

[Shape(Package = Packages.Inventory)]
public class Crate : Shape
{
    [Property(Ns.Field + "lid", Contains = true)]
    public IReadOnlyList<Crate> Lids { get; set; } = [];
}

/// <summary>Has the IRI of a shape a sync generates.</summary>
[Shape(Ns.Field + "Clash", Name = "Section.subsections.singleOwner", Package = Packages.FieldNotes)]
public class Clash : Shape;

[Shape(Ns.Field + "Patterns", Package = Packages.FieldNotes)]
public class Patterns : Shape
{
    [Property(Ns.Field + "slash", Pattern = "^a/b$")]
    public IReadOnlyList<string> Slash { get; set; } = [];

    [Property(Ns.Field + "slashEscaped", Pattern = @"^a\/b$")]
    public IReadOnlyList<string> SlashEscaped { get; set; } = [];

    [Property(Ns.Field + "slashInClass", Pattern = @"[[/\]/]/\[/")]
    public IReadOnlyList<string> SlashInClass { get; set; } = [];

    [Property(Ns.Field + "lineEnds", Pattern = "a\nb\r[\n]\u2028\u2029\t")]
    public IReadOnlyList<string> LineEnds { get; set; } = [];

    [Property(Ns.Field + "lineEndEscaped", Pattern = "a\\\nb\\\\\n")]
    public IReadOnlyList<string> LineEndEscaped { get; set; } = [];

    [Property(Ns.Field + "empty", Pattern = "")]
    public IReadOnlyList<string> Empty { get; set; } = [];
}

[Shape(Ns.Field + "Unsealed", Package = Packages.FieldNotes)]
public class Unsealed : Shape
{
    [Property(Ns.Field + "stated", MaxCount = 3)]
    public IReadOnlyList<string> Stated { get; set; } = [];

    [Property(Ns.Field + "unlimited")]
    public IReadOnlyList<string> Unlimited { get; set; } = [];

    [Property(Ns.Field + "listed", List = true)]
    public IReadOnlyList<string> Listed { get; set; } = [];

    [Property(Ns.Field + "narrowed", MaxCount = 2)]
    public IReadOnlyList<string> Narrowed { get; set; } = [];
}

[Shape(Ns.Field + "HalfSealed", Package = Packages.FieldNotes)]
public class HalfSealed : Unsealed
{
    [Property(Ns.Field + "narrowed", MaxLength = 9)]
    public new IReadOnlyList<string> Narrowed { get; set; } = [];
}

[Shape(Ns.Field + "Sealed", Package = Packages.FieldNotes)]
public class Sealed : HalfSealed
{
    [Disallowed]
    public new IReadOnlyList<string> Stated { get; set; } = [];

    [Disallowed]
    public new IReadOnlyList<string> Unlimited { get; set; } = [];

    [Disallowed]
    public new IReadOnlyList<string> Listed { get; set; } = [];

    [Disallowed]
    public new IReadOnlyList<string> Narrowed { get; set; } = [];
}

[Shape(Ns.Field + "Restated", Package = Packages.FieldNotes)]
public class Restated : Unsealed
{
    [Property(Ns.Field + "unlimited", MaxCount = 5)]
    public new IReadOnlyList<string> Unlimited { get; set; } = [];
}

[Shape(Ns.Field + "Translated", Package = Packages.FieldNotes)]
public class Translated : Shape
{
    [Property(Ns.Field + "title", LanguageIn = ["nl", "en-GB"], UniqueLang = true)]
    public IReadOnlyList<string> Title { get; set; } = [];

    /// <summary><c>sh:flags</c> holds <c>i</c>, <c>m</c> and <c>s</c> only, in this order.</summary>
    [Property(Ns.Field + "code", Pattern = "^a.b$", PatternFlags = "sgmi")]
    public IReadOnlyList<string> Code { get; set; } = [];
}

[Shape(Ns.Field + "Resealed", Package = Packages.FieldNotes)]
public class Resealed : Restated
{
    [Disallowed]
    public new IReadOnlyList<string> Unlimited { get; set; } = [];
}

[Shape(Ns.Field + "Reopened", Package = Packages.FieldNotes)]
public class Reopened : Sealed
{
    [Property(Ns.Field + "stated", MaxLength = 4)]
    public new IReadOnlyList<string> Stated { get; set; } = [];
}

[Shape(Ns.Field + "Dormant", Package = Packages.FieldNotes)]
public class Dormant : Shape
{
    [Property(Ns.Field + "idle", MinCount = 1, HasValue = "x", EqualTo = Ns.Field + "note", MaxLength = 9, Deactivated = true)]
    public IReadOnlyList<string> Idle { get; set; } = [];
}

/// <summary>A required property that is not in use can be disallowed.</summary>
[Shape(Ns.Field + "Awake", Package = Packages.FieldNotes)]
public class Awake : Dormant
{
    [Disallowed]
    public new IReadOnlyList<string> Idle { get; set; } = [];
}

[Shape(Ns.Field + "Blank", Package = Packages.FieldNotes, Description = "")]
public class Blank : Shape
{
    [Property(Ns.Field + "defaults", DefaultValue = "")]
    public IReadOnlyList<string> Defaults { get; set; } = [];

    [Property(Ns.Field + "has", HasValue = "")]
    public IReadOnlyList<string> Has { get; set; } = [];

    [Property(Ns.Field + "texts", Name = "", Description = "")]
    public IReadOnlyList<string> Texts { get; set; } = [];
}

/// <summary>Shapes that are no classes.</summary>
internal static class GivenAsData
{
    private const string Shacl = "http://www.w3.org/ns/shacl#";
    private const string Iri = "https://linked.cm/shape/field-notes/Extended";
    private const string SparseIri = "https://linked.cm/shape/field-notes/Sparse";

    public static NodeData Extended => new(Iri)
    {
        { "targetClass", Node.Ref(Ns.Field + "Extended") },
        { "extends", Shape("Entry") },
        { "dependent", true },
        { "sharedTargetClass", true },
        { "closed", false },
        { "name", "Extended entry" },
        { "targetSubjectsOf", new[] { Node.Ref(Ns.Field + "extends"), Node.Ref(Ns.Field + "code") } },
        { "deactivated", false },
        { "message", new[] { "Not an extended entry", "Zie de \"regels\"" } },
        { "severity", Node.Ref(Shacl + "Warning") },
        { "andShapes", Node.List([Shape("Topic"), Shape("Entry")], Iri + ".and") },
        { "xoneShapes", Node.List([Shape("Section")], Iri + ".xone") },
        { "notShape", Shape("Route") },
        {
            "properties", new[]
            {
                new NodeData(Iri + ".summary")
                {
                    { "path", Node.Ref(Ns.Field + "summary") },
                    { "label", "summary" },
                    { "nodeKind", Node.Ref(Shacl + "Literal") },
                    { "minCount", 0 },
                    { "pattern", @"^\S" },
                    { "flags", "i" },
                    { "languageIn", Node.List(["nl", "en-GB"], Iri + ".summary.languageIn") },
                    { "uniqueLang", true },
                    { "qualifiedMinCount", 1 },
                    { "deactivated", true },
                    { "message", new[] { "No summary" } },
                    { "severity", Node.Ref(Shacl + "Info") },
                    { "properties", new[] { Shape("Entry.code") } },
                },
                new NodeData(Iri + ".nothing")
                {
                    { "path", Node.Ref(Ns.Field + "nothing") },
                    { "label", "nothing" },
                    { "in", Array.Empty<object>() },
                    { "languageIn", Node.List([]) },
                },
            }
        },
    };

    /// <summary>Empty texts, empty lists, false marks and noughts.</summary>
    public static NodeData Sparse => new(SparseIri)
    {
        { "description", "" },
        { "targetClass", Node.Ref(Ns.Field + "Sparse") },
        { "dependent", false },
        { "sharedTargetClass", false },
        { "closed", false },
        { "ignoredProperties", Array.Empty<object>() },
        { "name", "" },
        { "targetSubjectsOf", Array.Empty<object>() },
        { "deactivated", false },
        { "message", Array.Empty<string>() },
        { "andShapes", Node.List([]) },
        { "xoneShapes", Node.List([]) },
        {
            "properties", new[]
            {
                new NodeData(SparseIri + ".texts")
                {
                    { "label", "texts" },
                    { "path", Node.Ref(Ns.Field + "texts") },
                    { "name", "" },
                    { "description", "" },
                    { "defaultValue", "" },
                    { "hasValue", "" },
                    { "pattern", "" },
                    { "flags", "" },
                    { "in", new[] { "" } },
                    { "languageIn", Node.List([""], SparseIri + ".texts.languageIn") },
                    { "message", new[] { "" } },
                },
                new NodeData(SparseIri + ".lists")
                {
                    { "label", "lists" },
                    { "path", Node.Ref(Ns.Field + "lists") },
                    { "in", Array.Empty<object>() },
                    { "languageIn", Node.List([]) },
                    { "message", Array.Empty<string>() },
                    { "properties", Array.Empty<object>() },
                },
                new NodeData(SparseIri + ".marks")
                {
                    { "label", "marks" },
                    { "path", Node.Ref(Ns.Field + "marks") },
                    { "displayHidden", false },
                    { "contains", false },
                    { "uniqueLang", false },
                    { "deactivated", false },
                    { "defaultValue", false },
                    { "hasValue", false },
                },
                new NodeData(SparseIri + ".counts")
                {
                    { "label", "counts" },
                    { "path", Node.Ref(Ns.Field + "counts") },
                    { "minCount", 0 },
                    { "maxCount", 0 },
                    { "order", 0 },
                    { "displayRank", 0 },
                    { "minLength", 0 },
                    { "maxLength", 0 },
                    { "minInclusive", 0 },
                    { "maxInclusive", 0 },
                    { "qualifiedMinCount", 0 },
                    { "defaultValue", 0 },
                },
            }
        },
    };

    private static Shape Shape(string name) => Node.Ref("https://linked.cm/shape/field-notes/" + name);
}

using System.Text.RegularExpressions;
namespace Linked.Tests.Fixtures;

public enum ArticleStatus
{
    Draft,
    Published,
    Archived,
}

[Shape(Ns.Field + "Topic", Package = Packages.FieldNotes, Description = "A subject a note is about.")]
public class Topic : Shape
{
    [Property(Ns.Field + "topicName")]
    public string? Name { get; set; }

    [Property(Ns.Field + "broader")]
    public IReadOnlyList<Topic> Broader { get; set; } = [];
}

[Shape(Ns.Field + "Section", Package = Packages.FieldNotes, Dependent = true)]
public class Section : Shape
{
    [Property(Ns.Field + "heading", Datatype = Xsd.string_)]
    public string Heading { get; set; } = "";

    [Property(Ns.Field + "position")]
    public int? Position { get; set; }

    [Property(Ns.Field + "subsection", Contains = true)]
    public IReadOnlyList<Section> Subsections { get; set; } = [];
}

[Shape(Ns.Field + "Entry", Package = Packages.FieldNotes, Description = "Anything with a code.", SharedTargetClass = true)]
public class Entry : Shape
{
    [Property("field:code", Name = "Code", Description = "The code printed on the label.", Datatype = Xsd.string_,
        MinLength = 4, MaxLength = 12, Pattern = @"^[a-z]{2}-\d+$", PatternFlags = "i",
        Order = 1, Group = Ns.Field + "IdentityGroup", DisplayRank = 1)]
    public string Code { get; set; } = "";

    [Property(Ns.Field + "createdAt", DisplayHidden = true)]
    public DateTime? CreatedAt { get; set; }

    [Property(Ns.Field + "remark", Deactivated = true)]
    public IReadOnlyList<string> Remarks { get; set; } = [];

    [Property(Ns.Field + "legacyId")]
    public string? LegacyId { get; set; }
}

[Shape(Ns.Field + "Article", Package = Packages.FieldNotes, Closed = true, IgnoredProperties = [Ns.Field + "importedFrom"])]
public class Article : Entry
{
    [Property(Ns.Field + "title", Datatype = Xsd.string_, MinLength = 1)]
    public string Title { get; set; } = "";

    [Property(Ns.Field + "status", DefaultValue = "draft")]
    public ArticleStatus? Status { get; set; }

    [Property(Ns.Field + "rating", MinInclusive = 0, MaxInclusive = 5)]
    public decimal? Rating { get; set; }

    [Property(Ns.Field + "wordCount", MinExclusive = 0, MaxExclusive = 1_000_000)]
    public int? WordCount { get; set; }

    [Property(Ns.Field + "tag", Disjoint = Ns.Field + "title")]
    public IReadOnlyList<string> Tags { get; set; } = [];

    [Property(Ns.Field + "published")]
    public bool? Published { get; set; }

    [Property(Ns.Field + "publishedOn", LessThan = Ns.Field + "expiresAt", LessThanOrEquals = Ns.Field + "updatedAt")]
    public DateOnly? PublishedOn { get; set; }

    [Property(Ns.Field + "updatedAt")]
    public DateTime? UpdatedAt { get; set; }

    [Property(Ns.Field + "embargo")]
    public TimeOnly? Embargo { get; set; }

    [Property(Ns.Field + "author")]
    public Person? Author { get; set; }

    [Property(Ns.Field + "section", Contains = true, SortBy = Ns.Field + "position")]
    public IReadOnlyList<Section> Sections { get; set; } = [];

    [Property(Ns.Field + "related")]
    public IReadOnlyList<Article> Related { get; set; } = [];

    [Property(Ns.Field + "topic", Class = Ns.Field + "Topic")]
    public IReadOnlyList<Shape> Topics { get; set; } = [];

    [Property(Ns.Field + "mainTopic", Class = Ns.Field + "Topic")]
    public Shape? MainTopic { get; set; }

    [Property(Ns.Field + "license", In = [Ns.Field + "CC0", Ns.Field + "CC-BY"])]
    public Shape? License { get; set; }

    [Property(Ns.Field + "publisher", HasValue = Ns.Field + "FieldPress")]
    public Shape? Publisher { get; set; }

    [Property(Ns.Field + "source", NodeKind = NodeKind.IriOrLiteral)]
    public IReadOnlyList<object> Sources { get; set; } = [];

    [Property(Ns.Field + "location", NodeKind = NodeKind.BlankNodeOrIri)]
    public Shape? Location { get; set; }

    [Property(Ns.Field + "extra")]
    public IReadOnlyList<object> Extra { get; set; } = [];

    [Property(Ns.Field + "keyword", List = true)]
    public IReadOnlyList<string>? Keywords { get; set; }

    [Property(Ns.Field + "contributor", List = true)]
    public IReadOnlyList<Shape>? Contributors { get; set; }

    [Property(Ns.Field + "reference", List = true)]
    public IReadOnlyList<object>? References { get; set; }
}

[Shape(Ns.Field + "PressRelease", Name = "PressRelease", Package = Packages.FieldNotes)]
public class PressReleaseShape : Article
{
    [Property(Ns.Field + "title", MaxLength = 80)]
    public new string Title { get; set; } = "";

    [Property(Ns.Field + "contact", Datatype = Xsd.string_, MinCount = 1, MaxCount = 3)]
    public IReadOnlyList<string> Contacts { get; set; } = [];

    [Disallowed]
    public new string? LegacyId { get; set; }
}

/// <summary>Patterns that other engines read in another way, and properties without a type.</summary>
[Shape(Ns.Field + "Notice", Package = Packages.FieldNotes)]
public class Notice : Shape
{
    [Property(Ns.Field + "blank", Pattern = @"^\s$")]
    public string? Blank { get; set; }

    [Property(Ns.Field + "digits", Pattern = @"^\d+$")]
    public string? Digits { get; set; }

    [Property(Ns.Field + "word", Pattern = @"^\w+$")]
    public string? Word { get; set; }

    [Property(Ns.Field + "unit", Pattern = "^.$")]
    public string? Unit { get; set; }

    [Property(Ns.Field + "point", Pattern = "^.$", PatternFlags = "u")]
    public string? Point { get; set; }

    [Property(Ns.Field + "dashed", Pattern = @"^[\d-x]+$")]
    public string? Dashed { get; set; }

    [Property(Ns.Field + "letter", Pattern = "^[ks]$", PatternFlags = "i")]
    public string? Letter { get; set; }

    [Property(Ns.Field + "folded", Pattern = @"^\w$", PatternFlags = "iu")]
    public string? Folded { get; set; }

    [Property(Ns.Field + "edge", Pattern = @"\bx", PatternFlags = "iu")]
    public string? Edge { get; set; }

    [Property(Ns.Field + "line", Pattern = "^ok$", PatternFlags = "m")]
    public string? Line { get; set; }

    [Property(Ns.Field + "entry")]
    public IReadOnlyList<Entry> Entries { get; set; } = [];

    [Property(Ns.Field + "about", NodeKind = NodeKind.IriOrLiteral)]
    public object? About { get; set; }

    [Property(Ns.Field + "remarks", NodeKind = NodeKind.Literal)]
    public IReadOnlyList<object> Remarks { get; set; } = [];

    [Property(Ns.Field + "subtitle", NodeKind = NodeKind.Literal)]
    public object? Subtitle { get; set; }
}

[Shape(Ns.Field + "Route", Package = Packages.FieldNotes)]
public class Route : Shape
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
    public IReadOnlyList<Route> Previous { get; set; } = [];

    [Property("field:next*")]
    public IReadOnlyList<Route> ZeroOrMore { get; set; } = [];

    [Property("field:next+")]
    public IReadOnlyList<Route> OneOrMore { get; set; } = [];

    [Property("field:next?")]
    public IReadOnlyList<Route> ZeroOrOne { get; set; } = [];

    [Property("!(field:next|^field:next)")]
    public IReadOnlyList<Route> Negated { get; set; } = [];

    [Property($"(field:a|^field:b)/<{Ns.Field}c>+")]
    public IReadOnlyList<string> Grouped { get; set; } = [];

    [Property("<urn:field:d>")]
    public string? Bracketed { get; set; }

    [Property($"^<{Ns.Field}a>|(<{Ns.Field}b>/<{Ns.Field}c>)?")]
    public IReadOnlyList<string> Structured { get; set; } = [];

    [Property(Ns.Field + "alias", EqualTo = Ns.Field + "iri")]
    public IReadOnlyList<string> Aliases { get; set; } = [];
}

/// <summary>Whole numbers from one to another: <c>1..5</c>.</summary>
[Datatype(Ns.Field + "span", Extension = typeof(SpanQueries))]
public sealed partial record Span : TypedLiteral
{
    public Span(string value)
        : base(Form().IsMatch(value) ? value : throw new FormatException($"Not a span: {value}"))
    {
    }

    [GeneratedRegex(@"^-?\d+\.\.-?\d+\z")]
    private static partial Regex Form();
}

/// <summary>The query extension of the contract, <c>extension.json</c>.</summary>
[QueryExtension("span")]
public static class SpanQueries
{
    [QueryFunction(Ns.Field + "overlaps")]
    public static bool Overlaps(this Span? span, Span? other) => throw QueryExtensions.OnlyInQueries();

    [QueryFunction(Ns.Field + "measure", Ns.Field + "whole")]
    public static double? Measure(this Span? span) => throw QueryExtensions.OnlyInQueries();

    [QueryFunction(Ns.Field + "widen")]
    public static Span? Widen(this Span? span, int by) => throw QueryExtensions.OnlyInQueries();

    [QueryFunction(Ns.Field + "same", IsEquality = true)]
    public static bool Same(this Span? span, Span? other) => throw QueryExtensions.OnlyInQueries();

    [QueryAggregate(Ns.Field + "hull")]
    public static Span? Hull(this IEnumerable<Span?> spans) => throw QueryExtensions.OnlyInQueries();
}

/// <summary>Has datatypes that the library does not know.</summary>
[Shape(Ns.Field + "Booking", Package = Packages.FieldNotes)]
public class Booking : Shape
{
    [Property(Ns.Field + "name")]
    public string? Name { get; set; }

    [Property(Ns.Field + "during")]
    public Span? During { get; set; }

    [Property(Ns.Field + "break")]
    public IReadOnlyList<Span> Breaks { get; set; } = [];

    [Property(Ns.Field + "bookingCode", Datatype = Ns.Field + "code")]
    public TypedLiteral? Code { get; set; }
}

[Shape(Package = Packages.Inventory)]
public class Part : Shape
{
    [Property(Ns.Field + "sku")]
    public string? Sku { get; set; }
}

/// <summary>One property for each type of C# that has a datatype of its own.</summary>
[Shape(Ns.Field + "NativeTypes", Package = Packages.FieldNotes)]
public class NativeTypes : Shape
{
    [Property(Ns.Field + "whole")]
    public long? Whole { get; set; }

    [Property(Ns.Field + "wholes")]
    public IReadOnlyList<uint> Wholes { get; set; } = [];

    [Property(Ns.Field + "binary")]
    public float? Binary { get; set; }

    [Property(Ns.Field + "exact")]
    public decimal? Exact { get; set; }

    [Property(Ns.Field + "flag")]
    public bool? Flag { get; set; }

    [Property(Ns.Field + "day")]
    public DateOnly? Day { get; set; }

    [Property(Ns.Field + "moment")]
    public DateTimeOffset? Moment { get; set; }

    [Property(Ns.Field + "text")]
    public string? Text { get; set; }

    [Property(Ns.Field + "named", Datatype = Xsd.long_)]
    public long? Named { get; set; }
}

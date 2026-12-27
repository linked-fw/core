using System.Collections.Immutable;

namespace Linked;

/// <summary>Everything a select says. A count and an ask are made from the same model.</summary>
internal sealed record SelectModel(ShapeMetadata Shape)
{
    /// <summary>The selected fields; null when nothing was selected, which is not the same as an empty selection.</summary>
    public ImmutableArray<Field>? Fields { get; init; }

    public int? Limit { get; init; }

    public int? Offset { get; init; }

    /// <summary>The one node to read: a reference or a context.</summary>
    public Term? Subject { get; init; }

    /// <summary>
    /// The nodes to read: references, and contexts that had no value when they were named. Null without a list; an empty one names nobody.
    /// </summary>
    public ImmutableArray<Term>? Subjects { get; init; }

    public bool One { get; init; }

    /// <summary>The target names nobody: <c>For(null)</c>, or an empty list.</summary>
    public bool NullSubject { get; init; }

    public Term? Where { get; init; }

    public ImmutableArray<SortKey> Sort { get; init; } = [];

    public ImmutableArray<Exclusion> Minus { get; init; } = [];

    public ImmutableArray<string> Graphs { get; init; } = [];

    public Grouping? Grouping { get; init; }

    public string? TransactionId { get; init; }

    /// <summary>The query names no node: <c>For(null)</c>, an empty list, or a context without a value. The answer is known without asking.</summary>
    public bool IsAboutNobody => NullSubject || (Subject is ContextTerm context && QueryContext.Find(context.Name) is null);

    /// <summary>
    /// A select that has its answer already: it is about nobody, or about a list with a context that has no value. For that list there
    /// is no JSON, so only a select is answered this way, and a count or an ask of it is refused.
    /// </summary>
    public bool IsNotReady => IsAboutNobody || Subjects?.Any(node => node is ContextTerm context && QueryContext.Find(context.Name) is null) == true;
}

/// <summary>What a grouped select adds.</summary>
internal sealed record Grouping(ImmutableArray<string> Keys)
{
    public Term? Having { get; init; }

    public ImmutableArray<(string Field, bool Descending)> Order { get; init; } = [];
}

/// <summary>One <c>Minus</c>: exactly one of the three is given.</summary>
internal sealed record Exclusion(ShapeMetadata? Shape = null, Term? Where = null, ImmutableArray<PathTerm>? Having = null);

/// <summary>A create, update or upsert.</summary>
internal sealed record WriteModel(string Operation, ShapeMetadata Shape, DescriptionTerm Data)
{
    public Term? Target { get; init; }

    public bool All { get; init; }

    public Term? Where { get; init; }

    public string? TransactionId { get; init; }
}

/// <summary>A delete. Without a shape it deletes nodes of any type.</summary>
internal sealed record DeleteModel(ShapeMetadata? Shape)
{
    public ImmutableArray<Term> Ids { get; init; } = [];

    public Term? Where { get; init; }

    public bool All { get; init; }

    /// <summary>Leave the links of other nodes to the deleted ones: the same node is written again.</summary>
    public bool KeepIncoming { get; init; }

    public string? TransactionId { get; init; }
}

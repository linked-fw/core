using System.Collections.Immutable;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// A value in a query: the one model the C# expressions, the string-based selections and the data of mutations all
/// become, and the only thing the encoder reads.
/// </summary>
internal abstract record Term;

/// <summary>A string, a double or a boolean.</summary>
internal sealed record LiteralTerm(object Value) : Term;

/// <summary>A literal of a datatype that has no type in C#.</summary>
internal sealed record TypedTerm(string Text, string Datatype) : Term;

/// <summary>A date and time, in UTC.</summary>
internal sealed record DateTerm(DateTime Utc) : Term
{
    /// <summary>What the calendar and the clock said where the date was made, for a property that holds a day.</summary>
    public DateTime Local { get; init; } = Utc;

    public bool Equals(DateTerm? other) => other is not null && Utc == other.Utc;

    public override int GetHashCode() => Utc.GetHashCode();

    /// <summary>
    /// The value of a property. One that holds a day (<c>xsd:date</c>) keeps the day of the moment in UTC: east of Greenwich a local
    /// midnight is the day before. Core writes that without a word.
    /// </summary>
    public static Term Of(Term value, PropertyMetadata? property) =>
        value is DateTerm date && property?.Datatype == Xsd.date && date.Local.Date != date.Utc.Date
            ? throw new QueryException(
                $"'{property.Label}' holds a day, and {date.Local:yyyy-MM-dd HH:mm} is {date.Utc:yyyy-MM-dd} in UTC: that day would be meant. Give a DateOnly, or a time in UTC.")
            : value;
}

/// <summary>A node known by its IRI.</summary>
internal sealed record ReferenceTerm(string Id) : Term
{
    /// <summary>The class of the object that was given for it, when that says what the node is.</summary>
    public Type? Class { get; init; }
}

/// <summary>A node known by name where the query runs.</summary>
internal sealed record ContextTerm(string Name) : Term;

/// <summary>A property read off a context.</summary>
internal sealed record ContextPathTerm(string Name, PropertyMetadata Property, Type ValueType) : Term;

/// <summary>
/// The properties read from a node, one after the other; none is the node itself. <paramref name="Shape"/> is the shape the
/// path has arrived at, after casts, and null once it reads a literal.
/// </summary>
internal sealed record PathTerm(ImmutableArray<PropertyMetadata> Segments, ShapeMetadata? Shape, PathFilter? Filter = null) : Term
{
    public PathTerm(ShapeMetadata start)
        : this([], start)
    {
    }

    /// <summary>The scope whose node the path starts at; null for the node of the query itself.</summary>
    public Scope? Scope { get; init; }

    /// <summary>The name it shares with other paths of the select, which all end at one node or value.</summary>
    public string? SharedAs { get; init; }

    /// <summary>The key of a group: one value, also when the property has many.</summary>
    public bool IsKey { get; init; }

    public bool IsNode => Shape is not null;

    public bool IsMany => !IsKey && Segments.Any(s => s.IsMany);

    /// <summary>The labels alone, as a developer names a path.</summary>
    public string Labels => string.Join('.', Segments.Select(s => s.Label));

    public PropertyMetadata? Last => Segments.IsEmpty ? null : Segments[^1];

    public PathTerm Append(PropertyMetadata property) => SharedAs is { } name
        ? throw new QueryException($"'{Labels}' ends at a node named '{name}', and '{property.Label}' goes on from it. Name the end of the whole path, or select more of the node: .SharedAs(\"{name}\").Select(f => …).")
        : this with { Segments = Segments.Add(property), Shape = Relations.ShapeOfMembers(property), IsKey = false };
}

/// <summary>
/// A path that is written as a computed value although nothing is computed: what a power of 1 becomes on the wire.
/// </summary>
internal sealed record ComputedPathTerm(PathTerm Path) : Term;

/// <summary>
/// What a lambda on members opens: the predicate of a quantifier, a filter, a sub-select. Paths know the one they start in, and the
/// encoder counts how many lie between, as the JSON may have more of them than the C#.
/// </summary>
internal sealed class Scope;

/// <summary>A condition on the members of one segment of a path, which are read as <paramref name="Shape"/>.</summary>
internal sealed record PathFilter(int Segment, Term Condition, Scope Scope, ShapeMetadata? Shape);

/// <summary>An operator, function or aggregate: written <c>[name, …arguments]</c>.</summary>
internal sealed record CallTerm(string Name, ImmutableArray<Term> Arguments) : Term
{
    public CallTerm(string name, params Term[] arguments)
        : this(name, arguments.ToImmutableArray())
    {
    }

    public static CallTerm Of(string name, ImmutableArray<Term> arguments) => new(name, arguments);

    /// <summary>The number of values of a path. In a selection it has a form of its own.</summary>
    public bool IsSize { get; init; }

    /// <summary>An aggregate of a query extension.</summary>
    public bool IsCombined { get; init; }
}

/// <summary>
/// A condition on the members of a relation, and the conditions chained to it. "Every member is" is kept as
/// "no member is not" (SPEC section 6).
/// </summary>
internal sealed record QuantifierTerm(PathTerm Path, Scope Scope, Term Predicate, bool Negated, ImmutableArray<ChainLink> Chain) : Term
{
    public QuantifierTerm(PathTerm path, Scope scope, Term predicate, bool negated)
        : this(path, scope, predicate, negated, [])
    {
    }

    /// <summary>It asks only whether there is any member.</summary>
    public bool IsBare { get; init; }
}

/// <summary>One <c>and</c> or <c>or</c> after a quantifier.</summary>
internal sealed record ChainLink(bool IsAnd, Term Condition);

/// <summary>A relation with fields, sorting and paging of its own. Without <paramref name="Fields"/> it is not selected yet.</summary>
internal sealed record SubSelectTerm(
    PathTerm Path, ShapeMetadata Shape, ImmutableArray<Field>? Fields, ImmutableArray<SortKey> Sort, int? Offset, int? Limit) : Term
{
    /// <summary>The scopes of the lambdas the fields come from: more than one after a merge, and null for fields by name and of a component.</summary>
    public ImmutableArray<Scope?> Scopes { get; init; } = [null];

    /// <summary>The fields are those of a component.</summary>
    public bool IsPreload { get; init; }

    /// <summary>How each member of the answer is read.</summary>
    public RowPlan? Plan { get; init; }
}

/// <summary>Several values.</summary>
internal sealed record ListTerm(ImmutableArray<Term> Items) : Term;

/// <summary>No value. Written as an unset; <paramref name="IsExplicit"/> ones are not checked against the shape.</summary>
internal sealed record NothingTerm(bool IsExplicit) : Term;

/// <summary>A node described by its properties.</summary>
internal sealed record DescriptionTerm(ShapeMetadata? Shape, string? Id, ImmutableArray<KeyValuePair<string, Term>> Properties) : Term
{
    /// <summary>Whether it was read from an object, which can hold values nobody set. Of a list, the library sets them all.</summary>
    public bool IsObject { get; init; }
}

/// <summary>Values to add to and remove from a property; null when that part is not given.</summary>
internal sealed record SetChangeTerm(ImmutableArray<Term>? Added, ImmutableArray<Term>? Removed) : Term
{
    /// <summary>The property the change was written on, to compare with the one it is assigned to.</summary>
    public PathTerm? Source { get; init; }
}

/// <summary>One selected field: a path, a sub-select, a size or a computed value.</summary>
internal sealed record Field(Term Value, string? Name = null)
{
    /// <summary>A property of a node around the sub-select it is a field of.</summary>
    public bool IsOuter { get; init; }
}

/// <summary>What a query selects, and how its rows are read.</summary>
internal sealed record Selection(ImmutableArray<Field> Fields, RowPlan Plan);

/// <summary>One sort key.</summary>
internal sealed record SortKey(Term Value, bool Descending);

/// <summary>Questions about terms and conditions.</summary>
internal static class Terms
{
    public static readonly LiteralTerm True = new(true);

    public static readonly LiteralTerm False = new(false);

    public static bool Contains(Term? term, Func<Term, bool> match)
    {
        Depth.Check();
        return term is not null && (match(term) || term switch
        {
            CallTerm call => call.Arguments.Any(a => Contains(a, match)),
            QuantifierTerm q => Contains(q.Path, match) || Contains(q.Predicate, match) || q.Chain.Any(l => Contains(l.Condition, match)),
            ListTerm list => list.Items.Any(i => Contains(i, match)),
            ComputedPathTerm computed => Contains(computed.Path, match),
            _ => false,
        });
    }

    /// <summary>A condition that stands alone. A boolean property has no object form, so it becomes an <c>and</c> of one (SPEC section 6).</summary>
    public static Term Alone(Term condition)
    {
        if (condition is not PathTerm path)
        {
            return condition;
        }

        return CheckFlag(path) is { Last.Datatype: null } flag
            ? throw new QueryException($"The property '{flag.Last!.Label}' states no datatype, so it is no condition on its own. Compare it, or declare it as a bool.")
            : new CallTerm("and", path);
    }

    /// <summary>Refuses a property that cannot be true. One without a datatype can, as a part of a condition.</summary>
    public static PathTerm CheckFlag(PathTerm path) => path switch
    {
        { Last: null } => throw new QueryException("A node is no condition: compare it, or one of its properties."),
        { Last: { } relation } when path.IsNode || relation.HoldsNodes || relation.List =>
            throw new QueryException($"The property '{relation.Label}' is no condition: it holds nodes or a list. Ask with == null, Any(…) or Contains(…)."),
        { Last: { Datatype: { } datatype } other } when datatype != Xsd.boolean =>
            throw new QueryException($"The property '{other.Label}' is no condition: it holds a <{datatype}>. Compare it."),
        _ => path,
    };

    /// <summary>
    /// A condition as a part of a computed value. The question whether a relation has any members has a form there: their number.
    /// Any other condition on members has none.
    /// </summary>
    public static Term AsValue(Term term)
    {
        if (term is not QuantifierTerm { IsBare: true, Path: var path } quantifier)
        {
            return term;
        }

        Term value = new CallTerm(">", new CallTerm("count", path), new LiteralTerm(0d));
        value = quantifier.Negated ? new CallTerm("not", value) : value;
        return quantifier.Chain.Aggregate(value, (before, link) => new CallTerm(link.IsAnd ? "and" : "or", before, AsValue(link.Condition)));
    }

    /// <summary>Refuses what core cannot write, or writes as something else, whichever way the call was written in C#.</summary>
    public static void Check(CallTerm call)
    {
        if (call.Arguments.Any(a => a is NothingTerm))
        {
            throw new QueryException("one of its values is null, and a query cannot compute with that. Leave the condition or the field out when you have no value.");
        }

        if (call.Name is "in" or "not-in" && call.Arguments[0] is CallTerm { Name: not "count" } && call.Arguments.Skip(1).Any(a => a is CallTerm { Name: "count" }))
        {
            throw new QueryException("a computed value cannot be looked for in a list that has the size of a set. Compare the two: p.Name.Length == p.Friends.Count.");
        }
    }

    public static bool IsAggregate(Term term) =>
        term is CallTerm { IsCombined: true } or CallTerm { Name: "count" or "min" or "max", Arguments: not [ContextPathTerm] };

    /// <summary>The names of the query extensions called anywhere in the terms: also in filters, sort keys and what a component needs.</summary>
    public static ImmutableArray<string> Extensions(IEnumerable<Term?> terms)
    {
        var names = new SortedSet<string>(StringComparer.Ordinal);
        Visit(terms);
        return [.. names];

        void Visit(IEnumerable<Term?> parts)
        {
            Depth.Check();
            foreach (var part in parts)
            {
                switch (part)
                {
                    case CallTerm call:
                        if (call.Name.IndexOf('.', StringComparison.Ordinal) is > 0 and var dot)
                        {
                            names.Add(call.Name[..dot]);
                        }

                        Visit(call.Arguments);
                        break;
                    case PathTerm { Filter: { } filter }:
                        Visit([filter.Condition]);
                        break;
                    case ComputedPathTerm computed:
                        Visit([computed.Path]);
                        break;
                    case QuantifierTerm quantifier:
                        Visit([quantifier.Path, quantifier.Predicate, .. quantifier.Chain.Select(link => link.Condition)]);
                        break;
                    case SubSelectTerm relation:
                        Visit([relation.Path, .. (relation.Fields ?? []).Select(f => f.Value), .. relation.Sort.Select(s => s.Value)]);
                        break;
                    case ListTerm list:
                        Visit(list.Items);
                        break;
                    case DescriptionTerm node:
                        Visit(node.Properties.Select(p => p.Value));
                        break;
                    case SetChangeTerm change:
                        Visit([.. change.Added ?? [], .. change.Removed ?? []]);
                        break;
                }
            }
        }
    }

    public static bool ReadsShape(Term term) =>
        Contains(term, t => t is PathTerm or ComputedPathTerm or QuantifierTerm or SubSelectTerm);

    /// <summary>The negation of a condition. A quantifier turns around, with everything chained to it.</summary>
    public static Term Not(Term condition) => condition switch
    {
        LiteralTerm { Value: bool value } => value ? False : True,
        QuantifierTerm q => q with
        {
            Negated = !q.Negated,
            Chain = [.. q.Chain.Select(link => new ChainLink(!link.IsAnd, NotLink(link.Condition)))],
        },
        _ => new CallTerm("not", condition),
    };

    public static Term And(Term left, Term right) => Join(left, right, isAnd: true);

    public static Term Or(Term left, Term right) => Join(left, right, isAnd: false);

    private static Term NotLink(Term condition) =>
        condition is CallTerm { Name: "not" } not ? not.Arguments[0] : Not(condition);

    private static Term Join(Term left, Term right, bool isAnd)
    {
        // A side whose value is known decides, or falls away.
        if (left is LiteralTerm { Value: bool known })
        {
            return known == isAnd ? right : left;
        }

        if (right is LiteralTerm { Value: bool alsoKnown })
        {
            return alsoKnown == isAnd ? left : right;
        }

        // The wire has a condition after a quantifier, not before one; the order of && and || carries no meaning.
        return left is QuantifierTerm first ? first with { Chain = first.Chain.Add(new ChainLink(isAnd, right)) }
            : right is QuantifierTerm second ? second with { Chain = second.Chain.Add(new ChainLink(isAnd, left)) }
            : new CallTerm(isAnd ? "and" : "or", left, right);
    }
}

/// <summary>How relations lead from shape to shape.</summary>
internal static class Relations
{
    /// <summary>
    /// The shape members are read as: the value shape, else the root. Null when the property holds no nodes to go through.
    /// </summary>
    public static ShapeMetadata? ShapeOfMembers(PropertyMetadata property) =>
        property.List ? null
        : property.ValueShape is not null ? property.ValueShapeMetadata
        : property.IsRelation ? Shapes.Root
        : null;

    /// <summary>
    /// The shape a reader of the JSON finds for the members: the value shape, else the first shape for the class. Null when the
    /// property names neither.
    /// </summary>
    public static ShapeMetadata? ShapeOnTheWire(PropertyMetadata property) =>
        property.ValueShape is not null ? property.ValueShapeMetadata
        : property.Class is { } targetClass ? (property.Catalog is { } catalog ? catalog.ForClass(targetClass) : Shapes.ForClass(targetClass))
        : property == PropertyMetadata.Types ? Shapes.Root
        : null;
}

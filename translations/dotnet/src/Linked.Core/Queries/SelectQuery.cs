using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>
/// Reads instances of a shape. The clauses can come in any order: conditions apply first, then sorting, then paging, then
/// the selection.
/// </summary>
/// <typeparam name="T">The shape.</typeparam>
public sealed class SelectQuery<T> : TransactionalQuery, IFieldSource
    where T : Shape
{
    private readonly SelectModel _model;

    internal SelectQuery(SelectModel model) => _model = model;

    ShapeMetadata IFieldSource.FieldShape => _model.Shape;

    ImmutableArray<Field> IFieldSource.SelectedFields => (_model.Fields ?? []).AddRange(_model.Preloads);

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>Selects fields, instead of those selected before: one value, an array of values, or <c>new { … }</c> to name them.</summary>
    public SelectQuery<T> Select(Expression<Func<T, object?>> fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return With(Open(_model) with { Fields = Translator.Fields(fields, _model.Shape) });
    }

    /// <summary>Selects fields by label or dotted path.</summary>
    public SelectQuery<T> Select(params string[] labels)
    {
        ArgumentNullException.ThrowIfNull(labels);
        return With(Open(_model) with { Fields = [.. labels.Select(label => new Field(Selections.Path(_model.Shape, label)))] });
    }

    /// <summary>Selects the fields of a field set.</summary>
    public SelectQuery<T> Select(FieldSet fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return _model.Shape.IsOrExtends(fields.Shape)
            ? With(Open(_model) with { Fields = fields.Fields })
            : throw new QueryException($"The field set belongs to {fields.Shape.Name}, not to {_model.Shape.Name}.");
    }

    /// <summary>Selects every property of the shape.</summary>
    public SelectQuery<T> SelectAll() => With(Open(_model) with { Fields = Selections.All(_model.Shape) });

    /// <summary>Selects what a component needs of a related node, after the other fields.</summary>
    /// <param name="relation">The relation, such as <c>p =&gt; p.BestFriend</c>.</param>
    /// <param name="component">The query or field set of the component.</param>
    public SelectQuery<T> Preload(Expression<Func<T, object?>> relation, IFieldSource component)
    {
        ArgumentNullException.ThrowIfNull(relation);
        ArgumentNullException.ThrowIfNull(component);
        var path = Translator.Value(relation, new PathTerm(_model.Shape));
        return With(Open(_model) with { Preloads = _model.Preloads.Add(new Field(Selections.Preload(path, component))) });
    }

    /// <summary>Keeps the instances that meet a condition, and those given before.</summary>
    public SelectQuery<T> Where(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.Condition(condition, _model.Shape);
        return With(Open(_model) with { Where = _model.Where is null ? term : term is null ? _model.Where : Terms.And(_model.Where, term) });
    }

    /// <summary>Leaves out the instances of another shape.</summary>
    public SelectQuery<T> Minus<TOther>()
        where TOther : Shape => Exclude(new Exclusion(Shape: Shapes.Get<TOther>()));

    /// <summary>Leaves out the instances that meet a condition.</summary>
    public SelectQuery<T> Minus(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        return Exclude(new Exclusion(Where: Translator.Condition(condition, _model.Shape)
            ?? throw new QueryException("Minus needs a condition that some nodes do not meet.")));
    }

    /// <summary>
    /// Leaves out the instances that have a value for a property, or for each of several:
    /// <c>MinusHaving(p =&gt; new object?[] { p.Hobby, p.BestFriend })</c>.
    /// </summary>
    public SelectQuery<T> MinusHaving(Expression<Func<T, object?>> properties)
    {
        ArgumentNullException.ThrowIfNull(properties);
        var fields = Translator.Fields(properties, _model.Shape);
        return fields.All(f => f is { Name: null, Value: PathTerm { Filter: null } })
            ? Exclude(new Exclusion(Having: [.. fields.Select(f => (PathTerm)f.Value)]))
            : throw new QueryException("MinusHaving takes properties, not computed or filtered ones. For a condition, use Minus.");
    }

    /// <summary>Sorts by a value, instead of the sorting given before.</summary>
    public SelectQuery<T> OrderBy<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: false, isFirst: true);

    /// <summary>Sorts by a value, highest first, instead of the sorting given before.</summary>
    public SelectQuery<T> OrderByDescending<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: true, isFirst: true);

    /// <summary>Sorts equal instances by another value, ascending.</summary>
    public SelectQuery<T> ThenBy<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: false, isFirst: false);

    /// <summary>Sorts equal instances by another value, descending.</summary>
    public SelectQuery<T> ThenByDescending<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: true, isFirst: false);

    /// <summary>Reads at most this many.</summary>
    public SelectQuery<T> Take(int count)
    {
        // The limit of One is not a page to stay within: the answer is one node anyway.
        var page = _model is { One: true, Subject: null, NullSubject: false } ? null : _model.Limit;
        var (offset, limit) = Paging.Take(_model.Offset, page, Paging.Check(count));
        return With(Open(_model) with { Offset = offset, Limit = limit });
    }

    /// <summary>Skips this many.</summary>
    public SelectQuery<T> Skip(int count)
    {
        var (offset, limit) = Paging.Skip(_model.Offset, _model.Limit, Paging.Check(count));
        return With(Open(_model) with { Offset = offset, Limit = limit });
    }

    /// <summary>Reads one instance: the answer is a node, not a list.</summary>
    public SelectQuery<T> One() => With(Open(_model) with { Limit = 1, One = true });

    /// <summary>Reads one node. For <c>null</c> the answer is nothing.</summary>
    /// <param name="node">Its IRI, a prefixed name, a reference, or a context.</param>
    public SelectQuery<T> For(NodeId? node)
    {
        var subject = node?.ToSubject(Iris.Resolve);

        // Only a context without a value takes an earlier For(null) back (SPEC section 7).
        var isNobody = subject is null || (_model.NullSubject && subject is not ContextTerm);
        return With(Open(_model) with { Subject = subject, Subjects = [], One = true, NullSubject = isNobody });
    }

    /// <summary>Reads these nodes; without any, all instances.</summary>
    public SelectQuery<T> ForAll(params NodeId[] nodes) => ForAll((IEnumerable<NodeId>)nodes);

    /// <summary>Reads these nodes; without any, all instances.</summary>
    public SelectQuery<T> ForAll(IEnumerable<NodeId> nodes)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        return With(Open(_model) with { Subjects = [.. nodes.Select(n => n.ToIri(Iris.Resolve))], Subject = null, One = false });
    }

    /// <summary>Reads these nodes; without any, all instances.</summary>
    public SelectQuery<T> ForAll(IEnumerable<string> ids)
    {
        ArgumentNullException.ThrowIfNull(ids);
        return ForAll(ids.Select(id => new NodeId(id)));
    }

    /// <summary>Reads from these named graphs only. <see cref="Graphs"/> has the names every store knows.</summary>
    /// <param name="graphs">Absolute IRIs.</param>
    public SelectQuery<T> From(params NodeId[] graphs) => With(Open(_model) with { Graphs = GraphNames.Read(graphs) });

    /// <summary>
    /// Groups the instances by a value, or by several with <c>new { … }</c>. In a query expression: <c>group p by p.Hobby into g</c>.
    /// </summary>
    public GroupQuery<TKey, T> GroupBy<TKey>(Expression<Func<T, TKey>> key)
    {
        ArgumentNullException.ThrowIfNull(key);
        return GroupQuery<TKey, T>.Of(Open(_model), key);
    }

    /// <summary>Counts the instances. The selection, sorting and paging have no part in it.</summary>
    public CountQuery Count() => new(Open(_model));

    /// <summary>Whether there is any instance. The selection, sorting and paging have no part in it.</summary>
    public AskQuery Exists() => new(_model.Shape, Open(_model));

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Select(_model);

    private protected override TransactionalQuery WithTransaction(string transactionId) => With(_model with { TransactionId = transactionId });

    private static SelectQuery<T> With(SelectModel model) => new(model);

    private SelectQuery<T> Exclude(Exclusion exclusion) => With(Open(_model) with { Minus = _model.Minus.Add(exclusion) });

    private SelectQuery<T> Sort<TKey>(Expression<Func<T, TKey>> key, bool descending, bool isFirst)
    {
        ArgumentNullException.ThrowIfNull(key);
        var term = Translator.SortKey(key, new PathTerm(_model.Shape));
        if (Terms.Contains(term, Terms.IsAggregate))
        {
            throw new QueryException($"`{Local.Show(key.Body)}` cannot be sorted by: it is an aggregate. Group first, then sort the groups.");
        }

        if (term is PathTerm { Last.List: true } or not (PathTerm or CallTerm))
        {
            throw new QueryException($"`{Local.Show(key.Body)}` cannot be sorted by: it is no single value of the node.");
        }

        return With(Open(_model) with { Sort = isFirst ? [new SortKey(term, descending)] : _model.Sort.Add(new SortKey(term, descending)) });
    }
}

/// <summary>Counts nodes.</summary>
public sealed class CountQuery : TransactionalQuery
{
    private readonly SelectModel _model;

    internal CountQuery(SelectModel model) => _model = model.Shape.Type != typeof(Shape)
        ? model
        : throw new QueryException("Shape has no instances of its own to count: count those of a shape that derives from it.");

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>Counts in these named graphs only.</summary>
    public CountQuery From(params NodeId[] graphs) => new(Open(_model) with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Count(_model);

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new CountQuery(_model with { TransactionId = transactionId });
}

/// <summary>Asks whether a node exists.</summary>
public sealed class AskQuery : TransactionalQuery
{
    private readonly ShapeMetadata? _shape;
    private readonly SelectModel _model;

    internal AskQuery(ShapeMetadata? shape, SelectModel model) =>
        (_shape, _model) = (shape?.Type == typeof(Shape) && model.Subject is not null ? null : shape, model);

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>Asks in these named graphs only.</summary>
    public AskQuery From(params NodeId[] graphs) => new(_shape, Open(_model) with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Ask(_shape, _model);

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new AskQuery(_shape, _model with { TransactionId = transactionId });
}

/// <summary>Reading the names of graphs.</summary>
internal static class GraphNames
{
    public static ImmutableArray<string> Read(NodeId[] graphs)
    {
        ArgumentNullException.ThrowIfNull(graphs);
        return graphs.Length == 0
            ? throw new QueryException("From needs at least one graph.")
            : [.. graphs.Select(g => Iris.RequireAbsolute(g.ToIri(iri => iri), "A graph name")).Distinct(StringComparer.Ordinal)];
    }
}

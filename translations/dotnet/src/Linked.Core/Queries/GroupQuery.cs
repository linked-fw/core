using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>Groups of nodes, before their rows are selected.</summary>
/// <typeparam name="TKey">The key.</typeparam>
/// <typeparam name="T">The shape of the members.</typeparam>
public sealed class GroupQuery<TKey, T>
    where T : Shape
{
    private readonly SelectModel _model;
    private readonly GroupTerm _group;
    private readonly Term? _having;
    private readonly ImmutableArray<SortKey> _order;

    private GroupQuery(SelectModel model, GroupTerm group, Term? having, ImmutableArray<SortKey> order) =>
        (_model, _group, _having, _order) = (model, group, having, order);

    internal static GroupQuery<TKey, T> Of(SelectModel model, LambdaExpression key)
    {
        if (model.One || model.Subject is not null)
        {
            throw new QueryException("GroupBy groups many nodes: it cannot follow For or One.");
        }

        if (!model.Sort.IsEmpty)
        {
            throw new QueryException("GroupBy cannot follow OrderBy: sort the groups, after GroupBy.");
        }

        if (Terms.Contains(model.Where, Terms.IsAggregate))
        {
            throw new QueryException("The condition before GroupBy cannot hold an aggregate. Filter the groups after it: .Where(g => g.Count() > 1).");
        }

        var body = key.Body is NewExpression { Members: not null } keys ? keys.Arguments.ToArray() : [key.Body];
        if (Array.Find(body, part => part.Type != typeof(string) && part.Type.IsAssignableTo(typeof(System.Collections.IEnumerable))) is { } set)
        {
            // Read as a set, the key would not fit its answer: a group has one member of it.
            throw new QueryException($"`{Local.Show(set)}` is a set, and a node is in the group of each of its members: write `{Local.Show(set)}.Each()`.");
        }

        var term = Translator.GroupKey(key, model.Shape);
        foreach (var part in Keys(term))
        {
            if (part is not PathTerm { Filter: null, Last: null or { List: false } })
            {
                throw new QueryException($"`{Local.Show(key.Body)}` cannot be a key: a key is a property, not a computed, filtered or nested value.");
            }
        }

        return new(model, new GroupTerm(Rows.AsKey(term), model.Shape), null, []);
    }

    /// <summary>Keeps the groups that meet a condition on their key or an aggregate that is selected as well.</summary>
    public GroupQuery<TKey, T> Where(Expression<Func<IGrouping<TKey, T>, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.Condition(condition, _group);
        return new(_model, _group, _having is null ? term : term is null ? _having : Terms.And(_having, term), _order);
    }

    /// <summary>Sorts the groups by a value that is selected as well.</summary>
    public GroupQuery<TKey, T> OrderBy<TSort>(Expression<Func<IGrouping<TKey, T>, TSort>> key) => Sort(key, descending: false, isFirst: true);

    /// <summary>Sorts the groups by a value that is selected as well, highest first.</summary>
    public GroupQuery<TKey, T> OrderByDescending<TSort>(Expression<Func<IGrouping<TKey, T>, TSort>> key) => Sort(key, descending: true, isFirst: true);

    /// <summary>Sorts equal groups by another value.</summary>
    public GroupQuery<TKey, T> ThenBy<TSort>(Expression<Func<IGrouping<TKey, T>, TSort>> key) => Sort(key, descending: false, isFirst: false);

    /// <summary>Sorts equal groups by another value, highest first.</summary>
    public GroupQuery<TKey, T> ThenByDescending<TSort>(Expression<Func<IGrouping<TKey, T>, TSort>> key) => Sort(key, descending: true, isFirst: false);

    /// <summary>
    /// Selects the row of a group: <c>new { Hobby = g.Key, Count = g.Count() }</c>. Every field is a key or an aggregate, and every
    /// key is a field.
    /// </summary>
    public GroupedQuery<TRow> Select<TRow>(Expression<Func<IGrouping<TKey, T>, TRow>> row)
    {
        ArgumentNullException.ThrowIfNull(row);
        var (fields, plan) = Translator.Fields(row, _group);
        if (fields.IsEmpty || fields.Any(f => f.Name is null))
        {
            throw new QueryException($"`{Local.Show(row.Body)}` is no row: name its fields, new {{ Hobby = g.Key, Count = g.Count() }}.");
        }

        var keys = Keys(_group.Key).Select(key => fields.FirstOrDefault(f => Rows.Same(f.Value, key))?.Name
            ?? throw new QueryException($"The key '{((PathTerm)key).Labels}' must be selected too: new {{ g.Key, … }}.")).ToImmutableArray();
        foreach (var field in fields.Where(f => !keys.Contains(f.Name!)))
        {
            if (!Terms.Contains(field.Value, Terms.IsAggregate) || Rows.ReadsMember(field.Value))
            {
                throw new QueryException($"The field '{field.Name}' is neither a key nor an aggregate. A group has one value per field.");
            }
        }

        fields = [.. fields.Select(f => keys.Contains(f.Name!) ? f with { Value = Rows.AsKey(f.Value) } : f)];
        var model = _model with { Fields = fields, Grouping = new Grouping(keys) };
        var grouped = new GroupedQuery<TRow>(model, plan);
        grouped = _having is null ? grouped : grouped.Having(_having);
        return _order.IsEmpty ? grouped : grouped.Order(_order);
    }

    private static ImmutableArray<Term> Keys(Term key) => key is RowTerm row ? [.. row.Members.Select(m => m.Value)] : [key];

    private GroupQuery<TKey, T> Sort(LambdaExpression key, bool descending, bool isFirst)
    {
        ArgumentNullException.ThrowIfNull(key);
        var sort = new SortKey(Translator.SortKey(key, _group), descending);
        return new(_model, _group, _having, isFirst ? [sort] : _order.Add(sort));
    }
}

/// <summary>Reads one row per group.</summary>
/// <typeparam name="TRow">The row.</typeparam>
public sealed class GroupedQuery<TRow> : LinkedQuery<IReadOnlyList<TRow>>, ITransactional
{
    private readonly SelectModel _model;
    private readonly RowPlan _plan;

    internal GroupedQuery(SelectModel model, RowPlan plan) => (_model, _plan) = (model, plan);

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata Route => _model.Shape;

    internal override IReadOnlyList<string> Features => QueryEncoder.Features(_model);

    internal override bool IsAnswered => _model.IsNotReady;

    private RowTerm Row => new([.. _model.Fields!.Value.Select(f => (f.Name!, f.Value))]);

    /// <summary>Keeps the rows that meet a condition, and those given before.</summary>
    public GroupedQuery<TRow> Where(Expression<Func<TRow, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        return Translator.Condition(condition, Row) is { } term ? Having(term) : this;
    }

    /// <summary>Sorts the rows by a field, instead of the sorting given before.</summary>
    public GroupedQuery<TRow> OrderBy<TKey>(Expression<Func<TRow, TKey>> field) => Order([Key(field, false)]);

    /// <summary>Sorts the rows by a field, highest first, instead of the sorting given before.</summary>
    public GroupedQuery<TRow> OrderByDescending<TKey>(Expression<Func<TRow, TKey>> field) => Order([Key(field, true)]);

    /// <summary>Sorts equal rows by another field.</summary>
    public GroupedQuery<TRow> ThenBy<TKey>(Expression<Func<TRow, TKey>> field) => ThenOrder(Key(field, false));

    /// <summary>Sorts equal rows by another field, highest first.</summary>
    public GroupedQuery<TRow> ThenByDescending<TKey>(Expression<Func<TRow, TKey>> field) => ThenOrder(Key(field, true));

    /// <summary>Reads at most this many rows.</summary>
    public GroupedQuery<TRow> Take(int count)
    {
        var (offset, limit) = Paging.Take(_model.Offset, _model.Limit, Paging.Check(count));
        return new(_model with { Offset = offset, Limit = limit }, _plan);
    }

    /// <summary>Skips this many rows.</summary>
    public GroupedQuery<TRow> Skip(int count)
    {
        var (offset, limit) = Paging.Skip(_model.Offset, _model.Limit, Paging.Check(count));
        return new(_model with { Offset = offset, Limit = limit }, _plan);
    }

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Select(_model);

    internal GroupedQuery<TRow> Having(Term condition)
    {
        Rows.CheckCondition(condition, _model.Fields!.Value);
        var having = _model.Grouping!.Having is { } before ? Terms.And(before, condition) : condition;
        return new(_model with { Grouping = _model.Grouping with { Having = having } }, _plan);
    }

    internal GroupedQuery<TRow> Order(IEnumerable<SortKey> keys) =>
        new(_model with { Grouping = _model.Grouping! with { Order = [.. keys.Select(Named)] } }, _plan);

    LinkedQuery ITransactional.WithTransaction(string id) => new GroupedQuery<TRow>(_model with { TransactionId = id }, _plan);

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        if (IsAnswered)
        {
            return new List<TRow>();
        }

        var answer = await SendAsync(dataset, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        return AnswerReader.Rows(answer, this).Select(row => (TRow)_plan.Read(row.Value, row.Place)!).ToList();
    }

    private SortKey Key(LambdaExpression field, bool descending)
    {
        ArgumentNullException.ThrowIfNull(field);
        return new SortKey(Translator.SortKey(field, Row), descending);
    }

    private GroupedQuery<TRow> ThenOrder(SortKey key) =>
        new(_model with { Grouping = _model.Grouping! with { Order = _model.Grouping.Order.Add(Named(key)) } }, _plan);

    private (string Field, bool Descending) Named(SortKey key) =>
        (_model.Fields!.Value.FirstOrDefault(f => Rows.Same(f.Value, key.Value))?.Name
            ?? throw new QueryException("Groups are sorted by a field of their row: select the value too."), key.Descending);
}

/// <summary>What fits in the row of a group.</summary>
internal static class Rows
{
    public static bool Same(Term one, Term other) => Text(one) == Text(other);

    /// <summary>A key, or a row of them. A group has one value for it, so it is compared as one.</summary>
    public static Term AsKey(Term key) => key switch
    {
        PathTerm path => path with { IsKey = true },
        RowTerm row => new RowTerm([.. row.Members.Select(m => (m.Name, AsKey(m.Value)))]),
        _ => key,
    };

    /// <summary>Whether a value of a single member is read, outside an aggregate.</summary>
    public static bool ReadsMember(Term term) => term switch
    {
        PathTerm or QuantifierTerm or SubSelectTerm => true,
        CallTerm call => !Terms.IsAggregate(call) && call.Arguments.Any(ReadsMember),
        _ => false,
    };

    /// <summary>The wire's condition on groups is about selected fields; anything else in it has no name there.</summary>
    public static void CheckCondition(Term condition, ImmutableArray<Field> fields)
    {
        if (fields.Any(f => Same(f.Value, condition)))
        {
            return;
        }

        switch (condition)
        {
            case PathTerm or QuantifierTerm or SubSelectTerm or ContextPathTerm:
            case CallTerm when Terms.IsAggregate(condition):
                throw new QueryException("A condition on groups can use the fields of their row only: select the value too.");
            case CallTerm call:
                foreach (var argument in call.Arguments)
                {
                    CheckCondition(argument, fields);
                }

                break;
        }
    }

    private static string Text(Term term)
    {
        var json = new JsonWriter();
        TermEncoder.Value(json, term, new Frame(Shapes.Root));
        return json.ToString();
    }
}

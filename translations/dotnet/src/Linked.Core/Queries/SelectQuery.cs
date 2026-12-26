using System.Collections.Immutable;
using System.Linq.Expressions;
using System.Text.Json;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Reads instances of a shape. The clauses can come in any order: conditions apply first, then sorting, then paging, then
/// the selection.
/// </summary>
/// <typeparam name="T">The shape.</typeparam>
/// <typeparam name="TRow">What one instance becomes.</typeparam>
/// <typeparam name="TResult">The answer: a list of rows, or one.</typeparam>
/// <typeparam name="TSelf">The kind of query.</typeparam>
public abstract class ShapeQuery<T, TRow, TResult, TSelf> : LinkedQuery<TResult>, IFieldSource<TRow>, ITransactional
    where T : Shape
    where TSelf : ShapeQuery<T, TRow, TResult, TSelf>
{
    private protected ShapeQuery(SelectModel model, RowPlan plan) => (Model, Plan) = (model, plan);

    ShapeMetadata IFieldSource.FieldShape => Model.Shape;

    Selection IFieldSource.Selected => new(Model.Fields ?? [], Plan);

    string? ITransactional.TransactionId => Model.TransactionId;

    internal override ShapeMetadata Route => Model.Shape;

    internal override IReadOnlyList<string> Features => QueryEncoder.Features(Model);

    internal override bool IsAnswered => Model.IsNotReady;

    private protected SelectModel Model { get; }

    private protected RowPlan Plan { get; }

    /// <summary>Keeps the instances that meet a condition, and those given before.</summary>
    public TSelf Where(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.Condition(condition, Model.Shape);
        return With(Model with { Where = Model.Where is null ? term : term is null ? Model.Where : Terms.And(Model.Where, term) });
    }

    /// <summary>Leaves out the instances of another shape.</summary>
    public TSelf Minus<TOther>()
        where TOther : Shape => Exclude(new Exclusion(Shape: Shapes.Get<TOther>()));

    /// <summary>Leaves out the instances that meet a condition.</summary>
    public TSelf Minus(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        return Exclude(new Exclusion(Where: Translator.Condition(condition, Model.Shape)
            ?? throw new QueryException("Minus needs a condition that some nodes do not meet.")));
    }

    /// <summary>
    /// Leaves out the instances that have a value for a property, or for each of several:
    /// <c>MinusHaving(p =&gt; new object?[] { p.Hobby, p.BestFriend })</c>.
    /// </summary>
    public TSelf MinusHaving(Expression<Func<T, object?>> properties)
    {
        ArgumentNullException.ThrowIfNull(properties);
        var (fields, _) = Translator.Fields(properties, Model.Shape);
        return fields.All(f => f is { Name: null, Value: PathTerm { Filter: null } })
            ? Exclude(new Exclusion(Having: [.. fields.Select(f => (PathTerm)f.Value)]))
            : throw new QueryException("MinusHaving takes properties, not computed or filtered ones. For a condition, use Minus.");
    }

    /// <summary>Sorts by a value, instead of the sorting given before.</summary>
    public TSelf OrderBy<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: false, isFirst: true);

    /// <summary>Sorts by a value, highest first, instead of the sorting given before.</summary>
    public TSelf OrderByDescending<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: true, isFirst: true);

    /// <summary>Sorts equal instances by another value, ascending.</summary>
    public TSelf ThenBy<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: false, isFirst: false);

    /// <summary>Sorts equal instances by another value, descending.</summary>
    public TSelf ThenByDescending<TKey>(Expression<Func<T, TKey>> key) => Sort(key, descending: true, isFirst: false);

    /// <summary>Reads at most this many.</summary>
    public TSelf Take(int count)
    {
        // The limit of One is not a page to stay within: the answer is one node anyway.
        var page = Model.One && Model.Subject is null && (!Model.NullSubject || Model.Subjects is not null) ? null : Model.Limit;
        var (offset, limit) = Paging.Take(Model.Offset, page, Paging.Check(count));
        return With(Model with { Offset = offset, Limit = limit });
    }

    /// <summary>Skips this many.</summary>
    public TSelf Skip(int count)
    {
        var (offset, limit) = Paging.Skip(Model.Offset, Model.Limit, Paging.Check(count));
        return With(Model with { Offset = offset, Limit = limit });
    }

    /// <summary>Reads the first instance: the answer is one row, or null when there is none.</summary>
    public OneQuery<T, TRow> One() => new(Model with { Limit = 1, One = true }, Plan);

    /// <summary>Reads one node: the answer is its row, or null when there is no such node. For <c>null</c> the answer is null.</summary>
    /// <param name="node">Its IRI, a prefixed name, a reference, or a context.</param>
    public OneQuery<T, TRow> For(NodeId? node)
    {
        var subject = node?.ToSubject(Iris.Resolve);
        return new(Model with { Subject = subject, Subjects = null, One = true, NullSubject = subject is null }, Plan);
    }

    /// <summary>Reads all instances, also after <c>For</c> or a list of nodes.</summary>
    public SelectQuery<T, TRow> ForAll() => new(Model with { Subjects = null, Subject = null, One = false, NullSubject = false }, Plan);

    /// <summary>Reads these nodes. An empty array is nobody: the answer is an empty list, and nothing is sent.</summary>
    public SelectQuery<T, TRow> ForAll(params NodeId[] nodes) => ForAll((IEnumerable<NodeId>)nodes);

    /// <summary>Reads these nodes. An empty list is nobody: the answer is an empty list, and nothing is sent.</summary>
    public SelectQuery<T, TRow> ForAll(IEnumerable<NodeId> nodes)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        ImmutableArray<Term> subjects = [.. nodes.Select(n => n.ToSubject(Iris.Resolve))];
        return new(Model with { Subjects = subjects, Subject = null, One = false, NullSubject = subjects.IsEmpty }, Plan);
    }

    /// <summary>Reads these nodes. An empty list is nobody: the answer is an empty list, and nothing is sent.</summary>
    public SelectQuery<T, TRow> ForAll(IEnumerable<string> ids)
    {
        ArgumentNullException.ThrowIfNull(ids);
        return ForAll(ids.Select(id => new NodeId(id)));
    }

    /// <summary>Reads from these named graphs only. <see cref="Graphs"/> has the names every store knows.</summary>
    /// <param name="graphs">Absolute IRIs.</param>
    public TSelf From(params NodeId[] graphs) => With(Model with { Graphs = GraphNames.Read(graphs) });

    /// <summary>
    /// Groups the instances by a value, or by several with <c>new { … }</c>. In a query expression: <c>group p by p.Hobby into g</c>.
    /// </summary>
    public GroupQuery<TKey, T> GroupBy<TKey>(Expression<Func<T, TKey>> key)
    {
        ArgumentNullException.ThrowIfNull(key);
        if (Model.Fields is not null)
        {
            throw new QueryException("GroupBy cannot come after Select: a grouped row holds keys and aggregates only. Group first, then select.");
        }

        return GroupQuery<TKey, T>.Of(Model, key);
    }

    /// <summary>Counts the instances. The selection, sorting and paging have no part in it.</summary>
    public CountQuery Count() => new(Model);

    /// <summary>Whether there is any instance. The selection, sorting and paging have no part in it.</summary>
    public AskQuery Exists() => new(Model.Shape, Model);

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Select(Model);

    LinkedQuery ITransactional.WithTransaction(string id) => Self(Model with { TransactionId = id });

    internal sealed override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        if (Plan.Problem is { } problem)
        {
            throw new QueryException(problem);
        }

        // Nobody, or not known yet who: there is nothing to ask.
        var answer = IsAnswered ? default
            : await SendAsync(dataset, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        return Read(answer);
    }

    /// <summary>The same kind of query about something else.</summary>
    private protected abstract TSelf Self(SelectModel model);

    private protected abstract object? Read(JsonElement answer);

    private TSelf With(SelectModel model) => Self(model);

    private TSelf Exclude(Exclusion exclusion) => With(Model with { Minus = Model.Minus.Add(exclusion) });

    private TSelf Sort<TKey>(Expression<Func<T, TKey>> key, bool descending, bool isFirst)
    {
        ArgumentNullException.ThrowIfNull(key);
        var term = Translator.SortKey(key, new PathTerm(Model.Shape));
        if (Terms.Contains(term, Terms.IsAggregate))
        {
            throw new QueryException($"`{Local.Show(key.Body)}` cannot be sorted by: it is an aggregate. Group first, then sort the groups.");
        }

        if (term is PathTerm { Last.List: true } or CallTerm { Arguments: [ContextPathTerm] } or not (PathTerm or CallTerm))
        {
            throw new QueryException($"`{Local.Show(key.Body)}` cannot be sorted by: it is no single value of the node.");
        }

        return With(Model with { Sort = isFirst ? [new SortKey(term, descending)] : Model.Sort.Add(new SortKey(term, descending)) });
    }
}

/// <summary>Reads instances of a shape, as a list of rows.</summary>
/// <typeparam name="T">The shape.</typeparam>
/// <typeparam name="TRow">What one instance becomes.</typeparam>
public sealed class SelectQuery<T, TRow> : ShapeQuery<T, TRow, IReadOnlyList<TRow>, SelectQuery<T, TRow>>
    where T : Shape
{
    internal SelectQuery(SelectModel model, RowPlan plan)
        : base(model, plan)
    {
    }

    internal static SelectQuery<T, T> All(ShapeMetadata shape) => new(new SelectModel(shape), new NodePlan(shape, typeof(T), isWhole: false));

    /// <summary>
    /// Selects fields, instead of those selected before. What the lambda gives is the type of a row: one value, an object of
    /// several, <c>new { p.Name, p.Age }</c>, or an array of them.
    /// </summary>
    public SelectQuery<T, TNew> Select<TNew>(Expression<Func<T, TNew>> fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return Selecting<TNew>(Translator.Fields(fields, Model.Shape));
    }

    /// <summary>Selects fields by label or dotted path.</summary>
    public SelectQuery<T, Row> Select(IEnumerable<string> labels)
    {
        ArgumentNullException.ThrowIfNull(labels);
        return Selecting<Row>(new([.. labels.Select(label => new Field(Selections.Path(Model.Shape, label)))], new LabelsPlan(Model.Shape)));
    }

    /// <summary>Selects the fields of a field set.</summary>
    public SelectQuery<T, Row> Select(FieldSet fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return Model.Shape.IsOrExtends(fields.Shape)
            ? Selecting<Row>(new(fields.Fields, new LabelsPlan(Model.Shape)))
            : throw new QueryException($"The field set belongs to {fields.Shape.Name}, not to {Model.Shape.Name}.");
    }

    /// <summary>Selects every property of the shape: a row is an instance of the class.</summary>
    public SelectQuery<T, T> SelectAll() => Selecting<T>(Selections.All(Model.Shape));

    private SelectQuery<T, TNew> Selecting<TNew>(Selection selection) => new(Model with { Fields = selection.Fields }, selection.Plan);

    private protected override SelectQuery<T, TRow> Self(SelectModel model) => new(model, Plan);

    private protected override object Read(JsonElement answer) =>
        (IsAnswered ? [] : AnswerReader.Rows(answer, this)).Select(row => (TRow)RowPlan.ReadRow(Plan, row.Value, row.Place)!).ToList();
}

/// <summary>Reads one instance of a shape: its row, or null.</summary>
/// <typeparam name="T">The shape.</typeparam>
/// <typeparam name="TRow">What the instance becomes.</typeparam>
public sealed class OneQuery<T, TRow> : ShapeQuery<T, TRow, TRow?, OneQuery<T, TRow>>
    where T : Shape
{
    internal OneQuery(SelectModel model, RowPlan plan)
        : base(model, plan)
    {
    }

    /// <summary>
    /// Selects fields, instead of those selected before. What the lambda gives is the type of a row: one value, an object of
    /// several, <c>new { p.Name, p.Age }</c>, or an array of them.
    /// </summary>
    public OneQuery<T, TNew> Select<TNew>(Expression<Func<T, TNew>> fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return Selecting<TNew>(Translator.Fields(fields, Model.Shape));
    }

    /// <summary>Selects fields by label or dotted path.</summary>
    public OneQuery<T, Row> Select(IEnumerable<string> labels)
    {
        ArgumentNullException.ThrowIfNull(labels);
        return Selecting<Row>(new([.. labels.Select(label => new Field(Selections.Path(Model.Shape, label)))], new LabelsPlan(Model.Shape)));
    }

    /// <summary>Selects the fields of a field set.</summary>
    public OneQuery<T, Row> Select(FieldSet fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        return Model.Shape.IsOrExtends(fields.Shape)
            ? Selecting<Row>(new(fields.Fields, new LabelsPlan(Model.Shape)))
            : throw new QueryException($"The field set belongs to {fields.Shape.Name}, not to {Model.Shape.Name}.");
    }

    /// <summary>Selects every property of the shape: a row is an instance of the class.</summary>
    public OneQuery<T, T> SelectAll() => Selecting<T>(Selections.All(Model.Shape));

    private OneQuery<T, TNew> Selecting<TNew>(Selection selection) => new(Model with { Fields = selection.Fields }, selection.Plan);

    private protected override OneQuery<T, TRow> Self(SelectModel model) => new(model, Plan);

    private protected override object? Read(JsonElement answer)
    {
        if (IsAnswered || answer.ValueKind == JsonValueKind.Null)
        {
            // A 0 or a false would be a value nobody stored.
            return default(TRow) is null ? null : throw Place.Answer.Wrong(
                $"is no node, and {AnswerReader.NameOf(typeof(TRow))} has no room for that. Select ({AnswerReader.NameOf(typeof(TRow))}?)… to get null.");
        }

        AnswerReader.RequireNode(answer, Model.Subject);
        return RowPlan.ReadRow(Plan, answer, Place.Answer);
    }
}

/// <summary>Counts nodes.</summary>
public sealed class CountQuery : LinkedQuery<long>, ITransactional
{
    private readonly SelectModel _model;

    internal CountQuery(SelectModel model) => _model = !model.Shape.IsRoot
        ? model
        : throw new QueryException("Shape has no instances of its own to count: count those of a shape that derives from it.");

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata Route => _model.Shape;

    internal override IReadOnlyList<string> Features => QueryEncoder.ConditionFeatures(_model);

    internal override bool IsAnswered => _model.IsAboutNobody;

    /// <summary>Counts in these named graphs only.</summary>
    public CountQuery From(params NodeId[] graphs) => new(_model with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Count(_model);

    LinkedQuery ITransactional.WithTransaction(string id) => new CountQuery(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        if (IsAnswered)
        {
            return 0L;
        }

        // A failure that reads as 0 would look like an empty store.
        var answer = await SendAsync(dataset, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        return answer.ValueKind == JsonValueKind.Number && answer.TryGetDecimal(out var count) && decimal.IsInteger(count) && count is >= 0 and <= long.MaxValue
            ? (long)count
            : throw Place.Answer.Wrong("is no count: a whole number of 0 or more was expected.");
    }
}

/// <summary>Asks whether a node exists.</summary>
public sealed class AskQuery : LinkedQuery<bool>, ITransactional
{
    private readonly ShapeMetadata? _shape;
    private readonly SelectModel _model;

    internal AskQuery(ShapeMetadata? shape, SelectModel model) =>
        (_shape, _model) = (shape is { IsRoot: true } && (model.Subject is not null || model is { NullSubject: true, Subjects: null }) ? null : shape, model);

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _shape;

    internal override IReadOnlyList<string> Features => QueryEncoder.ConditionFeatures(_model);

    internal override bool IsAnswered => _model.IsAboutNobody;

    /// <summary>Asks in these named graphs only.</summary>
    public AskQuery From(params NodeId[] graphs) => new(_shape, _model with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => QueryEncoder.Ask(_shape, _model);

    LinkedQuery ITransactional.WithTransaction(string id) => new AskQuery(_shape, _model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        if (IsAnswered)
        {
            return false;
        }

        if (dataset is not null || _shape is not null)
        {
            return await AskAsync(dataset ?? LinkedStorage.RequireDataset(_shape), cancellationToken).ConfigureAwait(false);
        }

        // Without a shape nothing says where the node is: a dataset that cannot be asked makes the answer unknown, not false.
        foreach (var known in LinkedStorage.RequireDatasets())
        {
            if (await AskAsync(known, cancellationToken).ConfigureAwait(false))
            {
                return true;
            }
        }

        return false;
    }

    private async Task<bool> AskAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        if (dataset.Supports.Contains(QueryFeatures.Ask))
        {
            var answer = await SendAsync(dataset, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
            return answer.ValueKind switch
            {
                JsonValueKind.True => true,
                JsonValueKind.False => false,
                _ => throw Place.Answer.Wrong($"is {AnswerReader.Kind(answer)}, and an ask is answered with true or false."),
            };
        }

        // The same pattern as a select of one.
        QueryFeatures.Require(dataset, _shape is null ? [QueryFeatures.Ask] : _model.TransactionId is null ? Features : [.. Features, QueryFeatures.Transactions]);
        var select = QueryEncoder.Select(_model with { Shape = _shape!, Fields = null, Sort = [], Offset = null, Limit = 1, One = _model.Subject is not null });
        var row = await dataset.ReadQueryAsync(select, cancellationToken).ConfigureAwait(false);
        return row.ValueKind switch
        {
            JsonValueKind.Null or JsonValueKind.Undefined => false,
            JsonValueKind.Array => row.GetArrayLength() > 0,
            JsonValueKind.Object => true,
            _ => throw Place.Answer.Wrong($"is {AnswerReader.Kind(row)}, and rows were expected."),
        };
    }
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

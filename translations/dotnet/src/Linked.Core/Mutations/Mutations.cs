using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>Creates a node. The answer is the node, with its new id and the values that were given.</summary>
/// <typeparam name="T">The shape, or <see cref="Row"/> for one known only when the program runs.</typeparam>
public sealed class CreateQuery<T> : LinkedQuery<T>, ITransactional
{
    private readonly WriteModel _model;

    private CreateQuery(WriteModel model) => _model = model;

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _model.Shape;

    /// <summary>Gives the new node an IRI of your choice. Without one, the store makes it.</summary>
    public CreateQuery<T> WithId(string id)
    {
        ArgumentException.ThrowIfNullOrEmpty(id);
        return new(_model with { Data = _model.Data with { Id = id } });
    }

    /// <inheritdoc/>
    public override string ToJson()
    {
        Validation.Check(_model.Data, _model.Shape, isComplete: true);
        return MutationEncoder.Write(_model);
    }

    internal static CreateQuery<T> Of(ShapeMetadata shape, LambdaExpression node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return Of(shape, Translator.Data(node, shape));
    }

    internal static CreateQuery<T> Of(ShapeMetadata shape, DescriptionTerm data) =>
        new(new WriteModel("create", shape, WriteData.Checked(shape, data)));

    LinkedQuery ITransactional.WithTransaction(string id) => new CreateQuery<T>(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        dataset ??= LinkedStorage.RequireDataset(Route);
        var node = await SendAsync(dataset, (d, json, token) => d.CreateQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        var id = AnswerReader.Id(node, Place.Answer);
        if (dataset is RemoteDataset && _model.Data.Id is { } asked)
        {
            // Another kind of store may give the node an id of its own.
            AnswerReader.RequireNode(node, new ReferenceTerm(asked));
        }

        return typeof(T) == typeof(Row)
            ? new Row(node, _model.Shape, Place.Answer)
            : NodePlan.Fill(node, id, Place.Answer, _model.Shape, mustHaveAll: false);
    }
}

/// <summary>Changes nodes: one, those that meet a condition, or all. For several, a store does not answer which they were.</summary>
/// <typeparam name="T">The shape.</typeparam>
public sealed class UpdateQuery<T> : LinkedQuery, ITransactional
    where T : Shape
{
    private readonly WriteModel _model;

    internal UpdateQuery(WriteModel model) => _model = model;

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _model.Shape;

    internal override IReadOnlyList<string> Features => Terms.Extensions([_model.Data, _model.Where]);

    /// <summary>Changes one node.</summary>
    public UpdateOneQuery For(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        RequireNoTarget();
        return new(_model with { Target = node.ToSubject(Iris.ResolveTarget) });
    }

    /// <summary>Changes every instance.</summary>
    public UpdateQuery<T> ForAll()
    {
        RequireNoTarget();
        return new(_model with { All = true });
    }

    /// <summary>Changes only the instances that meet a condition, and those given before.</summary>
    public UpdateQuery<T> Where(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.Condition(condition, _model.Shape)
            ?? throw new QueryException("This condition holds for every node. To change them all, say so with ForAll().");
        return new(_model with { All = false, Where = _model.Where is null ? term : Terms.And(_model.Where, term) });
    }

    /// <inheritdoc/>
    public override string ToJson()
    {
        if (_model is { Target: null, All: false, Where: null })
        {
            throw new QueryException("An update needs a target: For(node), Where(condition) or ForAll().");
        }

        Validation.Check(_model.Data, _model.Shape, isComplete: false);
        return MutationEncoder.Write(_model);
    }

    LinkedQuery ITransactional.WithTransaction(string id) => new UpdateQuery<T>(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        AnswerReader.RequireDone(await SendAsync(dataset, (d, json, token) => d.UpdateQueryAsync(json, token), cancellationToken).ConfigureAwait(false));
        return null;
    }

    // Only one of them fits in the JSON, and dropping the other would change more nodes than the program says.
    private void RequireNoTarget()
    {
        if (_model.All || _model.Where is not null)
        {
            throw new QueryException("An update has one target: For(node), Where(…) or ForAll(). To check a node first, use Where(p => p.Id == node && …).");
        }
    }
}

/// <summary>Changes one node, or creates it. The answer has the values that were given, by their labels; a computed one is null.</summary>
public sealed class UpdateOneQuery : LinkedQuery<Row>, ITransactional
{
    private readonly WriteModel _model;

    internal UpdateOneQuery(WriteModel model) => _model = model;

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _model.Shape;

    internal override IReadOnlyList<string> Features => Terms.Extensions([_model.Data, _model.Where]);

    /// <inheritdoc/>
    public override string ToJson()
    {
        Validation.Check(_model.Data, _model.Shape, isComplete: false);
        return MutationEncoder.Write(_model);
    }

    LinkedQuery ITransactional.WithTransaction(string id) => new UpdateOneQuery(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        var node = await SendAsync(dataset, (d, json, token) => d.UpdateQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        AnswerReader.RequireNode(node, _model.Target);
        return new LabelsPlan(_model.Shape).Read(node, Place.Answer);
    }
}

/// <summary>Changes a node, or creates it when it does not exist: say which with <see cref="For"/>.</summary>
public sealed class UpsertQuery : LinkedQuery
{
    private readonly WriteModel _model;

    internal UpsertQuery(WriteModel model) => _model = model;

    /// <summary>The node.</summary>
    public UpdateOneQuery For(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return new(_model with { Target = node.ToSubject(Iris.ResolveTarget) });
    }

    /// <summary>Not complete yet.</summary>
    /// <exception cref="QueryException">Always: an upsert needs its node.</exception>
    public override string ToJson() => throw new QueryException("An upsert needs its node: For(node).");

    internal override Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken) => Task.FromException<object?>(new QueryException(
        "An upsert needs its node: For(node)."));
}

/// <summary>What was deleted.</summary>
/// <param name="Deleted">The ids of the nodes.</param>
/// <param name="Count">How many.</param>
public sealed record DeleteResult(IReadOnlyList<string> Deleted, long Count);

/// <summary>Deletes nodes by their ids.</summary>
public sealed class DeleteQuery : LinkedQuery<DeleteResult>, ITransactional
{
    private readonly DeleteModel _model;

    private DeleteQuery(DeleteModel model) => _model = model;

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _model.Shape;

    internal override IReadOnlyList<string> Features => _model.Shape is null ? [QueryFeatures.ShapelessDelete] : [];

    /// <inheritdoc/>
    /// <exception cref="QueryException">There is no node to delete. Said here and not before, so that it ends the transaction the delete is in.</exception>
    public override string ToJson() => _model.Ids.IsEmpty
        ? throw new QueryException("Delete needs at least one node. To delete them all, use DeleteAll().")
        : MutationEncoder.Write(_model);

    /// <param name="shape">The root for nodes of any type.</param>
    /// <param name="nodes">At least one.</param>
    internal static DeleteQuery OfNodes(ShapeMetadata shape, IEnumerable<NodeId> nodes)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        var ids = nodes.ToArray();
        if (Array.IndexOf(ids, null) >= 0)
        {
            throw new QueryException("Delete got a null in the place of a node.");
        }

        return new(new DeleteModel(shape.IsRoot ? null : shape) { Ids = [.. ids.Select(n => n.ToTerm(Iris.ResolveTarget))] });
    }

    /// <summary>The same delete, leaving the links of other nodes to these: they are written again right after.</summary>
    internal DeleteQuery KeepingIncoming() => new(_model with { KeepIncoming = true });

    LinkedQuery ITransactional.WithTransaction(string id) => new DeleteQuery(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        // Without a shape it would delete in every dataset, so it is sent only where one is meant.
        dataset ??= _model.Shape is null ? LinkedStorage.RequireOnlyDataset("a delete without a shape") : null;
        var answer = await SendAsync(dataset, (d, json, token) => d.DeleteQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        var deleted = AnswerReader.Field(answer, "deleted", Place.Answer);
        var place = Place.Answer.Field("deleted");
        var ids = AnswerReader.Items(deleted, place).Select(node => AnswerReader.Id(node.Value, node.Place)).ToList();
        var asked = _model.Ids.OfType<ReferenceTerm>().Select(r => r.Id).ToHashSet(StringComparer.Ordinal);
        if (asked.Count == _model.Ids.Length && asked.All(Prefix.IsFullIri) && ids.Find(id => !asked.Contains(id)) is { } other)
        {
            throw place.Wrong($"has <{other}>, which the query did not name.");
        }

        var counted = Place.Answer.Field("count");
        var count = (long)AnswerReader.Read(AnswerReader.Field(answer, "count", Place.Answer), typeof(long), counted)!;
        return count >= 0 ? new DeleteResult(ids, count) : throw counted.Wrong($"is {count}.");
    }
}

/// <summary>Deletes the instances of a shape: all, or those that meet a condition. A store does not answer which they were.</summary>
/// <typeparam name="T">The shape.</typeparam>
public sealed class DeleteManyQuery<T> : LinkedQuery, ITransactional
    where T : Shape
{
    private readonly DeleteModel _model;

    private DeleteManyQuery(DeleteModel model) => _model = model;

    string? ITransactional.TransactionId => _model.TransactionId;

    internal override ShapeMetadata? Route => _model.Shape;

    internal override IReadOnlyList<string> Features => Terms.Extensions([_model.Where]);

    /// <summary>Deletes only the instances that meet this condition too.</summary>
    public DeleteManyQuery<T> Where(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.Condition(condition, _model.Shape!)
            ?? throw new QueryException("This condition holds for every node. To delete them all, say so with DeleteAll().");
        return new(_model with { All = false, Where = _model.Where is null ? term : Terms.And(_model.Where, term) });
    }

    /// <inheritdoc/>
    public override string ToJson() => MutationEncoder.Write(_model);

    internal static DeleteManyQuery<T> OfAll(ShapeMetadata shape) => new(new DeleteModel(WriteData.Writable(shape)) { All = true });

    LinkedQuery ITransactional.WithTransaction(string id) => new DeleteManyQuery<T>(_model with { TransactionId = id });

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        AnswerReader.RequireDone(await SendAsync(dataset, (d, json, token) => d.DeleteQueryAsync(json, token), cancellationToken).ConfigureAwait(false));
        return null;
    }
}

/// <summary>The data of creates, updates and upserts.</summary>
internal static class WriteData
{
    public static WriteModel Update(string operation, ShapeMetadata shape, LambdaExpression changes)
    {
        ArgumentNullException.ThrowIfNull(changes);
        return Update(operation, shape, Translator.Data(changes, shape));
    }

    public static WriteModel Update(string operation, ShapeMetadata shape, DescriptionTerm data) =>
        data.Id is not null ? throw new QueryException("The changes cannot hold an Id: name the node with For(node).")
        : Overwrites(data) is { } node ? throw new QueryException(
            $"The changes hold <{node}> as an object, and would write all its values over what is stored. Refer to it, Node.Ref(…), and change it in an update of its own.")
        : new WriteModel(operation, shape, Checked(shape, data));

    /// <summary>The first existing node among the values that is given by an object: which of its values were set is not known.</summary>
    private static string? Overwrites(Term value)
    {
        Depth.Check();
        return value switch
        {
            DescriptionTerm { IsObject: true, Id: { } id } => id,
            DescriptionTerm node => node.Properties.Select(p => Overwrites(p.Value)).FirstOrDefault(id => id is not null),
            ListTerm list => list.Items.Select(Overwrites).FirstOrDefault(id => id is not null),
            SetChangeTerm change => (change.Added ?? []).Select(Overwrites).FirstOrDefault(id => id is not null),
            _ => null,
        };
    }

    public static DescriptionTerm Checked(ShapeMetadata shape, DescriptionTerm data) =>
        Writable(shape) == (data.Shape ?? shape)
            ? data with { Shape = shape }
            : throw new QueryException($"The data is a {data.Shape!.Name}, but this is a query on {shape.Name}. Use {data.Shape.Type.Name}.Create or {data.Shape.Type.Name}.Update.");

    public static ShapeMetadata Writable(ShapeMetadata shape) =>
        shape.IsOrExtends(Shapes.Get<NamedGraph>())
            ? throw new QueryException("The record of a graph changes with the graph: use Graph.Create, Graph.Update or Graph.Drop.")
            : shape;
}

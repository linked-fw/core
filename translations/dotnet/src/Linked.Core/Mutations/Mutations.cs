using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>Creates a node.</summary>
public sealed class CreateQuery : TransactionalQuery
{
    private readonly WriteModel _model;

    private CreateQuery(WriteModel model) => _model = model;

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>Gives the new node an IRI of your choice. Without one, the store makes it.</summary>
    public CreateQuery WithId(string id)
    {
        ArgumentException.ThrowIfNullOrEmpty(id);
        return new(Open(_model) with { Data = _model.Data with { Id = id } });
    }

    /// <inheritdoc/>
    public override string ToJson()
    {
        Validation.Check(_model.Data, _model.Shape, isComplete: true);
        return MutationEncoder.Write(_model);
    }

    internal static CreateQuery Of(ShapeMetadata shape, LambdaExpression node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return Of(shape, Translator.Data(node, shape));
    }

    internal static CreateQuery Of(ShapeMetadata shape, DescriptionTerm data) =>
        new(new WriteModel("create", shape, WriteData.Checked(shape, data)));

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new CreateQuery(_model with { TransactionId = transactionId });
}

/// <summary>Changes nodes: one, those that meet a condition, or all.</summary>
/// <typeparam name="T">The shape.</typeparam>
public sealed class UpdateQuery<T> : TransactionalQuery
    where T : Shape
{
    private readonly WriteModel _model;

    internal UpdateQuery(WriteModel model) => _model = model;

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>Changes one node.</summary>
    public UpdateQuery<T> For(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        RequireNoTarget();
        return new(Open(_model) with { Target = node.ToSubject(Iris.ResolveTarget) });
    }

    /// <summary>Changes every instance.</summary>
    public UpdateQuery<T> ForAll()
    {
        RequireNoTarget();
        return new(Open(_model) with { All = true });
    }

    /// <summary>Changes the instances that meet a condition, and those given before.</summary>
    public UpdateQuery<T> Where(Expression<Func<T, bool>> condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        var term = Translator.WriteCondition(condition, _model.Shape)
            ?? throw new QueryException("This condition holds for every node. To change them all, say so with ForAll().");
        RequireNoTarget(besides: _model.Where);
        return new(Open(_model) with { Where = _model.Where is null ? term : Terms.And(_model.Where, term) });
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

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new UpdateQuery<T>(_model with { TransactionId = transactionId });

    // In core the last target replaces the others, so a condition written first would vanish and more nodes would change.
    private void RequireNoTarget(Term? besides = null)
    {
        if (_model.Target is not null || _model.All || _model.Where != besides)
        {
            throw new QueryException("An update has one target: For(node), Where(…) or ForAll(). To check a node first, use Where(p => p.Id == node && …).");
        }
    }
}

/// <summary>Changes a node, or creates it when it does not exist.</summary>
public sealed class UpsertQuery : TransactionalQuery
{
    private readonly WriteModel _model;

    internal UpsertQuery(WriteModel model) => _model = model;

    private protected override string? TransactionId => _model.TransactionId;

    /// <summary>The node.</summary>
    public UpsertQuery For(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return new(Open(_model) with { Target = node.ToSubject(Iris.ResolveTarget) });
    }

    /// <inheritdoc/>
    public override string ToJson()
    {
        if (_model.Target is null)
        {
            throw new QueryException("An upsert needs its node: For(node).");
        }

        Validation.Check(_model.Data, _model.Shape, isComplete: false);
        return MutationEncoder.Write(_model);
    }

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new UpsertQuery(_model with { TransactionId = transactionId });
}

/// <summary>Deletes nodes.</summary>
public sealed class DeleteQuery : TransactionalQuery
{
    private readonly DeleteModel _model;

    private DeleteQuery(DeleteModel model) => _model = model;

    private protected override string? TransactionId => _model.TransactionId;

    /// <inheritdoc/>
    public override string ToJson() => MutationEncoder.Write(_model);

    /// <param name="shape">Null for nodes of any type.</param>
    /// <param name="nodes">At least one.</param>
    internal static DeleteQuery OfNodes(ShapeMetadata? shape, NodeId[] nodes)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        if (Array.IndexOf(nodes, null) >= 0)
        {
            throw new QueryException("Delete got a null in the place of a node.");
        }

        return nodes.Length == 0
            ? throw new QueryException("Delete needs at least one node. To delete them all, use DeleteAll().")
            : new(new DeleteModel(shape?.Type == typeof(Shape) ? null : shape) { Ids = [.. nodes.Select(n => n.ToTerm(Iris.ResolveTarget))] });
    }

    /// <summary>The same delete, leaving the links of other nodes to these: they are written again right after.</summary>
    internal DeleteQuery KeepingIncoming() => new(_model with { KeepIncoming = true });

    internal static DeleteQuery OfAll(ShapeMetadata shape) => new(new DeleteModel(WriteData.Writable(shape)) { All = true });

    internal static DeleteQuery OfMatches(ShapeMetadata shape, LambdaExpression condition)
    {
        ArgumentNullException.ThrowIfNull(condition);
        return new(new DeleteModel(WriteData.Writable(shape))
        {
            Where = Translator.WriteCondition(condition, shape)
                ?? throw new QueryException("This condition holds for every node. To delete them all, say so with DeleteAll()."),
        });
    }

    private protected override TransactionalQuery WithTransaction(string transactionId) =>
        new DeleteQuery(_model with { TransactionId = transactionId });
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
            : throw new QueryException($"The data is a {data.Shape!.Name}, but this is a query on {shape.Name}. Use Linked<{data.Shape.Type.Name}>.");

    public static ShapeMetadata Writable(ShapeMetadata shape) =>
        typeof(NamedGraph).IsAssignableFrom(shape.Type)
            ? throw new QueryException("The record of a graph changes with the graph: use Graph.Create, Graph.Update or Graph.Drop.")
            : shape;
}

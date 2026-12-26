using System.Linq.Expressions;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// Queries on a shape known only when the program runs. Expressions read properties by label:
/// <c>shape.Select(p =&gt; p.Get&lt;string&gt;("name"))</c>. <see cref="Shapes.Open(string)"/> gives one.
/// </summary>
public sealed class DynamicShape
{
    internal DynamicShape(ShapeMetadata metadata) => Metadata = metadata;

    /// <summary>What is known about the shape.</summary>
    public ShapeMetadata Metadata { get; }

    /// <summary>The instances of the shape: a row has the id of one.</summary>
    public SelectQuery<Shape, Shape> Select() => SelectQuery<Shape, Shape>.All(Metadata);

    /// <summary>Selects fields.</summary>
    public SelectQuery<Shape, TRow> Select<TRow>(Expression<Func<Shape, TRow>> fields) => Select().Select(fields);

    /// <summary>Selects fields by label or dotted path.</summary>
    public SelectQuery<Shape, Row> Select(IEnumerable<string> labels) => Select().Select(labels);

    /// <summary>Selects the fields of a field set.</summary>
    public SelectQuery<Shape, Row> Select(FieldSet fields) => Select().Select(fields);

    /// <summary>Selects every property of the shape.</summary>
    public SelectQuery<Shape, Row> SelectAll() => Select(FieldSet.Of(Metadata, Selections.All(Metadata).Fields));

    /// <summary>Counts the instances.</summary>
    public CountQuery Count() => Select().Count();

    /// <summary>Whether a node is an instance of the shape.</summary>
    public AskQuery Exists(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return Select().For(node).Exists();
    }

    /// <summary>Creates a node.</summary>
    public CreateQuery<Row> Create(NodeData data)
    {
        ArgumentNullException.ThrowIfNull(data);
        return CreateQuery<Row>.Of(Metadata, Values.Describe(data));
    }

    /// <summary>Changes a node: <c>Update(p =&gt; new NodeData { { "age", p.Get&lt;int&gt;("age") + 1 } })</c>.</summary>
    public UpdateQuery<Shape> Update(Expression<Func<Shape, NodeData>> changes) => new(WriteData.Update("update", Metadata, changes));

    /// <summary>Changes a node.</summary>
    public UpdateQuery<Shape> Update(NodeData changes)
    {
        ArgumentNullException.ThrowIfNull(changes);
        return new(WriteData.Update("update", Metadata, Values.Describe(changes)));
    }

    /// <summary>Changes a node, or creates it when it does not exist.</summary>
    public UpsertQuery Upsert(NodeData changes)
    {
        ArgumentNullException.ThrowIfNull(changes);
        return new(WriteData.Update("upsert", Metadata, Values.Describe(changes)));
    }

    /// <summary>Deletes a node.</summary>
    public DeleteQuery Delete(NodeId node) => DeleteQuery.OfNodes(Metadata, [node]);

    /// <summary>Deletes nodes.</summary>
    [OverloadResolutionPriority(1)]
    public DeleteQuery Delete(IEnumerable<NodeId> nodes) => DeleteQuery.OfNodes(Metadata, nodes);

    /// <summary>Deletes these nodes, named by their IRIs or prefixed names.</summary>
    public DeleteQuery Delete(IEnumerable<string> ids) => Delete(NodeId.All(ids));

    /// <summary>Deletes every instance.</summary>
    public DeleteManyQuery<Shape> DeleteAll() => DeleteManyQuery<Shape>.OfAll(Metadata);

    /// <summary>Deletes the instances that meet a condition.</summary>
    public DeleteManyQuery<Shape> DeleteWhere(Expression<Func<Shape, bool>> condition) => DeleteAll().Where(condition);
}

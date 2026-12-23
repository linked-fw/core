using System.Diagnostics.CodeAnalysis;
using System.Linq.Expressions;

namespace Linked;

/// <summary>
/// Every query on a shape starts here: <c>Linked&lt;Person&gt;.Select(p =&gt; new { p.Name }).Where(p =&gt; p.Age &gt; 17)</c>.
/// </summary>
/// <typeparam name="T">The shape.</typeparam>
[SuppressMessage("Naming", "CA1724", Justification = "The library is called after it.")]
public static class Linked<T>
    where T : Shape
{
    private static ShapeMetadata Metadata => Shapes.Get<T>();

    /// <summary>
    /// The instances of the shape, nothing selected yet. Also the source of a query expression:
    /// <c>from p in Linked&lt;Person&gt;.All where p.Age &gt; 17 select p.Name</c>.
    /// </summary>
    public static SelectQuery<T> All => new(new SelectModel(Metadata));

    /// <summary>Selects fields: one value, an array of values, or <c>new { … }</c> to name them.</summary>
    public static SelectQuery<T> Select(Expression<Func<T, object?>> fields) => All.Select(fields);

    /// <summary>Selects fields by label or dotted path.</summary>
    public static SelectQuery<T> Select(params string[] labels) => All.Select(labels);

    /// <summary>Selects the fields of a field set.</summary>
    public static SelectQuery<T> Select(FieldSet fields) => All.Select(fields);

    /// <summary>Selects every property of the shape.</summary>
    public static SelectQuery<T> SelectAll() => All.SelectAll();

    /// <summary>The instances that meet a condition.</summary>
    public static SelectQuery<T> Where(Expression<Func<T, bool>> condition) => All.Where(condition);

    /// <summary>Counts the instances.</summary>
    public static CountQuery Count() => All.Count();

    /// <summary>Whether a node is an instance of the shape.</summary>
    public static AskQuery Exists(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return All.For(node).Exists();
    }

    /// <summary>Creates a node: <c>Create(() =&gt; new Person { Name = "Moa" })</c>.</summary>
    /// <remarks>The JSON has the properties in the order they are written. Whatever is written is sent, <c>null</c> included.</remarks>
    public static CreateQuery Create(Expression<Func<T>> node) => CreateQuery.Of(Metadata, node);

    /// <summary>Creates a node with the values an instance holds. Absent values and empty lists are left out.</summary>
    public static CreateQuery Create(T node) => CreateQuery.Of(Metadata, Values.Describe(NotNull(node)));

    /// <summary>Creates a node from data known only when the program runs.</summary>
    public static CreateQuery Create(NodeData data) => CreateQuery.Of(Metadata, Values.Describe(NotNull(data)));

    /// <summary>
    /// Changes the properties that are written, computed from the current values where wanted:
    /// <c>Update(p =&gt; new Person { Age = p.Age + 1 }).For(id)</c>.
    /// </summary>
    /// <remarks>
    /// <c>null</c> removes the values. <c>p.Friends.Add(…)</c> and <c>p.Friends.Remove(…)</c> change a relation without replacing it.
    /// </remarks>
    public static UpdateQuery<T> Update(Expression<Func<T, T>> changes) => new(WriteData.Update("update", Metadata, changes));

    /// <summary>Changes the properties an instance has values for. Absent values and empty lists are left as they are in the store.</summary>
    public static UpdateQuery<T> Update(T changes) => new(WriteData.Update("update", Metadata, Values.Describe(NotNull(changes))));

    /// <summary>Changes the properties in data known only when the program runs.</summary>
    public static UpdateQuery<T> Update(NodeData changes) => new(WriteData.Update("update", Metadata, Values.Describe(NotNull(changes))));

    /// <summary>Changes a node, or creates it when it does not exist.</summary>
    public static UpsertQuery Upsert(Expression<Func<T, T>> changes) => new(WriteData.Update("upsert", Metadata, changes));

    /// <summary>Changes a node, or creates it when it does not exist, with the values an instance holds.</summary>
    public static UpsertQuery Upsert(T changes) => new(WriteData.Update("upsert", Metadata, Values.Describe(NotNull(changes))));

    /// <summary>Changes a node, or creates it when it does not exist, with data known only when the program runs.</summary>
    public static UpsertQuery Upsert(NodeData changes) => new(WriteData.Update("upsert", Metadata, Values.Describe(NotNull(changes))));

    /// <summary>Deletes nodes.</summary>
    public static DeleteQuery Delete(params NodeId[] nodes) => DeleteQuery.OfNodes(Metadata, nodes);

    /// <summary>Deletes every instance.</summary>
    public static DeleteQuery DeleteAll() => DeleteQuery.OfAll(Metadata);

    /// <summary>Deletes the instances that meet a condition.</summary>
    public static DeleteQuery DeleteWhere(Expression<Func<T, bool>> condition) => DeleteQuery.OfMatches(Metadata, condition);

    private static TValue NotNull<TValue>(TValue value)
        where TValue : class
    {
        ArgumentNullException.ThrowIfNull(value);
        return value;
    }
}

/// <summary>
/// Queries on a shape known only when the program runs. Expressions read properties by label:
/// <c>shape.Select(p =&gt; p.Get&lt;string&gt;("name"))</c>. <see cref="Shapes.Open(string)"/> gives one.
/// </summary>
public sealed class DynamicShape
{
    internal DynamicShape(ShapeMetadata metadata) => Metadata = metadata;

    /// <summary>What is known about the shape.</summary>
    public ShapeMetadata Metadata { get; }

    /// <summary>The instances of the shape, nothing selected yet.</summary>
    public SelectQuery<Shape> All => new(new SelectModel(Metadata));

    /// <summary>Selects fields.</summary>
    public SelectQuery<Shape> Select(Expression<Func<Shape, object?>> fields) => All.Select(fields);

    /// <summary>Selects fields by label or dotted path.</summary>
    public SelectQuery<Shape> Select(params string[] labels) => All.Select(labels);

    /// <summary>Selects the fields of a field set.</summary>
    public SelectQuery<Shape> Select(FieldSet fields) => All.Select(fields);

    /// <summary>Selects every property of the shape.</summary>
    public SelectQuery<Shape> SelectAll() => All.SelectAll();

    /// <summary>The instances that meet a condition.</summary>
    public SelectQuery<Shape> Where(Expression<Func<Shape, bool>> condition) => All.Where(condition);

    /// <summary>Counts the instances.</summary>
    public CountQuery Count() => All.Count();

    /// <summary>Whether a node is an instance of the shape.</summary>
    public AskQuery Exists(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return All.For(node).Exists();
    }

    /// <summary>Creates a node.</summary>
    public CreateQuery Create(NodeData data)
    {
        ArgumentNullException.ThrowIfNull(data);
        return CreateQuery.Of(Metadata, Values.Describe(data));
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

    /// <summary>Deletes nodes.</summary>
    public DeleteQuery Delete(params NodeId[] nodes) => DeleteQuery.OfNodes(Metadata, nodes);

    /// <summary>Deletes every instance.</summary>
    public DeleteQuery DeleteAll() => DeleteQuery.OfAll(Metadata);

    /// <summary>Deletes the instances that meet a condition.</summary>
    public DeleteQuery DeleteWhere(Expression<Func<Shape, bool>> condition) => DeleteQuery.OfMatches(Metadata, condition);
}

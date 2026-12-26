using System.Diagnostics.CodeAnalysis;
using System.Linq.Expressions;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// The queries of a shape by its type: <c>Linked&lt;Person&gt;.Select(…)</c> is <c>Person.Select(…)</c>, for code that is generic
/// over the shape, and for C# before version 14, which does not see the static methods of <see cref="ShapeQueries"/>.
/// </summary>
/// <typeparam name="T">The shape.</typeparam>
[SuppressMessage("Naming", "CA1724", Justification = "The library is called after it.")]
public static class Linked<T>
    where T : Shape
{
    private static ShapeMetadata Metadata => Shapes.ForQueries<T>();

    /// <inheritdoc cref="ShapeQueries.Select{T}()"/>
    public static SelectQuery<T, T> Select() => SelectQuery<T, T>.All(Metadata);

    /// <inheritdoc cref="ShapeQueries.Select{T, TRow}(Expression{Func{T, TRow}})"/>
    public static SelectQuery<T, TRow> Select<TRow>(Expression<Func<T, TRow>> fields) => Select().Select(fields);

    /// <inheritdoc cref="ShapeQueries.Select{T}(IEnumerable{string})"/>
    public static SelectQuery<T, Row> Select(IEnumerable<string> labels) => Select().Select(labels);

    /// <inheritdoc cref="ShapeQueries.Select{T}(FieldSet)"/>
    public static SelectQuery<T, Row> Select(FieldSet fields) => Select().Select(fields);

    /// <inheritdoc cref="ShapeQueries.SelectAll{T}()"/>
    public static SelectQuery<T, T> SelectAll() => Select().SelectAll();

    /// <inheritdoc cref="ShapeQueries.Match{T}(Func{T, bool})"/>
    public static IReadOnlyList<T> Match(Func<T, bool> condition) => throw MatchAlone();

    /// <inheritdoc cref="ShapeQueries.Match{T}()"/>
    public static IReadOnlyList<T> Match() => throw MatchAlone();

    /// <inheritdoc cref="ShapeQueries.Count{T}()"/>
    public static CountQuery Count() => Select().Count();

    /// <inheritdoc cref="ShapeQueries.Exists{T}(NodeId)"/>
    public static AskQuery Exists(NodeId node)
    {
        ArgumentNullException.ThrowIfNull(node);
        return Select().For(node).Exists();
    }

    /// <inheritdoc cref="ShapeQueries.Create{T}(Expression{Func{T}})"/>
    public static CreateQuery<T> Create(Expression<Func<T>> node) => CreateQuery<T>.Of(Metadata, node);

    /// <inheritdoc cref="ShapeQueries.Create{T}(T)"/>
    public static CreateQuery<T> Create(T node) => CreateQuery<T>.Of(Metadata, Values.Describe(NotNull(node)));

    /// <inheritdoc cref="ShapeQueries.Create{T}(NodeData)"/>
    public static CreateQuery<T> Create(NodeData data) => CreateQuery<T>.Of(Metadata, Values.Describe(NotNull(data)));

    /// <inheritdoc cref="ShapeQueries.Update{T}(Expression{Func{T, T}})"/>
    public static UpdateQuery<T> Update(Expression<Func<T, T>> changes) => new(WriteData.Update("update", Metadata, changes));

    /// <inheritdoc cref="ShapeQueries.Update{T}(NodeData)"/>
    public static UpdateQuery<T> Update(NodeData changes) => new(WriteData.Update("update", Metadata, Values.Describe(NotNull(changes))));

    /// <inheritdoc cref="ShapeQueries.Upsert{T}(Expression{Func{T, T}})"/>
    public static UpsertQuery Upsert(Expression<Func<T, T>> changes) => new(WriteData.Update("upsert", Metadata, changes));

    /// <inheritdoc cref="ShapeQueries.Upsert{T}(NodeData)"/>
    public static UpsertQuery Upsert(NodeData changes) => new(WriteData.Update("upsert", Metadata, Values.Describe(NotNull(changes))));

    /// <inheritdoc cref="ShapeQueries.Delete{T}(NodeId)"/>
    public static DeleteQuery Delete(NodeId node) => DeleteQuery.OfNodes(Metadata, [node]);

    /// <inheritdoc cref="ShapeQueries.Delete{T}(IEnumerable{NodeId})"/>
    [OverloadResolutionPriority(1)]
    public static DeleteQuery Delete(IEnumerable<NodeId> nodes) => DeleteQuery.OfNodes(Metadata, nodes);

    /// <summary>Deletes these nodes, named by their IRIs or prefixed names.</summary>
    public static DeleteQuery Delete(IEnumerable<string> ids) => Delete(NodeId.All(ids));

    /// <summary>Deletes these nodes. Before C# 13 a list written in place, <c>Delete(["a", "b"])</c>, does not say which overload it is for: write <c>Delete("a", "b")</c>.</summary>
    public static DeleteQuery Delete(params NodeId[] nodes) => Delete((IEnumerable<NodeId>)nodes);

    /// <inheritdoc cref="ShapeQueries.DeleteAll{T}()"/>
    public static DeleteManyQuery<T> DeleteAll() => DeleteManyQuery<T>.OfAll(Metadata);

    /// <inheritdoc cref="ShapeQueries.DeleteWhere{T}(Expression{Func{T, bool}})"/>
    public static DeleteManyQuery<T> DeleteWhere(Expression<Func<T, bool>> condition) => DeleteAll().Where(condition);

    private static QueryException MatchAlone() => new(
        $"{typeof(T).Name}.Match(…) is a set inside a lambda of another query. On its own, use {typeof(T).Name}.Select().Where(…).");

    private static TValue NotNull<TValue>(TValue value)
        where TValue : class
    {
        ArgumentNullException.ThrowIfNull(value);
        return value;
    }
}

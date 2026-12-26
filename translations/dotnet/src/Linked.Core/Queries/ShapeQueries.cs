using System.Linq.Expressions;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// Every query starts at the shape: <c>Person.Select(p =&gt; new { p.Name }).Where(p =&gt; p.Age &gt; 17)</c>. These are static
/// methods of each shape class, a class that derives from another shape included, and need C# 14. An older version of C# has
/// <see cref="Linked{T}"/> instead.
/// </summary>
public static class ShapeQueries
{
    /// <typeparam name="T">The shape.</typeparam>
    extension<T>(T)
        where T : Shape
    {
        /// <summary>
        /// The instances of the shape: a row has the id of one. Also the source of a query expression:
        /// <c>from p in Person.Select() where p.Age &gt; 17 select p.Name</c>.
        /// </summary>
        public static SelectQuery<T, T> Select() => Linked<T>.Select();

        /// <summary>
        /// Selects fields. What the lambda gives is the type of a row: one value, an object of several,
        /// <c>new { p.Name, Friends = p.Friends.Select(f =&gt; f.Name) }</c>, or an array of them.
        /// </summary>
        public static SelectQuery<T, TRow> Select<TRow>(Expression<Func<T, TRow>> fields) => Linked<T>.Select(fields);

        /// <summary>Selects fields by label or dotted path: <c>Person.Select(["name", "bestFriend.name"])</c>.</summary>
        public static SelectQuery<T, Row> Select(IEnumerable<string> labels) => Linked<T>.Select(labels);

        /// <summary>Selects the fields of a field set.</summary>
        public static SelectQuery<T, Row> Select(FieldSet fields) => Linked<T>.Select(fields);

        /// <summary>Selects every property of the shape: a row is an instance of the class.</summary>
        public static SelectQuery<T, T> SelectAll() => Linked<T>.SelectAll();

        /// <summary>
        /// Inside a lambda of another query: all nodes of this shape that meet a condition, without a relation to them. It is a set like a
        /// relation: <c>Person.Select(p =&gt; new { p.Name, Articles = Article.Match(a =&gt; a.Author == p).Select(a =&gt; a.Title) })</c>.
        /// </summary>
        public static IReadOnlyList<T> Match(Func<T, bool> condition) => Linked<T>.Match(condition);

        /// <summary>Inside a lambda of another query: all nodes of this shape.</summary>
        public static IReadOnlyList<T> Match() => Linked<T>.Match();

        /// <summary>Counts the instances.</summary>
        public static CountQuery Count() => Linked<T>.Count();

        /// <summary>
        /// Whether a node is an instance of the shape. <c>Shape.Exists(node)</c> asks whether it exists under any type.
        /// </summary>
        public static AskQuery Exists(NodeId node) => Linked<T>.Exists(node);

        /// <summary>Creates a node: <c>Person.Create(() =&gt; new Person { Name = "Moa" })</c>. The answer is the new node.</summary>
        /// <remarks>The JSON has the properties in the order they are written. Whatever is written is sent, <c>null</c> included.</remarks>
        public static CreateQuery<T> Create(Expression<Func<T>> node) => Linked<T>.Create(node);

        /// <summary>Creates a node with the values an instance holds. Absent values and empty lists are left out.</summary>
        public static CreateQuery<T> Create(T node) => Linked<T>.Create(node);

        /// <summary>Creates a node from data known only when the program runs.</summary>
        public static CreateQuery<T> Create(NodeData data) => Linked<T>.Create(data);

        /// <summary>
        /// Changes the properties that are written, computed from the current values where wanted:
        /// <c>Person.Update(p =&gt; new Person { Age = p.Age + 1 }).For(id)</c>.
        /// </summary>
        /// <remarks>
        /// <c>null</c> removes the values. <c>p.Friends.Add(…)</c> and <c>p.Friends.Remove(…)</c> change a relation without replacing it.
        /// </remarks>
        public static UpdateQuery<T> Update(Expression<Func<T, T>> changes) => Linked<T>.Update(changes);

        /// <summary>Changes the properties in data known only when the program runs.</summary>
        public static UpdateQuery<T> Update(NodeData changes) => Linked<T>.Update(changes);

        /// <summary>Changes a node, or creates it when it does not exist.</summary>
        public static UpsertQuery Upsert(Expression<Func<T, T>> changes) => Linked<T>.Upsert(changes);

        /// <summary>Changes a node, or creates it when it does not exist, with data known only when the program runs.</summary>
        public static UpsertQuery Upsert(NodeData changes) => Linked<T>.Upsert(changes);

        /// <summary>Deletes a node. <c>Shape.Delete(node)</c> deletes it whatever its type.</summary>
        public static DeleteQuery Delete(NodeId node) => Linked<T>.Delete(node);

        /// <summary>Deletes nodes: <c>Person.Delete([moa, jinx])</c>.</summary>
        [OverloadResolutionPriority(1)]
        public static DeleteQuery Delete(IEnumerable<NodeId> nodes) => Linked<T>.Delete(nodes);

        /// <summary>Deletes these nodes, named by their IRIs or prefixed names.</summary>
        public static DeleteQuery Delete(IEnumerable<string> ids) => Linked<T>.Delete(ids);

        /// <summary>Deletes every instance.</summary>
        public static DeleteManyQuery<T> DeleteAll() => Linked<T>.DeleteAll();

        /// <summary>Deletes the instances that meet a condition.</summary>
        public static DeleteManyQuery<T> DeleteWhere(Expression<Func<T, bool>> condition) => Linked<T>.DeleteWhere(condition);
    }
}

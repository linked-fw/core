using System.Diagnostics.CodeAnalysis;
using System.Linq.Expressions;

namespace Linked;

/// <summary>
/// The few query functions C# has no word for. They stand inside a query expression and are translated, never run.
/// </summary>
public static class Expr
{
    /// <summary>The time at which the store runs the query. (<c>DateTime.UtcNow</c> is the time at which the query is built.)</summary>
    public static DateTime Now() => throw Unusable();

    /// <summary>The number of matching nodes, outside a grouping. In a grouping, use <c>g.Count()</c>.</summary>
    public static int Count() => throw Unusable();

    /// <summary>The number of different values. In a grouping, use <c>g.Select(p =&gt; p.Name).Distinct().Count()</c>.</summary>
    public static int CountDistinct(object? value) => throw Unusable();

    /// <summary>The lowest value.</summary>
    [return: NotNullIfNotNull(nameof(value))]
    public static T Min<T>(T value) => throw Unusable();

    /// <summary>The highest value.</summary>
    [return: NotNullIfNotNull(nameof(value))]
    public static T Max<T>(T value) => throw Unusable();

    /// <summary>Text joined together. <c>a + b</c> and <c>$"{a}{b}"</c> do the same.</summary>
    public static string Concat(params string?[] parts) => throw Unusable();

    /// <summary>The first of the values that is there. <c>a ?? b</c> does the same.</summary>
    public static T FirstDefined<T>(params T?[] values) => throw Unusable();

    /// <summary>
    /// Whether there is a value, and it is not this one. <c>!=</c> also holds for a node without a value, as in C#.
    /// </summary>
    public static bool HasOther<T>(T value, T other) => throw Unusable();

    /// <summary>Whether there is a value, and it is none of these. <c>!values.Contains(p.Name)</c> also holds for a node without one.</summary>
    public static bool NotOneOf<T>(T value, params T[] values) => throw Unusable();

    /// <summary>Whether there is a value, and it is none of these. <c>!values.Contains(p.Name)</c> also holds for a node without one.</summary>
    public static bool NotOneOf<T>(T value, IEnumerable<T> values) => throw Unusable();

    /// <summary>
    /// Selects a single value only when it meets a condition: <c>Expr.Where(p.Hobby, h =&gt; h == "Chess")</c>. For the
    /// members of a list, use <c>p.Friends.Where(…)</c>.
    /// </summary>
    public static T Where<T>(T value, Func<T, bool> condition) => throw Unusable();

    /// <summary>
    /// A value as the store writes it: <c>paid</c> for <c>InvoiceStatus.Paid</c>, <c>true</c> for a boolean, <c>2024-03-01T00:00:00Z</c> for a
    /// date. <c>ToString()</c> of an enum or a boolean is refused in a query, as C# writes those in another way.
    /// </summary>
    public static string Str(object? value) => throw Unusable();

    /// <summary>The part of the text before the first occurrence of another.</summary>
    public static string Before(string? text, string? separator) => throw Unusable();

    /// <summary>The part of the text after the first occurrence of another.</summary>
    public static string After(string? text, string? separator) => throw Unusable();

    /// <summary>The MD5 hash, in hex.</summary>
    public static string Md5(object? value) => throw Unusable();

    /// <summary>The SHA-256 hash, in hex.</summary>
    public static string Sha256(object? value) => throw Unusable();

    /// <summary>The SHA-512 hash, in hex.</summary>
    public static string Sha512(object? value) => throw Unusable();

    /// <summary>The language of a text, such as <c>en</c>; empty without one.</summary>
    public static string Lang(object? value) => throw Unusable();

    /// <summary>The IRI of the datatype of a literal.</summary>
    public static string Datatype(object? value) => throw Unusable();

    /// <summary>The node whose IRI is this text.</summary>
    public static Shape Iri(object? value) => throw Unusable();

    /// <summary>Whether the value is an IRI.</summary>
    public static bool IsIri(object? value) => throw Unusable();

    /// <summary>Whether the value is a blank node.</summary>
    public static bool IsBlank(object? value) => throw Unusable();

    /// <summary>Whether the value is a literal.</summary>
    public static bool IsLiteral(object? value) => throw Unusable();

    /// <summary>Whether the value is a number.</summary>
    public static bool IsNumeric(object? value) => throw Unusable();

    /// <summary>The time zone of a date as a duration.</summary>
    public static TimeSpan Timezone(object? date) => throw Unusable();

    /// <summary>The time zone of a date as text: <c>Z</c>, <c>+02:00</c> or empty.</summary>
    public static string Tz(object? date) => throw Unusable();

    /// <summary>
    /// In the data of a create or update: no value, also for a required property. (<c>null</c> is refused there.)
    /// </summary>
    public static T Unset<T>() => throw Unusable();

    internal static NotSupportedException Unusable() =>
        new("This method belongs inside a query expression, where it is translated; it cannot be called.");
}

/// <summary>What a query expression can do with the nodes and sets it reads.</summary>
public static class NodeExtensions
{
    /// <summary>The types of the node.</summary>
    public static IEnumerable<Shape> Types(this Shape? node) => throw Expr.Unusable();

    /// <summary>
    /// Any member of the set, to go on with its properties: <c>p.Friends.Each().Name</c> is the names of all friends as one
    /// field, and in a condition holds when some friend meets it. To read them, write <c>p.Friends.Each(f => f.Name)</c>.
    /// </summary>
    public static T Each<T>(this IEnumerable<T>? set) => throw Expr.Unusable();

    /// <summary>
    /// One value of each member of the set, as a list: <c>p.Friends.Each(f => f.Name)</c>. For lists of the members, use
    /// <c>SelectMany</c>; for several values of each, <c>Select</c>.
    /// </summary>
    public static IReadOnlyList<TValue> Each<T, TValue>(this IEnumerable<T>? set, Func<T, TValue> value) => throw Expr.Unusable();

    // In this form the compiler tells p.BestFriend.Select(…) from Person.Select(…).
    /// <typeparam name="T">The shape.</typeparam>
    extension<T>(T? node)
        where T : Shape
    {
        /// <summary>Selects fields of the one node a relation leads to. A set has <c>Select</c> already.</summary>
        public TResult Select<TResult>(Func<T, TResult> fields) => throw Expr.Unusable();

        /// <summary>Selects every property of the node.</summary>
        public T SelectAll() => throw Expr.Unusable();
    }

    /// <summary>Selects every property of the members.</summary>
    public static IEnumerable<T> SelectAll<T>(this IEnumerable<T>? set)
        where T : Shape => throw Expr.Unusable();

    /// <summary>
    /// Names the end of a selected path. A row is kept only when all paths of the select with one name have a node or value in common
    /// there: <c>new { p.Name, Theirs = p.BestFriend.Hobby.SharedAs("hobby"), Own = p.Hobby.SharedAs("hobby") }</c>.
    /// </summary>
    /// <remarks>In a condition it says nothing: compare the two there. Not every store can do it.</remarks>
    public static T SharedAs<T>(this T value, string name) => throw Expr.Unusable();

    /// <summary>
    /// Ends the path at the same node or value as another one, by the path with its name or by the name alone:
    /// <c>p.Hobby.SharedWith(p.BestFriend.Hobby.SharedAs("hobby"))</c> is <c>p.Hobby.SharedAs("hobby")</c>, and so is <c>p.Hobby.SharedWith("hobby")</c>.
    /// </summary>
    public static T SharedWith<T>(this T value, object? other) => throw Expr.Unusable();

    /// <summary>Selects what a component needs of the node, and gives the row its query or field set gives.</summary>
    public static TRow PreloadFor<T, TRow>(this T? node, IFieldSource<TRow> component)
        where T : Shape => throw Expr.Unusable();

    /// <summary>Selects what a component needs of the members, and gives the rows its query or field set gives.</summary>
    public static IEnumerable<TRow> PreloadFor<T, TRow>(this IEnumerable<T>? set, IFieldSource<TRow> component)
        where T : Shape => throw Expr.Unusable();

    /// <summary>
    /// The one value of a property by its label: of a shape known only when the program runs, or <c>label</c>, which every
    /// node has.
    /// </summary>
    public static T Get<T>(this Shape? node, string label) => throw Expr.Unusable();

    /// <summary>All values of a property by its label; <c>type</c> is on every node.</summary>
    public static IEnumerable<T> GetAll<T>(this Shape? node, string label) => throw Expr.Unusable();

    /// <summary>In an update: the values the node has, and these.</summary>
    public static IReadOnlyList<T> Add<T>(this IReadOnlyList<T>? set, params T[] values)
        where T : Shape => throw Expr.Unusable();

    /// <summary>In an update: the values the node has, without these.</summary>
    public static IReadOnlyList<T> Remove<T>(this IReadOnlyList<T>? set, params T[] values)
        where T : Shape => throw Expr.Unusable();
}

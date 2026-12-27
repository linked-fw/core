using System.Collections.Concurrent;
using System.Collections.Immutable;
using System.Reflection;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// A static class whose extension methods are functions of a store: what a package adds to the query language. A dataset is sent a
/// query that calls one only when it lists the name of the extension in <see cref="IDataset.Supports"/>.
/// </summary>
/// <example><code>
/// [QueryExtension("span")]
/// public static class SpanQueries
/// {
///     [QueryFunction("https://example.org/field/overlaps")]
///     public static bool Overlaps(this Span? span, Span? other) => throw QueryExtensions.OnlyInQueries();
///
///     [QueryAggregate("https://example.org/field/hull")]
///     public static Span? Hull(this IEnumerable&lt;Span?> spans) => throw QueryExtensions.OnlyInQueries();
/// }
/// </code>
/// In a query, <c>b.During.Overlaps(other)</c> is then <c>["span.overlaps", …]</c>.
/// </example>
/// <param name="name">The name of the extension: letters and digits, a lower-case letter first.</param>
[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public sealed class QueryExtensionAttribute(string name) : Attribute
{
    /// <summary>The name of the extension.</summary>
    public string Name { get; } = name;
}

/// <summary>A method that is a function of the store. Its first parameter is the value it is called on.</summary>
/// <param name="iri">The IRI of the function.</param>
/// <param name="trailing">IRIs the store gets after the arguments of the query: a unit of measure.</param>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
public sealed class QueryFunctionAttribute(string iri, params string[] trailing) : Attribute
{
    /// <summary>The IRI of the function.</summary>
    public string Iri { get; } = iri;

    /// <summary>IRIs the store gets after the arguments of the query.</summary>
    public IReadOnlyList<string> Trailing { get; } = trailing;

    /// <summary>Its name in the JSON, when that is not the name of the method with a lower-case letter first.</summary>
    public string? Name { get; set; }

    /// <summary>
    /// It is what <c>==</c> and <c>Equals</c> are in a query, for the type of its first parameter: for values that can be the same and
    /// be written differently.
    /// </summary>
    public bool IsEquality { get; set; }
}

/// <summary>A method that is an aggregate of the store: it makes one value of a set, <c>this IEnumerable&lt;…></c>.</summary>
/// <param name="iri">The IRI of the aggregate.</param>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
public sealed class QueryAggregateAttribute(string iri) : Attribute
{
    /// <summary>The IRI of the aggregate.</summary>
    public string Iri { get; } = iri;

    /// <summary>Its name in the JSON, when that is not the name of the method with a lower-case letter first.</summary>
    public string? Name { get; set; }
}

/// <summary>An extension of the query language, as a store needs it to write the calls.</summary>
public sealed class QueryExtensionInfo
{
    internal QueryExtensionInfo(Type type, string name)
    {
        (Type, Name) = (type, name);
        var functions = ImmutableSortedDictionary.CreateBuilder<string, QueryFunctionInfo>(StringComparer.Ordinal);
        var aggregates = ImmutableSortedDictionary.CreateBuilder<string, QueryFunctionInfo>(StringComparer.Ordinal);
        foreach (var method in type.GetMethods(BindingFlags.Public | BindingFlags.Static).OrderBy(m => m.MetadataToken))
        {
            var function = method.GetCustomAttribute<QueryFunctionAttribute>();
            var aggregate = method.GetCustomAttribute<QueryAggregateAttribute>();
            if (function is not null)
            {
                Add(functions, aggregates, method, function.Name, new(function.Iri, function.Trailing));
                if (function.IsEquality)
                {
                    Equality = method.GetParameters().Length == 2 && Equality is null
                        ? $"{Name}.{NameOf(method, function.Name)}"
                        : throw new QueryException($"Query extension '{Name}': one function of two values can be the equality.");
                }
            }

            if (aggregate is not null)
            {
                Add(aggregates, functions, method, aggregate.Name, new(aggregate.Iri, []));
            }
        }

        (Functions, Aggregates) = (functions.ToImmutable(), aggregates.ToImmutable());
        Datatypes = [.. type.Assembly.GetTypes().Where(t => t.GetCustomAttribute<DatatypeAttribute>()?.Extension == type)];
    }

    /// <summary>The name, which is also the feature a dataset lists.</summary>
    public string Name { get; }

    /// <summary>The functions, by their name in the JSON without that of the extension.</summary>
    public IReadOnlyDictionary<string, QueryFunctionInfo> Functions { get; }

    /// <summary>The aggregates, likewise.</summary>
    public IReadOnlyDictionary<string, QueryFunctionInfo> Aggregates { get; }

    /// <summary>The value types that name the extension in their <see cref="DatatypeAttribute"/>.</summary>
    public IReadOnlyList<Type> Datatypes { get; }

    internal Type Type { get; }

    /// <summary>What <c>==</c> of its values calls.</summary>
    internal string? Equality { get; }

    internal static string NameOf(MethodInfo method, string? given) => given ?? char.ToLowerInvariant(method.Name[0]) + method.Name[1..];

    private void Add(
        ImmutableSortedDictionary<string, QueryFunctionInfo>.Builder own, ImmutableSortedDictionary<string, QueryFunctionInfo>.Builder other,
        MethodInfo method, string? given, QueryFunctionInfo call)
    {
        var name = NameOf(method, given);
        if (!QueryExtensions.MemberName().IsMatch(name))
        {
            throw new QueryException($"Query extension '{Name}': \"{name}\" is not a function name.");
        }

        if (other.ContainsKey(name))
        {
            throw new QueryException($"Query extension '{Name}': '{name}' is both a function and an aggregate.");
        }

        if (method.GetParameters().Length == 0 || method.ReturnType == typeof(void))
        {
            throw new QueryException($"Query extension '{Name}': {method.Name} needs a value to be called on and a result.");
        }

        foreach (var iri in call.Trailing.Prepend(call.Iri).Where(iri => !Iris.IsAbsolute(iri)))
        {
            throw new QueryException($"Query extension '{Name}.{name}': \"{iri}\" is not an absolute IRI.");
        }

        // Overloads are one function of the store.
        if (own.TryGetValue(name, out var before) && !(before.Iri == call.Iri && before.Trailing.SequenceEqual(call.Trailing)))
        {
            throw new QueryException($"Query extension '{Name}': '{name}' has two IRIs.");
        }

        own[name] = call;
    }
}

/// <summary>How a store calls a function or an aggregate.</summary>
/// <param name="Iri">Its IRI.</param>
/// <param name="Trailing">IRIs that follow the arguments of the query.</param>
public sealed record QueryFunctionInfo(string Iri, IReadOnlyList<string> Trailing);

/// <summary>The extensions of the query language: static classes with <see cref="QueryExtensionAttribute"/>.</summary>
/// <remarks>
/// A query that calls one needs no registration. Register it when the program starts for what is read without a type to say it: a
/// property that is a <see cref="TypedLiteral"/> or an <c>object</c> then holds the value type of the extension.
/// </remarks>
public static partial class QueryExtensions
{
    private static readonly HashSet<string> OfCore =
    [
        QueryFeatures.GroupBy, QueryFeatures.Min, QueryFeatures.Max, QueryFeatures.ShapelessDelete, QueryFeatures.TriplesPattern, QueryFeatures.Transactions,
        QueryFeatures.Ask, QueryFeatures.Triples, QueryFeatures.TriplesTerms, QueryFeatures.SharedNodes,
    ];

    private static readonly object Gate = new();
    private static readonly ConcurrentDictionary<Type, QueryExtensionInfo> Known = new();
    private static ImmutableSortedDictionary<string, QueryExtensionInfo> _byName = ImmutableSortedDictionary.Create<string, QueryExtensionInfo>(StringComparer.Ordinal);
    private static ImmutableDictionary<string, Type> _byDatatype = ImmutableDictionary.Create<string, Type>(StringComparer.Ordinal);

    /// <summary>The registered extensions, by name.</summary>
    public static IReadOnlyDictionary<string, QueryExtensionInfo> Registered => _byName;

    /// <summary>Adds an extension and its value types. One of the same name is replaced.</summary>
    /// <param name="extension">The static class: <c>typeof(SpanQueries)</c>.</param>
    /// <exception cref="QueryException">A name or an IRI cannot be used, or a datatype belongs to another extension.</exception>
    public static QueryExtensionInfo Register(Type extension)
    {
        ArgumentNullException.ThrowIfNull(extension);
        lock (Gate)
        {
            return Known.TryGetValue(extension, out var known) && _byName.GetValueOrDefault(known.Name) == known ? known : Add(Read(extension));
        }
    }

    /// <summary>What the body of an extension method throws: it is called inside a query expression, where it is translated.</summary>
    public static Exception OnlyInQueries() => Expr.Unusable();

    [GeneratedRegex(@"^[A-Za-z][A-Za-z0-9]*\z")]
    internal static partial Regex MemberName();

    /// <summary>The extension a method belongs to.</summary>
    internal static QueryExtensionInfo? Of(MethodInfo method) => method.DeclaringType is { } type && type.IsDefined(typeof(QueryExtensionAttribute), inherit: false)
        && (method.IsDefined(typeof(QueryFunctionAttribute), inherit: false) || method.IsDefined(typeof(QueryAggregateAttribute), inherit: false))
        ? Get(type) : null;

    /// <summary>What <c>==</c> calls for a C# type, or for the datatype of a property.</summary>
    internal static string? EqualityOf(Type type, string? datatype)
    {
        type = datatype is not null && _byDatatype.TryGetValue(datatype, out var registered) ? registered : type;
        return typeof(TypedLiteral).IsAssignableFrom(type) && type.GetCustomAttribute<DatatypeAttribute>()?.Extension is { } extension ? Get(extension).Equality : null;
    }

    /// <summary>The type of a registered extension for the literals of a datatype.</summary>
    internal static Type? TypeFor(string datatype) => _byDatatype.GetValueOrDefault(datatype);

    // A query names what it calls, so a class need not be the registered one of its name to be used.
    private static QueryExtensionInfo Get(Type extension)
    {
        if (Known.TryGetValue(extension, out var known))
        {
            return known;
        }

        lock (Gate)
        {
            return Known.TryGetValue(extension, out known) ? known : Add(Read(extension));
        }
    }

    private static QueryExtensionInfo Read(Type extension)
    {
        var name = extension.GetCustomAttribute<QueryExtensionAttribute>(inherit: false)?.Name
            ?? throw new QueryException($"{extension.Name} is no query extension: give the static class [QueryExtension(name)].");
        return !ExtensionName().IsMatch(name) ? throw new QueryException($"Query extension name \"{name}\": letters and digits, a lower-case letter first.")
            : OfCore.Contains(name) ? throw new QueryException($"Query extension name '{name}' is a query feature of Linked.Core.")
            : new QueryExtensionInfo(extension, name);
    }

    private static QueryExtensionInfo Add(QueryExtensionInfo extension)
    {
        var others = _byName.Values.Where(e => e.Name != extension.Name).ToList();
        var datatypes = ImmutableDictionary.CreateBuilder<string, Type>(StringComparer.Ordinal);
        foreach (var other in others)
        {
            datatypes.AddRange(other.Datatypes.Select(t => KeyValuePair.Create(TypedLiteral.DatatypeOf(t)!, t)));
        }

        foreach (var type in extension.Datatypes)
        {
            var datatype = TypedLiteral.DatatypeOf(type)!;
            if (!datatypes.TryAdd(datatype, type))
            {
                var owner = others.Find(e => e.Datatypes.Contains(datatypes[datatype]))?.Name ?? extension.Name;
                throw new QueryException($"Query extension '{extension.Name}': the datatype {datatype} belongs to the extension '{owner}'.");
            }
        }

        _byName = _byName.SetItem(extension.Name, extension);
        _byDatatype = datatypes.ToImmutable();
        return Known[extension.Type] = extension;
    }

    [GeneratedRegex(@"^[a-z][A-Za-z0-9]*\z")]
    private static partial Regex ExtensionName();
}

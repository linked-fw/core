using System.Reflection;

namespace Linked;

/// <summary>
/// A set of shapes, to list them and to look them up: the shapes of the library first, then those added, in that order.
/// <see cref="Shapes.Registry"/> is the one of this process; make another for a part of an application, or for a test.
/// Safe to use from several threads.
/// </summary>
public sealed class ShapeRegistry
{
    /// <summary>The package of the library's own shapes.</summary>
    internal const string CorePackage = "@_linked/core";

    private static readonly Type[] BuiltInTypes =
    [
        typeof(Shape), typeof(NodeShape), typeof(PropertyShape), typeof(List), typeof(PathNode), typeof(PathList), typeof(PropertyGroup),
        typeof(OntologySync), typeof(NamedGraph), typeof(OntologyGraph), typeof(ShapesGraph), typeof(ComponentsGraph), typeof(DraftGraph),
    ];

    private readonly object _gate = new();
    private readonly HashSet<Assembly> _assemblies = [typeof(Shape).Assembly];
    private readonly List<Type> _types = [];
    private readonly Dictionary<string, int> _places = new(StringComparer.Ordinal);

    /// <summary>A registry with the shapes of the library, which every registry has.</summary>
    public ShapeRegistry()
    {
        foreach (var type in BuiltInTypes)
        {
            Place(type);
        }
    }

    /// <summary>Every shape, in the order they were added.</summary>
    /// <exception cref="ShapeException">The declaration of one is wrong.</exception>
    public IReadOnlyList<ShapeMetadata> All => [.. Types().Select(Shapes.Get)];

    /// <summary>The names of the packages that have shapes here, sorted.</summary>
    public IReadOnlyList<string> Packages => [.. Types().Select(PackageOf).OfType<string>().Distinct().Order(StringComparer.Ordinal)];

    /// <summary>Adds every shape of an assembly, in the order they are declared.</summary>
    /// <exception cref="ShapeException">Two shapes have the same IRI. None is added.</exception>
    public ShapeRegistry Add(Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(assembly);
        RefuseInCatalog();
        return Know(assembly);
    }

    /// <summary>The same, for an assembly of which a shape is used, wherever that is.</summary>
    internal ShapeRegistry Know(Assembly assembly)
    {
        lock (_gate)
        {
            if (_assemblies.Contains(assembly))
            {
                return this;
            }

            var found = new Dictionary<string, Type>(StringComparer.Ordinal);
            foreach (var type in TypesOf(assembly).Where(t => t.IsDefined(typeof(ShapeAttribute), inherit: false)))
            {
                var id = Shapes.IriOf(type);
                RequireSame(type, found.GetValueOrDefault(id) ?? At(id), id);
                found[id] = type;
            }

            foreach (var type in found.Values)
            {
                Place(type);
            }

            _assemblies.Add(assembly);
        }

        return this;
    }

    /// <summary>Adds one shape.</summary>
    /// <inheritdoc cref="Add(Type)"/>
    public ShapeRegistry Add<T>()
        where T : Shape => Add(typeof(T));

    /// <summary>Adds one shape.</summary>
    /// <exception cref="ShapeException">Another shape has the same IRI.</exception>
    public ShapeRegistry Add(Type shape)
    {
        ArgumentNullException.ThrowIfNull(shape);
        RefuseInCatalog();
        lock (_gate)
        {
            var id = Shapes.IriOf(shape);
            RequireSame(shape, At(id), id);
            Place(shape);
        }

        return this;
    }

    /// <summary>Adds one shape. If another has the same IRI, this one takes its place, also in <see cref="All"/>.</summary>
    public ShapeRegistry Replace<T>()
        where T : Shape
    {
        RefuseInCatalog();
        lock (_gate)
        {
            Place(typeof(T));
        }

        return this;
    }

    private static void RefuseInCatalog()
    {
        if (ShapeCatalog.Current is { } catalog)
        {
            throw new ShapeException($"Shapes cannot be registered while {catalog} is active: do it when the program starts, or make a catalog with them.");
        }
    }

    /// <summary>The shape with this IRI, or null.</summary>
    public ShapeMetadata? Find(string iri)
    {
        ArgumentNullException.ThrowIfNull(iri);
        Type? type;
        lock (_gate)
        {
            type = At(iri);
        }

        return type is null ? null : Shapes.Get(type);
    }

    /// <summary>
    /// The shapes that extend this one, directly or not: nearer ones first, and those equally near in the order they were
    /// added. <see cref="Shape"/> itself gives none, although every shape derives from it.
    /// </summary>
    public IReadOnlyList<ShapeMetadata> SubShapesOf(ShapeMetadata shape)
    {
        ArgumentNullException.ThrowIfNull(shape);
        var result = new List<ShapeMetadata>();
        var level = new Queue<Type>([shape.Type]);
        var children = Types().Where(t => t.BaseType != typeof(Shape)).ToLookup(t => t.BaseType);
        while (level.TryDequeue(out var parent))
        {
            foreach (var child in children[parent])
            {
                result.Add(Shapes.Get(child));
                level.Enqueue(child);
            }
        }

        return result;
    }

    /// <summary>
    /// The shapes for the instances of a class, sorted by IRI. A shape that extends another one for the same class is left out.
    /// </summary>
    public IReadOnlyList<ShapeMetadata> ForClass(string targetClass)
    {
        ArgumentNullException.ThrowIfNull(targetClass);
        var candidates = Types().Where(t => Shapes.TargetClassOf(t) == targetClass).ToList();
        return
        [
            .. candidates
                .Where(t => !candidates.Exists(other => other != t && other.IsAssignableFrom(t)))
                .OrderBy(Shapes.IriOf, StringComparer.Ordinal)
                .Select(Shapes.Get),
        ];
    }

    /// <summary>The shapes of a package, sorted by IRI. <c>@_linked/core</c> has the shapes of the library, and no others.</summary>
    public IReadOnlyList<ShapeMetadata> InPackage(string package)
    {
        ArgumentNullException.ThrowIfNull(package);
        return [.. Types().Where(t => PackageOf(t) == package).OrderBy(Shapes.IriOf, StringComparer.Ordinal).Select(Shapes.Get)];
    }

    internal static bool IsBuiltIn(string iri) => Array.Exists(BuiltInTypes, t => Shapes.IriOf(t) == iri);

    /// <summary>Refuses two shapes with one IRI, among shapes that need not be from one registry.</summary>
    internal static void RequireDistinct(IEnumerable<ShapeMetadata> shapes)
    {
        var seen = new Dictionary<string, Type>(StringComparer.Ordinal);
        foreach (var shape in shapes)
        {
            RequireSame(shape.Type, seen.GetValueOrDefault(shape.Id), shape.Id);
            seen[shape.Id] = shape.Type;
        }
    }

    // Whoever declares a shape of core's package outside the library is not listed with it, and never synced.
    private static string? PackageOf(Type type) =>
        IsBuiltIn(Shapes.IriOf(type)) ? CorePackage
        : Shapes.PackageOf(type) is var package && package != CorePackage ? package
        : null;

    private List<Type> Types()
    {
        lock (_gate)
        {
            return [.. _types];
        }
    }

    private Type? At(string iri) => _places.TryGetValue(iri, out var place) ? _types[place] : null;

    private static void RequireSame(Type type, Type? other, string id)
    {
        if (other is not null && other != type)
        {
            throw new ShapeException($"{other} and {type} are both <{id}>: give one of them another Name or Package.");
        }
    }

    private void Place(Type type)
    {
        var id = Shapes.IriOf(type);
        if (_places.TryGetValue(id, out var place))
        {
            _types[place] = type;
        }
        else
        {
            _places.Add(id, _types.Count);
            _types.Add(type);
        }
    }

    private static IEnumerable<Type> TypesOf(Assembly assembly)
    {
        try
        {
            return assembly.GetTypes();
        }
        catch (ReflectionTypeLoadException partial)
        {
            // Without the types that are missing, a sync would take their shapes for deleted ones.
            var reasons = partial.LoaderExceptions.OfType<Exception>().Select(e => e.Message).Distinct(StringComparer.Ordinal);
            throw new ShapeException($"The shapes of {assembly.GetName().Name} cannot be listed, as part of it does not load: {string.Join(" ", reasons)}", partial);
        }
    }
}

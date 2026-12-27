using System.Collections.Concurrent;
using System.Reflection;

namespace Linked;

/// <summary>
/// The shapes of this process. A shape is known as soon as its class, or another shape of its assembly, is used;
/// <see cref="Register"/> makes the shapes of an assembly known before that, which a list or a lookup by IRI needs.
/// </summary>
public static class Shapes
{
    private static readonly ConcurrentDictionary<Type, ShapeIdentity> Identities = new();
    private static readonly ConcurrentDictionary<Type, ShapeMetadata> Built = new();

    /// <summary>The shapes that are known, whatever <see cref="ShapeCatalog"/> is active.</summary>
    public static ShapeRegistry Registry { get; } = new();

    /// <summary>
    /// Every known shape: those of the library first, then those of each assembly. While a <see cref="ShapeCatalog"/> is active, the
    /// shapes of that one.
    /// </summary>
    /// <exception cref="ShapeException">The declaration of one is wrong.</exception>
    public static IReadOnlyList<ShapeMetadata> All => ShapeCatalog.Current?.All ?? Registry.All;

    /// <summary>Makes every shape of an assembly known.</summary>
    /// <exception cref="ShapeException">Two shapes of the assembly have the same IRI, or a <see cref="ShapeCatalog"/> is active.</exception>
    public static void Register(Assembly assembly) => Registry.Add(assembly);

    /// <summary>The metadata of a shape class.</summary>
    /// <exception cref="ShapeException">The declaration of the shape is wrong.</exception>
    public static ShapeMetadata Get<T>()
        where T : Shape => Get(typeof(T));

    /// <summary>The metadata of a shape class.</summary>
    /// <exception cref="ShapeException">The class is no shape, or its declaration is wrong.</exception>
    public static ShapeMetadata Get(Type type)
    {
        ArgumentNullException.ThrowIfNull(type);
        if (Built.TryGetValue(type, out var known))
        {
            return known;
        }

        var identity = IdentityOf(type);
        Registry.Know(type.Assembly);
        return Built.GetOrAdd(type, _ => ShapeReader.Read(identity));
    }

    /// <summary>The metadata of the shape with this IRI. While a <see cref="ShapeCatalog"/> is active, only its shapes are known.</summary>
    /// <exception cref="ShapeException">No known shape has it.</exception>
    public static ShapeMetadata Get(string iri) => ShapeCatalog.Current is { } catalog ? catalog.Get(iri) : Registered(iri);

    internal static ShapeMetadata Registered(string iri) =>
        Registry.Find(iri) ?? throw new ShapeException(
            $"No known shape is <{iri}>. Shapes are known once their assembly is used or registered: Shapes.Register(typeof(MyShape).Assembly).");

    /// <summary>Queries on a shape known only when the program runs, by labels instead of C# members.</summary>
    /// <param name="iri">The IRI of a known shape. While a <see cref="ShapeCatalog"/> is active, only its shapes are known.</param>
    /// <exception cref="ShapeException">No known shape has it.</exception>
    public static DynamicShape Open(string iri) => new(Get(iri));

    /// <summary>The metadata of a class a query starts at.</summary>
    /// <exception cref="ShapeException">The active catalog has another shape with the IRI: which one is meant?</exception>
    internal static ShapeMetadata ForQueries<T>()
        where T : Shape => ShapeCatalog.Current is { } catalog && catalog.Find(IriOf(typeof(T))) is { Catalog: not null }
            ? throw new ShapeException(
                $"{typeof(T).Name} is <{IriOf(typeof(T))}>, and {catalog}, which is active, has a shape of its own with that IRI. " +
                "Use Shapes.Open(iri) for that one, or ShapeCatalog.With(null, …) for the class.")
            : Get<T>();

    internal static ShapeMetadata Root => Get<Shape>();

    internal static string IriOf(Type type) => IdentityOf(type).Id;

    internal static string? TargetClassOf(Type type) => IdentityOf(type).TargetClass;

    internal static string PackageOf(Type type) => IdentityOf(type).Package;

    /// <summary>The shape the members of a relation have when it names only a class: the first of those for the class.</summary>
    internal static ShapeMetadata? ForClass(string targetClass) => Registry.ForClass(targetClass) is [var first, ..] ? first : null;

    private static ShapeIdentity IdentityOf(Type type) => Identities.GetOrAdd(type, ShapeIdentity.Of);
}

/// <summary>The IRI, name, package and target class of a shape: known without reading its properties.</summary>
internal sealed record ShapeIdentity(Type Type, ShapeAttribute Attribute, string Package, string Name, string Id, string? TargetClass)
{
    public static ShapeIdentity Of(Type type)
    {
        var attribute = type.GetCustomAttribute<ShapeAttribute>(inherit: false);
        if (attribute is null || !typeof(Shape).IsAssignableFrom(type) || type.ContainsGenericParameters)
        {
            throw new ShapeException(attribute is not null && type.ContainsGenericParameters
                ? $"{type} cannot be a shape: a shape is one class with one IRI, and a generic class is many. Derive a class for each, and give those [Shape(…)]."
                : $"{type} is no shape: a shape is a class with [Shape(…)] that derives from Shape.");
        }

        var package = PackageNames.For(type.Assembly, attribute.Package, type);
        var name = attribute.Name ?? type.Name;
        var targetClass = attribute.TargetClass
            ?? (type.BaseType is { } parent && parent != typeof(object) ? Shapes.TargetClassOf(parent) : null);
        return new ShapeIdentity(type, attribute, package.Name, name, $"{package.BaseUri}shape/{package.Slug}/{name}", targetClass);
    }
}

/// <summary>The packages assemblies declare.</summary>
internal static class PackageNames
{
    public const string DefaultBaseUri = "https://linked.cm/";

    private static readonly ConcurrentDictionary<string, string> BaseUris = new(StringComparer.Ordinal);

    public static (string Name, string Slug, string BaseUri) For(Assembly assembly, string? name, Type type)
    {
        var declared = assembly.GetCustomAttributes<LinkedPackageAttribute>().ToArray();
        var package = name is not null ? declared.FirstOrDefault(p => p.Name == name) : declared.Length == 1 ? declared[0] : null;
        if (package is null)
        {
            throw new ShapeException(name is null && declared.Length > 1
                ? $"The assembly of {type} names several packages: say which one the shape belongs to, [Shape(…, Package = \"{declared[0].Name}\")]."
                : name is null
                ? $"The assembly of {type} names no package. Add [assembly: LinkedPackage(\"my-package\")]: its name is part of the IRIs of the shapes."
                : $"{type} names the package \"{name}\", which its assembly does not declare. Add [assembly: LinkedPackage(\"{name}\")].");
        }

        var baseUri = package.BaseUri ?? DefaultBaseUri;
        BaseUris[package.Name] = baseUri;
        return (package.Name, Slug(package.Name), baseUri);
    }

    /// <summary>The IRI of a package: <c>{base}pkg/{slug}</c>.</summary>
    public static string IriOf(string name) => $"{BaseUris.GetValueOrDefault(name, DefaultBaseUri)}pkg/{Slug(name)}";

    /// <summary>The part of an IRI a package name becomes: no scope, runs of other characters one dash, lower case.</summary>
    public static string Slug(string name)
    {
        var start = name.StartsWith('@') && name.IndexOf('/', StringComparison.Ordinal) is > 1 and var slash ? slash + 1 : 0;
        var words = new List<string>();
        for (var i = start; i < name.Length; i++)
        {
            if (!char.IsAsciiLetterOrDigit(name[i]))
            {
                continue;
            }

            var from = i;
            while (i < name.Length && char.IsAsciiLetterOrDigit(name[i]))
            {
                i++;
            }

            words.Add(name[from..i].ToLowerInvariant());
        }

        return string.Join('-', words);
    }
}

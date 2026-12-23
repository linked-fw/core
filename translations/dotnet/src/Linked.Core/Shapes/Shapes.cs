using System.Collections.Concurrent;
using System.Reflection;

namespace Linked;

/// <summary>
/// The shapes of this process. A shape is known as soon as its class, or another shape of its assembly, is used;
/// <see cref="Register"/> makes the shapes of an assembly known before that, which a lookup by IRI needs.
/// </summary>
public static class Shapes
{
    private static readonly ConcurrentDictionary<Type, ShapeIdentity> Identities = new();
    private static readonly ConcurrentDictionary<Type, ShapeMetadata> Built = new();
    private static readonly object Gate = new();
    private static readonly HashSet<Assembly> Indexed = [];
    private static readonly Dictionary<string, Type> ByIri = new(StringComparer.Ordinal);

    /// <summary>Makes every shape of an assembly known.</summary>
    public static void Register(Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(assembly);
        lock (Gate)
        {
            if (Indexed.Contains(assembly))
            {
                return;
            }

            // All or nothing: after an error the next use of the assembly says the same again.
            var found = new Dictionary<string, Type>(StringComparer.Ordinal);
            foreach (var type in TypesOf(assembly).Where(t => t.IsDefined(typeof(ShapeAttribute), inherit: false)))
            {
                var id = IdentityOf(type).Id;
                if (!found.TryAdd(id, type) || ByIri.ContainsKey(id))
                {
                    throw new ShapeException(
                        $"{type} and {(found[id] == type ? ByIri[id] : found[id])} are both <{id}>: give one of them another Name or Package.");
                }
            }

            foreach (var (id, type) in found)
            {
                ByIri.Add(id, type);
            }

            Indexed.Add(assembly);
        }
    }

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
        Register(type.Assembly);
        return Built.GetOrAdd(type, _ => ShapeReader.Read(identity));
    }

    /// <summary>The metadata of the shape with this IRI.</summary>
    /// <exception cref="ShapeException">No known shape has it.</exception>
    public static ShapeMetadata Get(string iri)
    {
        ArgumentNullException.ThrowIfNull(iri);
        Type? type;
        lock (Gate)
        {
            ByIri.TryGetValue(iri, out type);
        }

        return type is not null
            ? Get(type)
            : throw new ShapeException(
                $"No known shape is <{iri}>. Shapes are known once their assembly is used or registered: Shapes.Register(typeof(MyShape).Assembly).");
    }

    /// <summary>Queries on a shape known only when the program runs, by labels instead of C# members.</summary>
    /// <param name="iri">The IRI of a known shape.</param>
    /// <exception cref="ShapeException">No known shape has it.</exception>
    public static DynamicShape Open(string iri) => new(Get(iri));

    internal static ShapeMetadata Root => Get<Shape>();

    internal static string IriOf(Type type) => IdentityOf(type).Id;

    internal static string? TargetClassOf(Type type) => IdentityOf(type).TargetClass;

    /// <summary>
    /// The shape the members of a relation have when it names only a class: the first, by IRI, of the shapes for that
    /// class, not counting those that extend another of them.
    /// </summary>
    internal static ShapeMetadata? ForClass(string targetClass)
    {
        List<Type> candidates;
        lock (Gate)
        {
            candidates = [.. ByIri.Values.Where(t => TargetClassOf(t) == targetClass)];
        }

        var first = candidates
            .Where(t => !candidates.Any(other => other != t && other.IsAssignableFrom(t)))
            .OrderBy(IriOf, StringComparer.Ordinal)
            .FirstOrDefault();
        return first is null ? null : Get(first);
    }

    private static ShapeIdentity IdentityOf(Type type) => Identities.GetOrAdd(type, ShapeIdentity.Of);

    private static IEnumerable<Type> TypesOf(Assembly assembly)
    {
        try
        {
            return assembly.GetTypes();
        }
        catch (ReflectionTypeLoadException partial)
        {
            return partial.Types.OfType<Type>();
        }
    }
}

/// <summary>The IRI, name, package and target class of a shape: known without reading its properties.</summary>
internal sealed record ShapeIdentity(Type Type, ShapeAttribute Attribute, string Package, string Name, string Id, string? TargetClass)
{
    public static ShapeIdentity Of(Type type)
    {
        var attribute = type.GetCustomAttribute<ShapeAttribute>(inherit: false);
        if (attribute is null || !typeof(Shape).IsAssignableFrom(type) || type.ContainsGenericParameters)
        {
            throw new ShapeException($"{type} is no shape: a shape is a class with [Shape(…)] that derives from Shape.");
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

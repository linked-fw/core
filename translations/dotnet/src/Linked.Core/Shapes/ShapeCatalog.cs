using System.Text.Json;

namespace Linked;

/// <summary>
/// Shapes read when the program runs, for queries that are not to know the registered ones: of a project, or of one branch of it.
/// Two catalogs can have the same IRI with other properties. It holds the shapes it is made from and those of the library, and
/// never changes.
/// </summary>
/// <remarks>
/// <c>catalog.Open(iri)</c> starts a query, which keeps the catalog wherever it goes. Its JSON names no catalog.
/// </remarks>
public sealed class ShapeCatalog
{
    // Follows an await, and stays within the task or thread that set it.
    private static readonly AsyncLocal<ShapeCatalog?> Active = new();

    private readonly Dictionary<string, ShapeMetadata> _shapes = new(StringComparer.Ordinal);

    private ShapeCatalog(string? name, JsonElement shapes)
    {
        Name = name;
        foreach (var shape in new ShapeRegistry().All)
        {
            _shapes.Add(shape.Id, shape);
        }

        var given = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var shape in shapes.ValueKind switch
        {
            JsonValueKind.Array => shapes.EnumerateArray(),
            JsonValueKind.Object => shapes.EnumerateObject().Select(s => s.Value),
            _ => throw new ShapeException("The shapes of a catalog are a list of shapes, or an object with one for each IRI."),
        })
        {
            // The shapes of the library are those of its code, whatever a store says of them. Of two with one IRI the last counts.
            var id = CatalogReader.Id(shape);
            if (!_shapes.ContainsKey(id))
            {
                given[id] = shape;
            }
        }

        var reader = new CatalogReader(this, given, _shapes);
        foreach (var id in given.Keys)
        {
            reader.Read(id);
        }

        All = [.. _shapes.Values.Where(s => s.Catalog is null), .. given.Keys.Select(id => _shapes[id])];
    }

    /// <summary>The catalog that is active here, set with <see cref="With{T}"/>; null when it is the registry.</summary>
    public static ShapeCatalog? Current => Active.Value;

    /// <summary>A name for messages, such as <c>project-1#main</c>.</summary>
    public string? Name { get; }

    /// <summary>Every shape: those of the library first, then the given ones.</summary>
    public IReadOnlyList<ShapeMetadata> All { get; }

    /// <summary>Makes a catalog.</summary>
    /// <param name="json">
    /// The shapes as JSON, in the form <c>toWire</c> of <c>@_linked/core</c> gives: a list, or an object with one for each IRI.
    /// </param>
    /// <param name="name">A name for messages, such as <c>project-1#main</c>.</param>
    /// <exception cref="ShapeException">The text is no such JSON, or a shape in it cannot be used.</exception>
    public static ShapeCatalog FromJson(string json, string? name = null)
    {
        ArgumentNullException.ThrowIfNull(json);
        try
        {
            return FromJson(JsonSerializer.Deserialize<JsonElement>(json), name);
        }
        catch (Exception error) when (error is JsonException or InvalidOperationException)
        {
            throw new ShapeException($"The shapes of a catalog cannot be read: {error.Message}", error);
        }
    }

    /// <inheritdoc cref="FromJson(string, string)"/>
    public static ShapeCatalog FromJson(JsonElement json, string? name = null) => new(name, json.Clone());

    /// <summary>
    /// Runs a function in which a catalog takes the place of the registry: <see cref="Shapes.Open(string)"/> and
    /// <see cref="Shapes.Get(string)"/> know its shapes and no others. An asynchronous function keeps it until its task is done;
    /// what runs beside it does not see it.
    /// </summary>
    /// <param name="catalog">The catalog; null for the registry, also inside another catalog.</param>
    /// <param name="work">The function.</param>
    public static T With<T>(ShapeCatalog? catalog, Func<T> work)
    {
        ArgumentNullException.ThrowIfNull(work);
        var before = Active.Value;
        Active.Value = catalog;
        try
        {
            return work();
        }
        finally
        {
            Active.Value = before;
        }
    }

    /// <inheritdoc cref="With{T}(ShapeCatalog, Func{T})"/>
    public static void With(ShapeCatalog? catalog, Action work)
    {
        ArgumentNullException.ThrowIfNull(work);
        With(catalog, () =>
        {
            work();
            return true;
        });
    }

    /// <summary>The shape with this IRI, or null.</summary>
    public ShapeMetadata? Find(string iri)
    {
        ArgumentNullException.ThrowIfNull(iri);
        return _shapes.GetValueOrDefault(iri);
    }

    /// <summary>Queries on a shape of the catalog: <c>catalog.Open(iri).Select(["title"])</c>.</summary>
    /// <exception cref="ShapeException">The catalog has no shape with this IRI, though it may be registered.</exception>
    public DynamicShape Open(string iri) => new(Get(iri));

    /// <summary>Says which catalog it is.</summary>
    public override string ToString() => Name is null ? "the catalog" : $"the catalog '{Name}'";

    internal ShapeMetadata Get(string iri) => Find(iri) ?? throw new ShapeException($"No shape of {this} is <{iri}>.");

    /// <summary>As <see cref="Shapes.ForClass"/>, among these shapes.</summary>
    internal ShapeMetadata? ForClass(string targetClass)
    {
        var candidates = All.Where(s => s.TargetClass == targetClass).ToList();
        return candidates.Where(s => !candidates.Exists(s.IsSubShapeOf)).MinBy(s => s.Id, StringComparer.Ordinal);
    }
}

/// <summary>Reads the shapes of a catalog, each after the one it extends.</summary>
internal sealed class CatalogReader(ShapeCatalog catalog, IReadOnlyDictionary<string, JsonElement> given, Dictionary<string, ShapeMetadata> read)
{
    private const int MaxDepth = 200;

    private readonly HashSet<string> _reading = new(StringComparer.Ordinal);

    public static string Id(JsonElement shape) => shape.ValueKind == JsonValueKind.Object && Text(shape, "id", "A shape") is { Length: > 0 } id
        ? id
        : throw new ShapeException("A shape of a catalog has no id.");

    public ShapeMetadata Read(string id)
    {
        if (read.TryGetValue(id, out var known))
        {
            return known;
        }

        if (!_reading.Add(id) || _reading.Count > MaxDepth)
        {
            throw new ShapeException($"The shape <{id}> of {catalog} extends itself, or shapes extend each other more than {MaxDepth} deep.");
        }

        var shape = given[id];
        var parent = Shapes.Root;
        var extends = Reference(shape, "extends", id);
        if (extends is not null)
        {
            if (read.ContainsKey(extends) || given.ContainsKey(extends))
            {
                parent = Read(extends);
            }
            else
            {
                Warning.Write($"The shape <{id}> extends <{extends}>, which {catalog} does not hold: it has no properties of that one.");
            }
        }

        var properties = Items(shape, "propertyShapes", id).Select(p => Property(p, id)).ToList();
        if (properties.GroupBy(p => p.Label).FirstOrDefault(g => g.Count() > 1) is { Key: var twice })
        {
            throw new ShapeException($"The shape <{id}> has two properties '{twice}'.");
        }

        foreach (var property in properties)
        {
            // Somebody else's data: a query does not need it to be right.
            if (ShapeReader.CountConflict(property.Label, property.MinCount, property.MaxCount, parent) is { } conflict)
            {
                Warning.Write($"No node can conform to the property '{property.Label}' of the shape <{id}>: {conflict}");
            }
        }

        _reading.Remove(id);
        return read[id] = new ShapeMetadata(catalog, id, parent, properties)
        {
            Name = Text(shape, "label", id) is { Length: > 0 } name ? name : id[(id.LastIndexOfAny(['/', '#', ':']) + 1)..],
            Description = ShapeReader.TextOrNull(Text(shape, "description", id)),
            TargetClass = Reference(shape, "targetClass", id),
            Extends = extends,
            Closed = Flag(shape, "closed", id),
            IgnoredProperties = [.. Items(shape, "ignoredProperties", id).Select(p => Reference(p, id))],
            Dependent = Flag(shape, "dependent", id) == true,
            SharedTargetClass = Flag(shape, "sharedTargetClass", id) == true,
        };
    }

    /// <summary>A pattern here comes from data. The time it takes is limited too, see <see cref="JavaScriptPattern"/>.</summary>
    private const int LongestPattern = 10_000;

    private PropertyMetadata Property(JsonElement property, string shape)
    {
        if (property.ValueKind != JsonValueKind.Object || Text(property, "label", shape) is not { Length: > 0 } label)
        {
            throw new ShapeException($"A property of the shape <{shape}> has no label, so no query could name it.");
        }

        // The rules a label has in a class: some characters mean something in the JSON of a query.
        ShapeReader.CheckLabel(label);
        var at = $"{shape}, {label}";
        var pattern = Text(property, "pattern", at) is { } source ? JavaScriptPattern.Source(source) : null;
        var flags = pattern is null ? null : JavaScriptPattern.Flags(Text(property, "patternFlags", at));
        if (pattern is not null)
        {
            if (pattern.Length > LongestPattern)
            {
                throw new ShapeException($"The pattern of {at} has {pattern.Length} characters, and one that a program is given has at most {LongestPattern}.");
            }

            JavaScriptPattern.Check(pattern, flags);
        }

        return new PropertyMetadata
        {
            Id = Text(property, "id", at) is { Length: > 0 } id ? id : $"{shape}.{label}",
            Label = label,
            Path = property.TryGetProperty("path", out var path) ? PropertyPath.Read(path, at) : throw Wrong(at, "path"),
            Catalog = catalog,
            CatalogValueShape = Reference(property, "valueShape", at),
            Name = ShapeReader.TextOrNull(Text(property, "name", at)),
            Description = ShapeReader.TextOrNull(Text(property, "description", at)),
            NodeKind = Kind(property, "nodeKind", at),
            Datatype = Reference(property, "datatype", at),
            Class = Reference(property, "class", at),
            MinCount = Whole(property, "minCount", at),
            MaxCount = Whole(property, "maxCount", at),
            Contains = Flag(property, "contains", at) == true,
            List = Flag(property, "list", at) == true,
            ListMemberKind = Kind(property, "listMemberKind", at),
            In = property.TryGetProperty("in", out var values) && values.ValueKind != JsonValueKind.Null ? [.. Items(property, "in", at).Select(v => Value(v) ?? throw Wrong(at, "in"))] : null,
            HasValue = Given(property, "hasValueConstraint") is { } value ? Value(value) ?? throw Wrong(at, "hasValueConstraint") : null,

            // Queries do not need it, and it can be anything.
            DefaultValue = Given(property, "defaultValue") is { } first ? Value(first) : null,
            EqualTo = Reference(property, "equalsConstraint", at),
            Disjoint = Reference(property, "disjoint", at),
            LessThan = Reference(property, "lessThan", at),
            LessThanOrEquals = Reference(property, "lessThanOrEquals", at),
            Pattern = pattern,
            PatternFlags = flags,
            LanguageIn = Given(property, "languageIn") is null ? null
                : [.. Items(property, "languageIn", at).Select(l => l.ValueKind == JsonValueKind.String ? l.GetString()! : throw Wrong(at, "languageIn"))],
            UniqueLang = Flag(property, "uniqueLang", at),
            MinLength = Whole(property, "minLength", at),
            MaxLength = Whole(property, "maxLength", at),
            MinInclusive = Number(property, "minInclusive", at),
            MaxInclusive = Number(property, "maxInclusive", at),
            MinExclusive = Number(property, "minExclusive", at),
            MaxExclusive = Number(property, "maxExclusive", at),
            Order = Whole(property, "order", at),
            Group = Reference(property, "group", at),
            DisplayRank = Whole(property, "displayRank", at),
            DisplayHidden = Flag(property, "displayHidden", at),
            Deactivated = Flag(property, "deactivated", at),
            SortBy = Given(property, "sortBy") is { } sort ? PropertyPath.Read(sort, at) : null,
        };
    }

    private static NodeKind Kind(JsonElement of, string key, string at) =>
        Reference(of, key, at) is { } iri ? NodeKinds.Of(iri) ?? throw Wrong(at, key) : NodeKind.Any;

    private static object? Value(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.String => value.GetString(),
        JsonValueKind.True or JsonValueKind.False => value.GetBoolean(),
        JsonValueKind.Number => value.GetDouble(),
        JsonValueKind.Object when value.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String => new NodeId(id.GetString()!, isReference: true),
        _ => null,
    };

    private static JsonElement? Given(JsonElement of, string key) =>
        of.TryGetProperty(key, out var value) && value.ValueKind != JsonValueKind.Null ? value : null;

    private static string? Text(JsonElement of, string key, string at) =>
        Given(of, key) is not { } value ? null : value.ValueKind == JsonValueKind.String ? value.GetString() : throw Wrong(at, key);

    private static bool? Flag(JsonElement of, string key, string at) =>
        Given(of, key) is not { } value ? null : value.ValueKind is JsonValueKind.True or JsonValueKind.False ? value.GetBoolean() : throw Wrong(at, key);

    private static double? Number(JsonElement of, string key, string at) =>
        Given(of, key) is not { } value ? null : value.ValueKind == JsonValueKind.Number ? value.GetDouble() : throw Wrong(at, key);

    private static int? Whole(JsonElement of, string key, string at) =>
        Number(of, key, at) is not { } number ? null : double.IsInteger(number) && Math.Abs(number) <= int.MaxValue ? (int)number : throw Wrong(at, key);

    private static string? Reference(JsonElement of, string key, string at) => Given(of, key) is { } value ? Reference(value, at) : null;

    private static string Reference(JsonElement value, string at) =>
        value.ValueKind == JsonValueKind.Object && Text(value, "id", at) is { Length: > 0 } id ? id
        : throw new ShapeException($"A node was expected in the shape <{at}>, written {{\"id\": \"https://…\"}}.");

    private static IEnumerable<JsonElement> Items(JsonElement of, string key, string at) =>
        Given(of, key) is not { } value ? [] : value.ValueKind == JsonValueKind.Array ? value.EnumerateArray() : throw Wrong(at, key);

    private static ShapeException Wrong(string at, string key) => new($"\"{key}\" of the shape <{at}> cannot be read.");
}

using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>
/// Fields of a shape, apart from any query: to share between queries, to load with
/// <see cref="NodeExtensions.PreloadFor{T}(T, IFieldSource)"/>, or to put together when the program runs.
/// </summary>
public sealed class FieldSet : IFieldSource
{
    private FieldSet(ShapeMetadata shape, ImmutableArray<Field> fields) => (Shape, Fields) = (shape, fields);

    /// <summary>The shape the fields belong to.</summary>
    public ShapeMetadata Shape { get; }

    /// <summary>The path of each field, as dotted labels. Computed fields have none and are left out.</summary>
    public IReadOnlyList<string> Paths => [.. Fields.Select(PathOf).OfType<PathTerm>().Select(p => TermEncoder.Path(p.Segments, null))];

    ShapeMetadata IFieldSource.FieldShape => Shape;

    ImmutableArray<Field> IFieldSource.SelectedFields => Fields;

    internal ImmutableArray<Field> Fields { get; }

    /// <summary>Fields by label or dotted path.</summary>
    public static FieldSet For<T>(params string[] labels)
        where T : Shape => Of(Shapes.Get<T>(), labels);

    /// <summary>Fields written as in a query.</summary>
    public static FieldSet For<T>(Expression<Func<T, object?>> fields)
        where T : Shape
    {
        ArgumentNullException.ThrowIfNull(fields);
        var shape = Shapes.Get<T>();
        return new(shape, Translator.Fields(fields, shape));
    }

    /// <summary>Fields of a shape known by its IRI.</summary>
    public static FieldSet For(string shapeIri, params string[] labels) => Of(Shapes.Get(shapeIri), labels);

    /// <summary>Every property of a shape.</summary>
    /// <param name="depth">
    /// 1 for the shape alone. For more, relations select the properties of their shape too, each shape once in the whole set.
    /// </param>
    public static FieldSet All<T>(int depth = 1)
        where T : Shape
    {
        if (depth < 1)
        {
            throw new QueryException("The depth is at least 1.");
        }

        var shape = Shapes.Get<T>();
        return new(shape, AllOf(shape, depth, [shape.Id]));
    }

    /// <summary>The fields of several sets of one shape, each once.</summary>
    public static FieldSet Merge(params FieldSet[] sets)
    {
        ArgumentNullException.ThrowIfNull(sets);
        return sets.Length == 0
            ? throw new QueryException("There is nothing to merge.")
            : sets.Skip(1).Aggregate(sets[0], (merged, set) => merged.Add(set));
    }

    /// <summary>Also these fields, by label or dotted path. What is there already is not repeated.</summary>
    public FieldSet Add(params string[] labels) => Add(Of(Shape, labels));

    /// <summary>Also the fields of another set of the same shape. What is there already is not repeated.</summary>
    public FieldSet Add(FieldSet other)
    {
        ArgumentNullException.ThrowIfNull(other);
        if (!Shape.IsOrExtends(other.Shape))
        {
            throw new QueryException($"The fields of {other.Shape.Name} do not fit in a field set of {Shape.Name}.");
        }

        var known = Fields.Select(Identity).ToHashSet();
        return new(Shape, [.. Fields, .. other.Fields.Where(f => Identity(f) is not { } identity || known.Add(identity))]);
    }

    /// <summary>Also these fields of a related node: <c>Under("bestFriend", "name", "hobby")</c>.</summary>
    public FieldSet Under(string relation, params string[] labels) => Under(relation, Of(MembersOf(relation), labels));

    /// <summary>Also the fields of a set, read from a related node. Only properties can be moved like this, not computed fields.</summary>
    public FieldSet Under(string relation, FieldSet fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        var path = Selections.Path(Shape, relation);
        return MembersOf(relation).IsOrExtends(fields.Shape)
            ? Add(new FieldSet(Shape, [.. fields.Fields.Select(Moved)]))
            : throw new QueryException($"The fields of {fields.Shape.Name} do not fit under '{relation}'.");

        Field Moved(Field field)
        {
            if (field.Value is not PathTerm inner)
            {
                throw new QueryException($"Only properties can be put under '{relation}', not a computed field or a sub-select.");
            }

            var filter = inner.Filter is { } f ? f with { Segment = f.Segment + path.Segments.Length } : null;
            return new Field(inner with { Segments = path.Segments.AddRange(inner.Segments), Filter = filter });
        }
    }

    /// <summary>Without the fields whose path ends in one of these labels.</summary>
    public FieldSet Remove(params string[] labels) => new(Shape, [.. Fields.Where(f => !EndsIn(f, labels))]);

    /// <summary>Only the fields whose path ends in one of these labels, in the order they have here.</summary>
    public FieldSet Pick(params string[] labels) => new(Shape, [.. Fields.Where(f => EndsIn(f, labels))]);

    /// <summary>These fields instead.</summary>
    public FieldSet Set(params string[] labels) => Of(Shape, labels);

    /// <summary>The fields as DSL-JSON: the shape and its fields.</summary>
    public string ToJson() => QueryEncoder.FieldSet(Shape, Fields);

    /// <inheritdoc cref="ToJson"/>
    public override string ToString() => ToJson();

    private static FieldSet Of(ShapeMetadata shape, string[] labels)
    {
        ArgumentNullException.ThrowIfNull(labels);
        return new(shape, [.. labels.Select(label => new Field(Selections.Path(shape, label)))]);
    }

    private static ImmutableArray<Field> AllOf(ShapeMetadata shape, int depth, HashSet<string> used)
    {
        var fields = ImmutableArray.CreateBuilder<Field>();
        foreach (var property in shape.AllProperties)
        {
            var path = new PathTerm(shape).Append(property);
            var related = property.ValueShapeType is { } type ? Shapes.Get(type) : null;
            fields.Add(new Field(depth > 1 && related is not null && used.Add(related.Id)
                ? new SubSelectTerm(path, related, AllOf(related, depth - 1, used), [], null, null)
                : path));
        }

        return fields.ToImmutable();
    }

    private static PathTerm? PathOf(Field field) => field.Value switch
    {
        PathTerm path => path,
        SubSelectTerm relation => relation.Path,
        CallTerm { IsSize: true } size => (PathTerm)size.Arguments[0],
        _ => null,
    };

    /// <summary>What makes two fields the same: their path, and whether it is counted. A computed field is like no other.</summary>
    private static (string Path, bool IsSize)? Identity(Field field) =>
        PathOf(field) is { } path ? (TermEncoder.Path(path.Segments, null), field.Value is CallTerm) : null;

    private static bool EndsIn(Field field, string[] labels) => PathOf(field)?.Last is { } last && labels.Contains(last.Label);

    private ShapeMetadata MembersOf(string relation) =>
        Selections.Path(Shape, relation).Shape ?? throw new QueryException($"'{relation}' holds no nodes.");
}

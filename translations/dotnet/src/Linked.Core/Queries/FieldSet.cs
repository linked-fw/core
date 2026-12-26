using System.Collections.Immutable;
using System.Linq.Expressions;

namespace Linked;

/// <summary>
/// Fields of a shape, apart from any query: to share between queries, to load with
/// <see cref="NodeExtensions.PreloadFor{T, TRow}(T, IFieldSource{TRow})"/>, or to put together when the program runs.
/// </summary>
public sealed class FieldSet : IFieldSource<Row>
{
    private FieldSet(ShapeMetadata shape, ImmutableArray<Field> fields) => (Shape, Fields) = (shape, fields);

    /// <summary>The shape the fields belong to.</summary>
    public ShapeMetadata Shape { get; }

    /// <summary>The path of each field, as dotted labels. Computed fields have none and are left out.</summary>
    public IReadOnlyList<string> Paths => [.. Fields.Select(PathOf).OfType<PathTerm>().Select(p => p.Labels)];

    ShapeMetadata IFieldSource.FieldShape => Shape;

    Selection IFieldSource.Selected => new(Fields, new LabelsPlan(Shape));

    internal ImmutableArray<Field> Fields { get; }

    internal static FieldSet Of(ShapeMetadata shape, ImmutableArray<Field> fields) => new(shape, fields);

    /// <summary>Fields by label or dotted path.</summary>
    public static FieldSet For<T>(params string[] labels)
        where T : Shape => Of(Shapes.ForQueries<T>(), labels);

    /// <summary>Fields written as in a query.</summary>
    public static FieldSet For<T>(Expression<Func<T, object?>> fields)
        where T : Shape
    {
        ArgumentNullException.ThrowIfNull(fields);
        var shape = Shapes.ForQueries<T>();
        return new(shape, Translator.Fields(fields, shape).Fields);
    }

    /// <summary>Fields of a shape known by its IRI.</summary>
    public static FieldSet For(string shapeIri, params string[] labels) => Of(Shapes.Get(shapeIri), labels);

    /// <summary>Fields of a shape that is at hand: <c>FieldSet.For(catalog.Open(iri).Metadata, "name")</c>.</summary>
    public static FieldSet For(ShapeMetadata shape, params string[] labels)
    {
        ArgumentNullException.ThrowIfNull(shape);
        return Of(shape, labels);
    }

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

        var shape = Shapes.ForQueries<T>();
        return new(shape, AllOf(shape, depth, [shape.Id]));
    }

    /// <summary>
    /// The fields of several sets of one shape, each once. Fields of one path that differ in a filter, their name or what they compute all
    /// stay, and two sub-selects of one relation become one with the fields of both.
    /// </summary>
    public static FieldSet Merge(params FieldSet[] sets)
    {
        ArgumentNullException.ThrowIfNull(sets);
        return sets.Length == 0
            ? throw new QueryException("There is nothing to merge.")
            : sets.Aggregate(new FieldSet(sets[0].Shape, []), (merged, set) => merged.Add(set));
    }

    /// <summary>Also these fields, by label or dotted path. What is there already is not repeated.</summary>
    public FieldSet Add(params string[] labels) => Add(Of(Shape, labels));

    /// <summary>
    /// Also these fields, which must all end at one node or value: <c>FieldSet.For&lt;Person&gt;("name").AddShared("hobby", "bestFriend.hobby", "hobby")</c>
    /// is <c>SharedAs("hobby")</c> on each.
    /// </summary>
    /// <param name="name">The name of the common end.</param>
    /// <param name="labels">The fields, by label or dotted path.</param>
    public FieldSet AddShared(string name, params string[] labels)
    {
        ArgumentException.ThrowIfNullOrEmpty(name);
        return Add(new FieldSet(Shape, [.. Of(Shape, labels).Fields.Select(f => f with { Value = (PathTerm)f.Value with { SharedAs = name } })]));
    }

    /// <summary>Also the fields of another set of the same shape. What is there already is not repeated, as in <see cref="Merge"/>.</summary>
    public FieldSet Add(FieldSet other)
    {
        ArgumentNullException.ThrowIfNull(other);
        return Shape.IsOrExtends(other.Shape)
            ? new(Shape, Combined([.. Fields, .. other.Fields], new Frame(Shape)))
            : throw new QueryException($"The fields of {other.Shape.Name} do not fit in a field set of {Shape.Name}.");
    }

    /// <summary>Also these fields of a related node: <c>Under("bestFriend", "name", "hobby")</c>.</summary>
    public FieldSet Under(string relation, params string[] labels) => Under(relation, Of(MembersOf(relation), labels));

    /// <summary>Also the fields of a set, read from a related node. Only plain properties can be moved like this.</summary>
    public FieldSet Under(string relation, FieldSet fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        var path = Selections.Path(Shape, relation);
        return MembersOf(relation).IsOrExtends(fields.Shape)
            ? Add(new FieldSet(Shape, [.. fields.Fields.Select(Moved)]))
            : throw new QueryException($"The fields of {fields.Shape.Name} do not fit under '{relation}'.");

        Field Moved(Field field)
        {
            // Core writes anything else as another field than it is (SPEC section 19).
            return field is { Name: null, Value: PathTerm { Filter: null, SharedAs: null } inner }
                ? new Field(inner with { Segments = path.Segments.AddRange(inner.Segments) })
                : throw new QueryException(
                    $"Only plain properties can be put under '{relation}': no name, filter, count, computed field or sub-select. " +
                    "In a query, write p.BestFriend.Select(f => new { … }).");
        }
    }

    /// <summary>Without the fields whose path ends in one of these labels.</summary>
    public FieldSet Remove(params string[] labels) => new(Shape, [.. Fields.Where(f => !EndsIn(f, labels))]);

    /// <summary>Only the fields whose path ends in one of these labels, in the order they have here.</summary>
    public FieldSet Pick(params string[] labels) => new(Shape, [.. Fields.Where(f => EndsIn(f, labels))]);

    /// <summary>These fields instead.</summary>
    public FieldSet Set(params string[] labels) => Of(Shape, labels);

    /// <summary>The fields as DSL-JSON: the shape and its fields.</summary>
    public string ToJson() => QueryEncoder.FieldSet(new Frame(Shape), Fields);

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
            var related = property.ValueShapeMetadata;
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

    /// <summary>Each field once, and of a relation that is selected twice the fields together.</summary>
    private static ImmutableArray<Field> Combined(ImmutableArray<Field> fields, Frame frame)
    {
        var combined = new List<Field>();
        var places = new Dictionary<(string, string?), int>();
        foreach (var field in fields)
        {
            var key = Identity(field);
            if (places.TryAdd(key, combined.Count))
            {
                combined.Add(field);
            }
            else if (field.Value is SubSelectTerm more)
            {
                var known = combined[places[key]];
                combined[places[key]] = known with { Value = known.Value is SubSelectTerm before ? Both(before, more, frame) : more };
            }
        }

        return [.. combined];

        // All of its JSON but the fields inside, and the shape these are of.
        (string Json, string? Shape) Identity(Field field) => field.Value is SubSelectTerm relation
            ? (QueryEncoder.FieldSet(frame, [field with { Value = relation.Path }]), relation.Shape.Id)
            : (QueryEncoder.FieldSet(frame, [field]), (field.Value as PathTerm)?.Shape?.Id);
    }

    private static SubSelectTerm Both(SubSelectTerm one, SubSelectTerm other, Frame frame)
    {
        if (Page(one) != Page(other) || one.IsPreload != other.IsPreload)
        {
            throw new QueryException($"Both sets select '{one.Path.Labels}', with another order, page or way to load it. Give one of them a name: new {{ Latest = … }}.");
        }

        ImmutableArray<Scope?> scopes = [.. one.Scopes.Union(other.Scopes)];
        return one with
        {
            Fields = Combined([.. one.Fields ?? [], .. other.Fields ?? []], frame.Enter(one.Shape, scopes)),
            Scopes = scopes,
            Plan = new LabelsPlan(one.Shape),
        };

        string Page(SubSelectTerm relation) => QueryEncoder.FieldSet(frame, [new Field(relation with { Fields = [] })]);
    }

    private static bool EndsIn(Field field, string[] labels) => PathOf(field)?.Last is { } last && labels.Contains(last.Label);

    private ShapeMetadata MembersOf(string relation) =>
        Selections.Path(Shape, relation).Shape ?? throw new QueryException($"'{relation}' holds no nodes.");
}

using System.Collections.Immutable;

namespace Linked;

/// <summary>What a component needs of a node: a query, or a <see cref="FieldSet"/>.</summary>
/// <typeparam name="TRow">What the component gets.</typeparam>
public interface IFieldSource<out TRow> : IFieldSource;

/// <summary>Something with fields that another query can select.</summary>
public interface IFieldSource
{
    /// <summary>The shape the fields belong to.</summary>
    internal ShapeMetadata FieldShape { get; }

    /// <summary>The fields, and how they are read.</summary>
    internal Selection Selected { get; }
}

/// <summary>Selections that do not come from an expression.</summary>
internal static class Selections
{
    /// <summary>Every property of a shape.</summary>
    public static Selection All(ShapeMetadata shape) =>
        new([.. shape.AllProperties.Select(p => new Field(new PathTerm(shape).Append(p)))], new NodePlan(shape, shape.Type, isWhole: true));

    /// <summary>The properties a dotted path of labels leads through.</summary>
    public static PathTerm Path(ShapeMetadata shape, string labels)
    {
        var path = new PathTerm(shape);
        foreach (var label in labels.Split('.'))
        {
            var from = path.Shape ?? throw new QueryException($"'{labels}' cannot go on after '{path.Last}', which holds no nodes.");
            path = path.Append(from.Find(label) ?? throw new QueryException($"The shape {from.Name} has no property '{label}' (in '{labels}')."));
        }

        return path;
    }

    public static Term Preload(Term relation, IFieldSource source)
    {
        if (relation is not PathTerm { Shape: not null, Segments.Length: > 0 } path)
        {
            throw new QueryException("PreloadFor needs a relation: a property that holds nodes.");
        }

        if (path.Filter is not null)
        {
            throw new QueryException("PreloadFor loads the whole relation. Filter in the query of the component instead.");
        }

        return new SubSelectTerm(path, source.FieldShape, source.Selected.Fields, [], null, null) { IsPreload = true, Plan = source.Selected.Plan };
    }
}

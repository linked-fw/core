using System.Collections;
using System.Collections.Immutable;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.Json;

namespace Linked;

/// <summary>
/// How a row of the answer becomes the value a selection describes. It is made beside the fields, from the same expression:
/// the fields say what is asked for, the plan says where core puts it and what it becomes.
/// </summary>
internal abstract class RowPlan
{
    /// <summary>Why the value cannot be read, although the query can be written; null when it can.</summary>
    public virtual string? Problem => null;

    public abstract object? Read(JsonElement row, Place place);

    /// <summary>Reads the row of a node, which has an id whatever was selected.</summary>
    public static object? ReadRow(RowPlan plan, JsonElement row, Place place)
    {
        AnswerReader.Id(row, place);
        return plan.Read(row, place);
    }
}

/// <summary>The id of the node itself. Every row has it, so it is not asked for.</summary>
internal sealed class IdPlan : RowPlan
{
    public override object Read(JsonElement row, Place place) => AnswerReader.Id(row, place);
}

/// <summary>A value that is null in every row.</summary>
internal sealed class NullPlan : RowPlan
{
    public override object? Read(JsonElement row, Place place) => null;
}

/// <summary>The row with the labels of the answer.</summary>
internal sealed class LabelsPlan(ShapeMetadata shape) : RowPlan
{
    public override object Read(JsonElement row, Place place)
    {
        AnswerReader.Id(row, place);
        return new Row(row, shape, place);
    }
}

/// <summary>An instance of the shape class: with its id alone, or with every property.</summary>
internal sealed class NodePlan(ShapeMetadata shape, Type type, bool isWhole) : RowPlan
{
    public override object Read(JsonElement row, Place place)
    {
        var id = AnswerReader.Id(row, place);
        return isWhole ? Fill(row, id, place, shape, mustHaveAll: true) : AnswerReader.Reference(id, type);
    }

    /// <summary>Makes an instance with the properties the answer has.</summary>
    public static Shape Fill(JsonElement row, string id, Place place, ShapeMetadata shape, bool mustHaveAll)
    {
        var node = Create(shape.Type);
        node.Id = id;
        foreach (var property in shape.AllProperties)
        {
            // The two properties every node has are no C# members. A property a shape hides is still on the class.
            if (property.Member is { } member && (mustHaveAll || row.TryGetProperty(property.Label, out _)))
            {
                var at = place.Field(property.Label);
                Set(node, member, AnswerReader.Read(AnswerReader.Field(row, property.Label, place), member.PropertyType, at), at);
            }
        }

        return node;
    }

    private static Shape Create(Type type)
    {
        const BindingFlags any = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        return type == typeof(Shape) ? new UntypedNode()
            : type.GetConstructor(any, []) is { } constructor && !type.IsAbstract ? (Shape)constructor.Invoke(null)
            : type.IsAbstract ? throw new QueryException($"{type.Name} is abstract, so no row can be one. Select the fields: {type.Name}.Select(p => new {{ … }}).")
            : (Shape)RuntimeHelpers.GetUninitializedObject(type);
    }

    private static void Set(Shape node, PropertyInfo member, object? value, Place place)
    {
        if (member.SetMethod is not null)
        {
            member.SetValue(node, value);
        }
        else if (value is IEnumerable items && member.GetValue(node) is IList { IsReadOnly: false } list)
        {
            foreach (var item in items)
            {
                list.Add(item);
            }
        }
        else if (value is not null)
        {
            throw new QueryException($"{place} cannot be set: {node.GetType().Name}.{member.Name} has no setter. Give it one, {{ get; init; }}.");
        }
    }
}

/// <summary>An object made from several values: an anonymous type, a record, or a class with an initialiser.</summary>
internal sealed class ObjectPlan(ConstructorInfo constructor, ImmutableArray<RowPlan> arguments, ImmutableArray<(MemberInfo Member, RowPlan Value)> members) : RowPlan
{
    public override string? Problem => arguments.Concat(members.Select(m => m.Value)).Select(p => p.Problem).FirstOrDefault(p => p is not null);

    public override object Read(JsonElement row, Place place)
    {
        var result = Make(constructor, [.. arguments.Select(a => a.Read(row, place))]);
        foreach (var (member, value) in members)
        {
            if (member is PropertyInfo property)
            {
                property.SetValue(result, value.Read(row, place));
            }
            else
            {
                ((FieldInfo)member).SetValue(result, value.Read(row, place));
            }
        }

        return result;
    }

    private static object Make(ConstructorInfo constructor, object?[] arguments)
    {
        try
        {
            return constructor.Invoke(BindingFlags.DoNotWrapExceptions, null, arguments, null);
        }
        catch (MemberAccessException)
        {
            throw new QueryException($"{constructor.DeclaringType!.Name} cannot be made: it is abstract, or its constructor is not accessible.");
        }
    }
}

/// <summary>Several values without names: an array, a list, or a dictionary with the names as keys.</summary>
internal sealed class ListPlan(Type type, ImmutableArray<(string? Key, RowPlan Value)> items) : RowPlan
{
    public override string? Problem => items.Select(i => i.Value.Problem).FirstOrDefault(p => p is not null);

    public override object Read(JsonElement row, Place place)
    {
        if (type.IsArray)
        {
            var array = Array.CreateInstance(type.GetElementType()!, items.Length);
            for (var i = 0; i < items.Length; i++)
            {
                array.SetValue(items[i].Value.Read(row, place), i);
            }

            return array;
        }

        var collection = Activator.CreateInstance(type)!;
        foreach (var (key, value) in items)
        {
            if (key is null)
            {
                ((IList)collection).Add(value.Read(row, place));
            }
            else
            {
                ((IDictionary)collection).Add(key, value.Read(row, place));
            }
        }

        return collection;
    }
}

/// <summary>One selected field: finds it where core puts it, and reads it as the type it has in the expression.</summary>
internal sealed class FieldPlan(Field selected, Type type, string source, bool isGrouped) : RowPlan
{
    /// <summary>The name core gives a computed value that has none.</summary>
    private const string Computed = "expr";

    private bool IsList => ValueType.SetElement(type) is not null;

    public override string? Problem => selected.Value switch
    {
        var value when Terms.Contains(value, Terms.IsOuter) =>
            $"`{source}` reads the node outside the sub-select, and the answer has it of the member. Select it beside the sub-select.",
        SubSelectTerm { Plan: { } inner } when inner.Problem is { } problem => problem,
        PathTerm { IsMany: true, IsKey: false } when !IsList && !isGrouped && type != typeof(object) =>
            $"`{source}` can have several values in one row, and a {type.Name} holds one. Write a list: p.Friends.Select(f => f.Name).",
        _ => null,
    };

    public override object? Read(JsonElement row, Place place)
    {
        if (isGrouped)
        {
            return One(AnswerReader.Field(row, selected.Name!, place), place.Field(selected.Name!));
        }

        switch (selected.Value)
        {
            case PathTerm { Segments.IsEmpty: true }:
                // The node itself. Its name in the answer differs from place to place, and it is the row anyway.
                return AnswerReader.Reference(AnswerReader.Id(row, place), type == typeof(object) ? typeof(Shape) : type);
            case PathTerm path:
                // A filter turns the relation into a step core goes through, and the name of the field is lost.
                var isStep = path.Filter is { } filter && filter.Segment == path.Segments.Length - 1;
                return Collect(Follow(row, path, isStep ? null : selected.Name, place), One);
            case SubSelectTerm { Plan: { } plan } relation:
                return Collect(Follow(row, relation.Path, null, place), (value, at) =>
                    value.ValueKind == JsonValueKind.Null ? null : ReadRow(plan, value, at));
            case CallTerm { IsSize: true, Arguments: [PathTerm counted] }:
                return Value(selected.Name ?? counted.Last!.Label);
            default:
                return Value(selected.Name ?? Computed);
        }

        object? Value(string name) => One(AnswerReader.Field(row, name, place), place.Field(name));
    }

    private object? One(JsonElement value, Place place) => AnswerReader.Read(value, type, place);

    /// <summary>
    /// The values at the end of a path. Core nests what is read through relations: <c>p.Friends.BestFriend.Name</c> is
    /// <c>{friends: [{bestFriend: {name}}]}</c>, and only the last part takes the name of the field.
    /// </summary>
    private static (List<(JsonElement Value, Place Place)> Values, bool IsMany) Follow(JsonElement row, PathTerm path, string? name, Place place)
    {
        var values = new List<(JsonElement Value, Place Place)> { (row, place) };
        var isMany = false;
        for (var i = 0; i < path.Segments.Length; i++)
        {
            var isLast = i == path.Segments.Length - 1;
            var key = isLast && name is not null ? name : path.Segments[i].Label;
            var next = new List<(JsonElement, Place)>();
            foreach (var (node, at) in values.Where(v => v.Value.ValueKind != JsonValueKind.Null))
            {
                var (value, there) = (AnswerReader.Field(node, key, at), at.Field(key));
                if (value.ValueKind == JsonValueKind.Array && !(isLast && path.Last!.List))
                {
                    isMany = true;
                    next.AddRange(AnswerReader.Items(value, there));
                }
                else
                {
                    next.Add((value, there));
                }
            }

            values = next;
        }

        return (values, isMany);
    }

    private object? Collect((List<(JsonElement Value, Place Place)> Values, bool IsMany) found, Func<JsonElement, Place, object?> read)
    {
        var isWholeList = selected.Value is PathTerm { Last.List: true } path && !path.Segments.Take(path.Segments.Length - 1).Any(s => s.IsMany);
        if (ValueType.SetElement(type) is { } element && !isWholeList)
        {
            var item = selected.Value is SubSelectTerm ? read : (value, at) => AnswerReader.Read(value, element, at);
            return AnswerReader.Collect(
                found.Values.Where(v => v.Value.ValueKind != JsonValueKind.Null).Select(v => item(v.Value, v.Place)), type, element, Place.Answer);
        }

        return found switch
        {
            { Values: [var (value, place)], IsMany: false } => read(value, place),
            { Values: [] , IsMany: false } => read(default, Place.Answer.Field(source)),
            _ when type == typeof(object) => found.Values.ConvertAll(v => read(v.Value, v.Place)),
            { Values: [] } => null,
            { Values: [var (value, place), ..] } => found.Values.Count == 1
                ? read(value, place)
                : throw place.Wrong($"is one of {found.Values.Count} values, and `{source}` has room for one."),
        };
    }
}

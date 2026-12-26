using System.Collections;
using System.Collections.Frozen;
using System.Collections.Immutable;
using System.Globalization;
using System.Linq.Expressions;

namespace Linked;

/// <content>Values of the program, and nodes described in place.</content>
internal sealed partial class Translator
{
    /// <summary>Turns a value of the program into a term.</summary>
    private static Term FromValue(object? value, Expression source)
    {
        try
        {
            return Values.ToTerm(value);
        }
        catch (QueryException error)
        {
            throw Unsupported(source, error.Message);
        }
    }

    /// <summary><c>new Person { Name = "Semmy" }</c>: the properties in the order they are written.</summary>
    private DescriptionTerm Describe(MemberInitExpression description)
    {
        if (!typeof(Shape).IsAssignableFrom(description.Type) || description.NewExpression.Arguments.Count > 0)
        {
            throw Unsupported(description, "a node is described by its shape class and an initialiser: new Person { Name = … }.");
        }

        var shape = Shapes.Get(description.Type);
        string? id = null;
        var properties = ImmutableArray.CreateBuilder<KeyValuePair<string, Term>>();
        foreach (var binding in description.Bindings)
        {
            if (binding is not MemberAssignment { Expression: var expression })
            {
                throw Unsupported(description, $"assign {binding.Member.Name} a new list.");
            }

            if (binding.Member.Name == nameof(Shape.Id))
            {
                id = Local.IsLocal(expression, _scope)
                    ? (string?)Local.Evaluate(expression)
                    : throw Unsupported(expression, "the Id must be known when the query is built.");
                continue;
            }

            if (!ShapeReader.IsProperty(binding.Member))
            {
                throw Unsupported(description, $"{binding.Member.Name} is no property of the shape: it has no [Property(…)].");
            }

            var label = ShapeReader.LabelOf(binding.Member);
            var term = Translate(StripConversions(expression));
            if (term is SetChangeTerm { Source: { } source } && source.Last!.Label != label)
            {
                throw Unsupported(expression, $"it changes {source.Last.Label}, but is assigned to {label}.");
            }

            properties.Add(new(label, term));
        }

        return new DescriptionTerm(shape, id, properties.ToImmutable());
    }

    /// <summary><c>new NodeData { { "name", p.Name } }</c>.</summary>
    private DescriptionTerm Describe(ListInitExpression data)
    {
        var node = (NodeData)Local.Evaluate(data.NewExpression)!;
        return new DescriptionTerm(
            node.Shape is null ? null : Shapes.Get(node.Shape),
            node.Id,
            [.. data.Initializers.Select(entry => new KeyValuePair<string, Term>(
                LocalText(entry.Arguments[0]), Translate(StripConversions(entry.Arguments[1]))))]);
    }
}

/// <summary>Turns values of the program into terms.</summary>
internal static class Values
{
    public static Term ToTerm(object? value) => ToTerm(value, []);

    public static DescriptionTerm Describe(Shape node) => Describe(node, []);

    public static DescriptionTerm Describe(NodeData data) => Describe(data, []);

    /// <summary>A node with an id and nothing else refers to an existing one.</summary>
    public static Term AsMember(DescriptionTerm node) =>
        node is { Id: { } id, Properties.IsEmpty: true } ? new ReferenceTerm(id) : node;

    private static Term ToTerm(object? value, ImmutableStack<object> around)
    {
        switch (value)
        {
            case null:
                return new NothingTerm(IsExplicit: false);
            case Term term:
                return term;
            case string or bool:
                return new LiteralTerm(value);
            case char character:
                return new LiteralTerm(character.ToString());
            case Enum constant:
                return new LiteralTerm(EnumText(constant));
            case TypedLiteral typed:
                return new TypedTerm(typed.Value, typed.Datatype);
            case DateTime date:
                // A date without a zone is taken as UTC: what a query says must not depend on where it is built.
                return date.Kind == DateTimeKind.Local ? new DateTerm(date.ToUniversalTime()) { Local = date } : new DateTerm(date);
            case DateTimeOffset date:
                return new DateTerm(date.UtcDateTime) { Local = date.DateTime };
            case DateOnly date:
                return new DateTerm(date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc));
            case TimeOnly time:
                return new LiteralTerm(time.ToString(time.Ticks % TimeSpan.TicksPerSecond == 0 ? "HH:mm:ss" : "HH:mm:ss.fff", CultureInfo.InvariantCulture));
            case NodeId node:
                return node.ToTerm(iri => iri);
            case Row row:
                return new ReferenceTerm(row.Id);
            case Shape { ContextName: { } context }:
                return new ContextTerm(context);
            case Shape { IsReference: true, Id: { } id }:
                return new ReferenceTerm(id) { Class = value is UntypedNode ? null : value.GetType() };
            case Shape node:
                return AsMember(Describe(node, around));
            case NodeData { Shape: null } data:
                return AsMember(Describe(data, around));
            case NodeData data:
                return Describe(data, around);
            case SetChange change:
                return new SetChangeTerm(Items(change.Add), Items(change.Remove));
            case IEnumerable list:
                var items = list.Cast<object?>().Select(item => ToTerm(item, around));
                return new ListTerm([.. IsHashed(list) ? items.OrderBy(TextToSortBy, StringComparer.Ordinal) : items]);
            default:
                return Numbers.TryRead(value, out var number)
                    ? new LiteralTerm(number)
                    : throw new QueryException($"a {value.GetType().Name} is no value a query can hold.");
        }

        ImmutableArray<Term>? Items(object? values) => values is null ? null
            : ToTerm(values, around) is ListTerm list ? list.Items
            : [ToTerm(values, around)];
    }

    /// <summary>Whether <c>Contains</c> of this set finds more, or less, than what is equal.</summary>
    public static bool ComparesInItsOwnWay(object? set)
    {
        if (set is null)
        {
            return false;
        }

        var type = set.GetType();
        var comparer = (type.GetProperty("Comparer") ?? type.GetProperty("KeyComparer"))?.GetValue(set);
        return comparer is not null && comparer != StringComparer.Ordinal
            && ValueType.SetElement(type) is { } element
            && comparer != Default(typeof(EqualityComparer<>), element) && !comparer.Equals(Default(typeof(Comparer<>), element));

        static object? Default(Type comparers, Type element) => comparers.MakeGenericType(element).GetProperty("Default")!.GetValue(null);
    }

    /// <summary>Whether a set gives its members in another order in each process, so that a query would not be the same twice.</summary>
    private static bool IsHashed(IEnumerable list)
    {
        for (var type = list.GetType(); type is not null; type = type.BaseType)
        {
            if (type.IsGenericType && (type.GetGenericTypeDefinition() == typeof(ImmutableHashSet<>) || type.GetGenericTypeDefinition() == typeof(FrozenSet<>)))
            {
                return true;
            }
        }

        return false;
    }

    private static string TextToSortBy(Term item)
    {
        if (item is not (LiteralTerm or TypedTerm or DateTerm or ReferenceTerm))
        {
            throw new QueryException("A set without an order can hold plain values and references only. Use a list.");
        }

        var json = new JsonWriter();
        TermEncoder.Value(json, item, new Frame(Shapes.Root));
        return json.ToString();
    }

    /// <summary>Describes a node by the values its instance holds. An absent value and an empty list say nothing.</summary>
    private static DescriptionTerm Describe(Shape node, ImmutableStack<object> around)
    {
        Depth.Check();
        around = Enter(node, around);
        var shape = Shapes.Get(node.GetType());
        var properties = shape.AllProperties
            .Select(p => (p.Label, Value: p.Member?.GetValue(node)))
            .Where(p => p.Value is not null and not ICollection { Count: 0 })
            .Select(p => new KeyValuePair<string, Term>(p.Label, ToTerm(p.Value, around)));
        return new DescriptionTerm(shape, node.Id, [.. properties]) { IsObject = node is not List };
    }

    private static DescriptionTerm Describe(NodeData data, ImmutableStack<object> around)
    {
        Depth.Check();
        around = Enter(data, around);
        return new DescriptionTerm(
            data.Shape is null ? null : Shapes.Get(data.Shape),
            data.Id,
            [.. data.Select(p => new KeyValuePair<string, Term>(p.Key, ToTerm(p.Value, around)))]);
    }

    private static ImmutableStack<object> Enter(object node, ImmutableStack<object> around) =>
        around.Any(outer => ReferenceEquals(outer, node))
            ? throw new QueryException($"{node} contains itself. Refer to a node that exists with Node.Ref.")
            : around.Push(node);

    private static string EnumText(Enum constant) =>
        Enum.GetName(constant.GetType(), constant) is { } name
            ? ShapeReader.EnumText(constant.GetType(), name)
            : throw new QueryException($"{constant} is no single member of {constant.GetType().Name}.");
}

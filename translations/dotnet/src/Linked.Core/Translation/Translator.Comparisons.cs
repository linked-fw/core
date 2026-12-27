using System.Linq.Expressions;

namespace Linked;

/// <content>Comparisons and membership.</content>
internal sealed partial class Translator
{
    /// <summary>
    /// <c>!=</c> is the negation of <c>==</c>, as C# has it: both find the nodes without the value. The <c>!=</c> of the wire asks for a value
    /// that is another, and is <see cref="Expr.HasOther{T}"/>. The other operators need no such care: with a missing value they are false in both.
    /// </summary>
    private Term Compare(string name, BinaryExpression binary)
    {
        var (left, right) = (binary.Left, binary.Right);
        if (name is not ("=" or "!=") && (IsEnum(StripConversions(left)) || IsEnum(StripConversions(right))))
        {
            throw Unsupported(binary, EnumHasNoOrder);
        }

        if (binary.Method?.DeclaringType == typeof(Shape) && Local.IsLocal(right, _scope) && Local.Evaluate(right) is string iri)
        {
            // p.Status == Notes.Published
            Iris.RequireAbsolute(iri, "A text a node is compared with");
        }

        // a.CompareTo(b) > 0 and string.Compare(a, b) > 0 are how C# orders strings.
        if (ComparedStrings(left) is { } pair && Local.IsLocal(right, _scope) && Local.Evaluate(right) is 0)
        {
            return Compare(name, Translate(pair.Left), Translate(pair.Right), binary);
        }

        return Equal(name, left, right, binary);
    }

    /// <summary>A comparison of two sides. Values of a query extension can have an equality of their own.</summary>
    private Term Equal(string name, Expression left, Expression right, Expression expression)
    {
        var (one, other) = (Operand(left, right), Operand(right, left));
        if (name is not ("=" or "!=") || one is NothingTerm || other is NothingTerm)
        {
            return Compare(name, one, other, expression);
        }

        if (IsGiven(one) && !IsGiven(other))
        {
            (left, one, other) = (right, other, one);
        }

        if (QueryExtensions.EqualityOf(StripConversions(left).Type, (one as PathTerm)?.Last?.Datatype) is not { } equality)
        {
            return Compare(name, one, other, expression);
        }

        RejectLists(expression, one, other);
        var same = one is PathTerm { IsMany: true } many ? throw OfMany(many, expression) : new CallTerm(equality, one, other);
        return name == "=" ? same : Terms.Not(same);
    }

    /// <summary>Whether there is a value, and it is not this one: core's <c>neq</c>.</summary>
    private CallTerm HasOther(Expression value, Expression other, Expression expression)
    {
        var (left, right) = (Operand(value, other), Operand(other, value));
        RejectLists(expression, left, right);
        if (left is NothingTerm || right is NothingTerm)
        {
            throw Unsupported(expression, "there is nothing to compare with. For any value at all, write p.Name != null.");
        }

        return IsNode(left) || IsNode(right)
            ? throw Unsupported(expression, "this compares values. For nodes write p.BestFriend != null && p.BestFriend != other.")
            : IsGiven(left) && !IsGiven(right) ? new CallTerm("!=", right, left) : new CallTerm("!=", left, right);
    }

    private static (Expression Left, Expression Right)? ComparedStrings(Expression expression) => expression switch
    {
        MethodCallExpression { Method.Name: nameof(string.CompareTo), Object: { } left, Arguments: [var right] } => (left, right),
        MethodCallExpression { Method.Name: nameof(string.Compare), Object: null, Arguments: [var left, var right] } => (left, right),
        MethodCallExpression { Method.Name: nameof(string.CompareOrdinal), Object: null, Arguments: [var left, var right] } => (left, right),
        _ => null,
    };

    /// <summary>The compiler compares enums as integers: the constant gets its name back from the type of the other side.</summary>
    private Term Operand(Expression side, Expression other)
    {
        var enumType = StripConversions(other).Type;
        enumType = Nullable.GetUnderlyingType(enumType) ?? enumType;
        if (enumType.IsEnum && Local.IsLocal(side, _scope) && Local.Evaluate(side) is { } value)
        {
            return FromValue(Enum.ToObject(enumType, value), side);
        }

        return Translate(side);
    }

    private static Term Compare(string name, Term left, Term right, Expression expression)
    {
        RejectLists(expression, left, right);
        if (IsGiven(left) && !IsGiven(right))
        {
            (left, right, name) = (right, left, Mirror(name));
        }

        if (left is PathTerm { Segments.IsEmpty: true, IsKey: false } && right is NothingTerm)
        {
            throw Unsupported(expression, "every node has an id, so this is about none or about all of them. The value to compare with is missing.");
        }

        if (right is NothingTerm)
        {
            return name switch
            {
                "=" => Terms.Not(Bound(left, expression)),
                "!=" => Bound(left, expression),
                _ => throw Unsupported(expression, "null is neither greater nor smaller."),
            };
        }

        if (right is LiteralTerm { Value: bool expected } && left is QuantifierTerm && name is "=" or "!=")
        {
            return expected == (name == "=") ? left : Terms.Not(left);
        }

        left = IsNode(right) ? AsNodes(left) : left;
        if (left is not PathTerm { Shape: { } shape } node)
        {
            return name == "!=" ? Terms.Not(new CallTerm("=", left, right)) : new CallTerm(name, left, right);
        }

        if (name is not ("=" or "!="))
        {
            throw Unsupported(expression, "nodes have no order. Compare one of their properties.");
        }

        // A set is compared through its members: one of them is the node (SPEC section 6).
        Term same = node is { IsMany: true, IsKey: false } ? OfMembers(node, scope => Same(new PathTerm(shape) { Scope = scope }), negated: false) : Same(node);
        return name == "=" ? same : Terms.Not(same);

        CallTerm Same(PathTerm path) => new("=", path, AsNode(right));
    }

    private static Term OneOf(string name, Term value, IEnumerable<Term> members, Expression expression)
    {
        RejectLists(expression, value);
        members = [.. members];
        if (members.Any(m => m is NothingTerm))
        {
            throw Unsupported(expression, "the list holds a null. Ask for it apart: list.Contains(p.Name) || p.Name == null.");
        }

        value = members.All(IsNode) ? AsNodes(value) : value;
        return value switch
        {
            PathTerm { Shape: { } shape } node when node.IsMany =>
                OfMembers(node, scope => CallTerm.Of(name, [new PathTerm(shape) { Scope = scope }, .. members.Select(AsNode)]), negated: false),
            PathTerm { IsNode: true } => CallTerm.Of(name, [value, .. members.Select(AsNode)]),
            _ => CallTerm.Of(name, [value, .. members]),
        };
    }

    /// <summary><c>p.Id</c> is the node, so the string it is compared with is the id of one, taken as it is.</summary>
    private static Term AsNode(Term term) => term switch
    {
        LiteralTerm { Value: string id } => new ReferenceTerm(id),
        // An instance the program has loaded stands for its node, whatever values it holds.
        DescriptionTerm { Id: { } id } => new ReferenceTerm(id),
        _ => term,
    };

    private static bool IsNode(Term term) => term is ReferenceTerm or ContextTerm or DescriptionTerm or PathTerm { IsNode: true };

    private static bool IsGiven(Term term) => term is LiteralTerm or TypedTerm or DateTerm or ReferenceTerm or ContextTerm or NothingTerm or DescriptionTerm;

    private static string Mirror(string name) => name switch
    {
        ">" => "<",
        ">=" => "<=",
        "<" => ">",
        "<=" => ">=",
        _ => name,
    };

    private static void RejectLists(Expression expression, params Term[] terms)
    {
        if (terms.FirstOrDefault(t => t is PathTerm { Last.List: true }) is { } list)
        {
            throw ListIsWhole(list, expression);
        }
    }
}

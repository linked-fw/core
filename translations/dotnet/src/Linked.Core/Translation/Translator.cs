using System.Collections.Immutable;
using System.Linq.Expressions;
using System.Reflection;
using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>
/// Turns C# expressions into terms. This is the only place that knows how the compiler writes them down: closures, the
/// conversions it adds, enums as integers, and the overloads it prefers.
/// </summary>
internal sealed partial class Translator
{
    private readonly ImmutableDictionary<ParameterExpression, Term> _scope;

    /// <summary>The scope of the lambda that is read; null for that of the query itself.</summary>
    private readonly Scope? _here;

    private Translator(ImmutableDictionary<ParameterExpression, Term> scope, Scope? here = null)
    {
        _scope = scope;
        _here = here;
    }

    /// <summary>Translates a condition. Null when it holds for every node, whatever its values.</summary>
    public static Term? Condition(LambdaExpression lambda, ShapeMetadata shape)
    {
        var condition = Condition(lambda, new PathTerm(shape));
        if (condition is not null)
        {
            // Writing it once shows now what cannot be written, and not when the query is sent.
            TermEncoder.Condition(new JsonWriter(), condition, new Frame(shape));
        }

        return condition;
    }

    public static Term? Condition(LambdaExpression lambda, Term argument)
    {
        using var session = Local.Remember();
        return Within(lambda, argument).ReadCondition(lambda);
    }

    public static Selection Fields(LambdaExpression lambda, ShapeMetadata shape)
    {
        var selection = Fields(lambda, new PathTerm(shape));
        QueryEncoder.FieldSet(new Frame(shape), selection.Fields);
        return selection;
    }

    public static Selection Fields(LambdaExpression lambda, Term argument)
    {
        using var session = Local.Remember();
        return Within(lambda, argument).ReadFields(lambda.Body, isGrouped: argument is GroupTerm);
    }

    /// <summary>Translates one value, such as a sort or group key.</summary>
    public static Term Value(LambdaExpression lambda, Term argument)
    {
        using var session = Local.Remember();
        return Within(lambda, argument).Translate(lambda.Body);
    }

    /// <summary>Translates a sort key.</summary>
    public static Term SortKey(LambdaExpression lambda, Term argument) => IsEnum(StripConversions(lambda.Body))
        ? throw Unsupported(lambda.Body, EnumHasNoOrder)
        : Value(lambda, argument);

    /// <summary>Translates the key of a group; one with several parts, <c>new { p.Hobby, p.Name }</c>, becomes a row of them.</summary>
    public static Term GroupKey(LambdaExpression lambda, ShapeMetadata shape)
    {
        using var session = Local.Remember();
        var translator = Within(lambda, new PathTerm(shape));
        return lambda.Body is NewExpression { Members: { } members } parts
            ? new RowTerm([.. members.Select((m, i) => (ShapeReader.CamelCase(m.Name), translator.Translate(parts.Arguments[i])))])
            : translator.Translate(lambda.Body);
    }

    /// <summary>Translates the data of a create (no parameter) or an update (the node as it is).</summary>
    public static DescriptionTerm Data(LambdaExpression lambda, ShapeMetadata shape)
    {
        using var session = Local.Remember();
        var translator = lambda.Parameters.Count == 0
            ? new Translator(ImmutableDictionary<ParameterExpression, Term>.Empty)
            : Within(lambda, new PathTerm(shape));
        var body = lambda.Body is UnaryExpression { NodeType: ExpressionType.Convert } conversion ? conversion.Operand : lambda.Body;
        return body switch
        {
            MemberInitExpression description => translator.Describe(description),
            ListInitExpression data when data.Type == typeof(NodeData) => translator.Describe(data),
            NewExpression { Arguments.Count: 0 } empty when empty.Type == shape.Type => new DescriptionTerm(shape, null, []),
            _ when Local.IsLocal(body, translator._scope) => Local.Evaluate(body) switch
            {
                // An object does not tell which of its values were set, and an update would write the others over what is stored.
                Shape when lambda.Parameters.Count > 0 => throw Unsupported(body, $"name what changes: p => new {shape.Type.Name} {{ … }}."),
                Shape node => Values.Describe(node),
                NodeData data => Values.Describe(data),
                _ => throw Unsupported(body, "it describes no node."),
            },
            _ => throw Unsupported(body, $"describe the node in place: new {shape.Name} {{ … }}."),
        };
    }

    private static Translator Within(LambdaExpression lambda, Term argument) =>
        new(ImmutableDictionary<ParameterExpression, Term>.Empty.Add(lambda.Parameters[0], argument));

    private Translator Inner(LambdaExpression lambda, Term argument) => new(_scope.SetItem(lambda.Parameters[0], argument), _here);

    /// <summary>For a lambda whose paths start at a member. Those of the nodes around it keep the scope they have.</summary>
    private Translator AtMember(LambdaExpression lambda, ShapeMetadata? shape, Scope scope) =>
        new(_scope.SetItem(lambda.Parameters[0], new PathTerm([], shape) { Scope = scope }), scope);

    private Term? ReadCondition(LambdaExpression lambda)
    {
        var term = Translate(lambda.Body);
        if (term is LiteralTerm { Value: bool known })
        {
            return known && !Local.IsLocal(lambda.Body, _scope)
                ? null
                : throw Unsupported(lambda.Body, "as a condition it is the same for every node. Leave it out, or compare a property.");
        }

        if (!Terms.ReadsShape(term) && !Terms.Contains(term, t => t is ContextPathTerm || Terms.IsAggregate(t)))
        {
            throw Unsupported(lambda.Body, "the condition reads no property of the node.");
        }

        RejectFilters(term, lambda.Body);
        return term;
    }

    /// <summary>Reads what a lambda selects: the fields for the query, and beside them how a row becomes the value written here.</summary>
    private Selection ReadFields(Expression body, bool isGrouped = false)
    {
        var fields = new List<Field>();
        body = StripConversions(body);
        switch (body)
        {
            case NewExpression { Arguments.Count: 0, Type: var type } empty when type.IsDefined(typeof(CompilerGeneratedAttribute), false):
                return new([], new ObjectPlan(empty.Constructor!, [], [])); // new { }
            case NewExpression { Arguments.Count: > 0 } row when !Local.IsLocal(row, _scope):
                // An anonymous type, a record or a class whose constructor takes the fields.
                var arguments = Named(row.Members?.Select(m => m.Name) ?? row.Constructor!.GetParameters().Select(p => p.Name!), row.Arguments);
                return Selected(new ObjectPlan(row.Constructor!, arguments, []));
            case MemberInitExpression row when !typeof(Shape).IsAssignableFrom(row.Type):
                // A record can have both: new Card(p.Name) { Hobby = p.Hobby }.
                var given = row.Bindings.Select(binding => binding as MemberAssignment ?? throw Unsupported(row, "write each field as `Name = value`.")).ToArray();
                var parameters = row.NewExpression.Constructor?.GetParameters() ?? [];
                var values = Named(
                    parameters.Select(p => p.Name!).Concat(given.Select(g => g.Member.Name)), [.. row.NewExpression.Arguments, .. given.Select(g => g.Expression)]);
                return Selected(new ObjectPlan(
                    row.NewExpression.Constructor ?? throw Unsupported(row, "use a class or a record, not a struct without a constructor."),
                    values[..parameters.Length],
                    [.. given.Zip(values[parameters.Length..], (assignment, value) => (assignment.Member, value))]));
            case ListInitExpression { Initializers: var entries } when entries.All(e => e.Arguments.Count == 2):
                var names = entries.Select(e => (string)Local.Evaluate(e.Arguments[0])!).ToArray();
                var entered = Named(names, [.. entries.Select(e => e.Arguments[1])], isMember: false);
                return Selected(new ListPlan(body.Type, [.. names.Zip(entered, (name, value) => ((string?)name, value))]));
            case NewArrayExpression { NodeType: ExpressionType.NewArrayInit } or ListInitExpression:
                var items = body is ListInitExpression list ? list.Initializers.Select(i => i.Arguments[0]) : ((NewArrayExpression)body).Expressions;
                return Selected(new ListPlan(body.Type, [.. items.Select(item => ((string?)null, Add(ReadField(item, null, isGrouped))))]));
            case var _ when Local.IsLocal(body, _scope) && Local.Evaluate(body) is Array { Length: 0 }:
                return new([], new ListPlan(body.Type, []));
            default:
                return Selected(Add(ReadField(body, null, isGrouped)));
        }

        Selection Selected(RowPlan plan) => new([.. fields], plan);

        RowPlan Add((Field? Field, RowPlan Plan) read)
        {
            if (read.Field is not null)
            {
                fields.Add(read.Field);
            }

            return read.Plan;
        }

        ImmutableArray<RowPlan> Named(IEnumerable<string> memberNames, IReadOnlyList<Expression> expressions, bool isMember = true)
        {
            var named = memberNames.Zip(expressions, (name, value) => (Name: isMember ? ShapeReader.CamelCase(name) : name, Value: value)).ToArray();
            if (Array.Exists(named, f => f.Name.Length == 0))
            {
                throw Unsupported(body, "a field needs a name that is not empty.");
            }

            if (named.GroupBy(f => f.Name).FirstOrDefault(same => same.Count() > 1) is { } twice)
            {
                throw Unsupported(body, $"{string.Join(" and ", twice.Select(f => Local.Show(f.Value)))} would both be '{twice.Key}' in the result. " +
                    "Names are written in camel case; give one another name.");
            }

            var read = named.ToDictionary(f => f.Name, f => ReadField(f.Value, f.Name, isGrouped));
            foreach (var (name, _) in JavaScriptKeys.InOrder(named, f => f.Name))
            {
                Add(read[name]);
            }

            return [.. named.Select(f => read[f.Name].Plan)];
        }
    }

    /// <summary>Reads one selected field. There is none for a <c>null</c>, which is left out, and for the id every row has.</summary>
    private (Field? Field, RowPlan Plan) ReadField(Expression expression, string? name, bool isGrouped)
    {
        var value = StripConversions(expression);
        if (value is NewExpression or NewArrayExpression or MemberInitExpression or ListInitExpression)
        {
            throw Unsupported(expression, "a field is a value of the node. For fields of a related node, use p.Friends.Select(f => new { … }).");
        }

        var term = Terms.AsValue(Translate(expression));
        switch (term)
        {
            case NothingTerm:
                return (null, new NullPlan());
            case var _ when IsOuterField(term):
                RejectFilters(term, expression);
                return term is PathTerm { SharedAs: not null }
                    ? throw Unsupported(expression, "a value of a node around has no name of its own here: name it next to the sub-select.")
                    : Read(new Field(term, name) { IsOuter = true });
            case PathTerm { Segments.IsEmpty: true, IsKey: false } when value is MemberExpression { Member.Name: nameof(Shape.Id) }:
                return (null, new IdPlan());
            case SubSelectTerm { Fields: null }:
                throw Unsupported(expression, "sorting and paging apply to a sub-select: end with .Select(…) or .SelectAll().");
            case CallTerm { IsSize: true } or PathTerm or SubSelectTerm:
                break;
            case ContextPathTerm { Property.IsMany: true }:
                throw Unsupported(expression, "of a context, a row can hold single values. Read a set in a query of its own: Person.Select(p => p.NickNames).For(QueryContext.Get(\"user\")).");
            case CallTerm or ComputedPathTerm or ContextPathTerm:
                RejectFilters(term, expression);
                break;
            case QuantifierTerm:
                throw Unsupported(expression, "a condition on the members of a relation cannot be a field. Use it in Where.");
            case GroupValuesTerm:
                throw Unsupported(expression, "a row holds keys and aggregates only: Count, Min, Max, or a value of g.Key.");
            default:
                throw Unsupported(expression, "a field must read the node.");
        }

        return Read(new Field(term, name));

        (Field Field, RowPlan Plan) Read(Field field) =>
            (field, new FieldPlan(field, expression.Type == typeof(object) ? value.Type : expression.Type, Local.Show(expression), isGrouped));

        bool IsOuterField(Term term) => term switch
        {
            PathTerm path when path.Scope == _here => false,
            PathTerm { IsNode: false, IsMany: false, Last.List: false } => true,
            CallTerm { IsSize: true, Arguments: [PathTerm counted] } when counted.Scope == _here => false,
            SubSelectTerm relation when relation.Path.Scope == _here => false,
            PathTerm or SubSelectTerm or CallTerm { IsSize: true } =>
                throw Unsupported(expression, "a sub-select can have single values of the nodes around it, and what is computed from them, but not a node, a set or its size. Select it next to the sub-select."),
            _ => false,
        };
    }

    /// <summary>A filter inside a path belongs to a selection or a sort key; a condition would lose it.</summary>
    private static void RejectFilters(Term term, Expression expression)
    {
        if (Terms.Contains(term, t => t is PathTerm { Filter: not null }))
        {
            throw Unsupported(expression, "it reads a filtered set. In a condition, put the filter in Any(…) or All(…): p.Friends.Any(f => a && b).");
        }
    }

    private Term Translate(Expression expression)
    {
        Depth.Check();
        var term = Read(expression);
        if ((term is CallTerm { Name: "not", Arguments: [CallTerm negated] } ? negated : term) is CallTerm call)
        {
            try
            {
                Terms.Check(call);
            }
            catch (QueryException error)
            {
                throw Unsupported(expression, error.Message);
            }
        }

        return term;
    }

    private Term Read(Expression expression)
    {
        if (expression is ParameterExpression parameter && _scope.TryGetValue(parameter, out var argument))
        {
            return argument;
        }

        // Spans cannot be boxed, so they are looked through and never evaluated.
        expression = StripSpan(expression);
        if (Local.IsLocal(expression, _scope))
        {
            return FromValue(Local.Evaluate(expression), expression);
        }

        return expression switch
        {
            MemberExpression member => Member(member),
            MethodCallExpression call => Method(call),
            BinaryExpression binary => Binary(binary),
            UnaryExpression unary => Unary(unary),
            ConditionalExpression conditional => Conditional(conditional),
            TypeBinaryExpression test => throw Unsupported(test, "to test the class of a node, use p.Types().Contains(Node.Ref(classIri))."),
            MemberInitExpression description => Values.AsMember(Describe(description)),
            ListInitExpression data when data.Type == typeof(NodeData) => Describe(data),
            NewArrayExpression { NodeType: ExpressionType.NewArrayInit } array => new ListTerm([.. array.Expressions.Select(Translate)]),
            ListInitExpression list when list.Initializers.All(i => i.Arguments.Count == 1) =>
                new ListTerm([.. list.Initializers.Select(i => Translate(i.Arguments[0]))]),
            _ => throw Unsupported(expression, "it has no counterpart in a query."),
        };
    }

    private Term Member(MemberExpression member)
    {
        if (member.Expression is null)
        {
            throw Unsupported(member, "it has no counterpart in a query.");
        }

        var name = member.Member.Name;
        var receiver = Translate(member.Expression);
        var type = member.Expression.Type;
        if (Nullable.GetUnderlyingType(type) is not null)
        {
            return name == nameof(Nullable<int>.HasValue) ? Bound(receiver, member) : receiver;
        }

        switch (receiver)
        {
            case RowTerm row:
                return row.Members.First(m => m.Name == ShapeReader.CamelCase(name)).Value;
            case GroupTerm group when name == "Key":
                return group.Key;
        }

        if (typeof(Shape).IsAssignableFrom(type))
        {
            return name == nameof(Shape.Id) ? receiver : ReadProperty(receiver, member);
        }

        if (ValueType.SetElement(type) is not null && name is "Count" or "Length" && type != typeof(string))
        {
            return Size(receiver, member);
        }

        if (type == typeof(string) && name == nameof(string.Length))
        {
            return new CallTerm("STRLEN", Text(receiver));
        }

        if (name == nameof(TypedLiteral.Value) && typeof(TypedLiteral).IsAssignableFrom(type))
        {
            return new CallTerm("STR", receiver);
        }

        if (receiver is ContextPathTerm or ContextTerm)
        {
            throw Unsupported(member, "of a context, a query compares properties as they are.");
        }

        if (type == typeof(DateTime) || type == typeof(DateTimeOffset) || type == typeof(DateOnly) || type == typeof(TimeOnly))
        {
            return name switch
            {
                nameof(DateTime.Year) => new CallTerm("YEAR", receiver),
                nameof(DateTime.Month) => new CallTerm("MONTH", receiver),
                nameof(DateTime.Day) => new CallTerm("DAY", receiver),
                nameof(DateTime.Hour) => new CallTerm("HOURS", receiver),
                nameof(DateTime.Minute) => new CallTerm("MINUTES", receiver),
                nameof(DateTime.Second) => new CallTerm("SECONDS", receiver),
                nameof(DateTimeOffset.Offset) => new CallTerm("TIMEZONE", receiver),
                nameof(DateTimeOffset.DateTime) or nameof(DateTimeOffset.UtcDateTime) => receiver,
                _ => throw Unsupported(member, "of a date, a query can read Year, Month, Day, Hour, Minute, Second and Offset."),
            };
        }

        throw Unsupported(member, "it has no counterpart in a query.");
    }

    private static Term ReadProperty(Term receiver, MemberExpression member)
    {
        if (!ShapeReader.IsProperty(member.Member))
        {
            throw Unsupported(member, "it is no property of the shape: only members with [Property(…)] can be queried.");
        }

        return ReadProperty(receiver, ShapeReader.LabelOf(member.Member), member, member.Member.DeclaringType);
    }

    private static Term ReadProperty(Term receiver, string label, Expression expression, Type? declaring = null)
    {
        switch (receiver)
        {
            case PathTerm { Shape: { } shape } path:
                return path.Append(shape.Find(label) ?? throw Unsupported(expression, $"the shape {shape.Name} has no property '{label}'."));
            case PathTerm { Last.List: true }:
                throw ListIsWhole(receiver, expression);
            case PathTerm { Last: { ValueShape: { } missing, Catalog: { } catalog } }:
                throw Unsupported(expression, $"{catalog} does not hold the shape <{missing}> of these nodes.");
            case ContextTerm context when declaring is not null:
                return ContextPath(context.Name, declaring);
            case ContextPathTerm:
                throw Unsupported(expression, "of a context, a query reads the own properties only. Give the node in between a context of its own.");
            default:
                throw Unsupported(expression, "its properties cannot be read here.");
        }

        ContextPathTerm ContextPath(string context, Type shape) =>
            new(context, Shapes.Get(shape).Find(label) ?? throw Unsupported(expression, $"the shape has no property '{label}'."), expression.Type);
    }

    private Term Unary(UnaryExpression unary)
    {
        switch (unary.NodeType)
        {
            case ExpressionType.Not when unary.Type == typeof(bool) || unary.Type == typeof(bool?):
                return Terms.Not(Translate(unary.Operand));
            case ExpressionType.Convert or ExpressionType.ConvertChecked or ExpressionType.TypeAs:
                return Convert(unary);
            case ExpressionType.ArrayLength:
                return Size(Translate(unary.Operand), unary);
            case ExpressionType.Negate or ExpressionType.NegateChecked:
                throw Unsupported(unary, "a query has no unary minus. Write 0 - x.");
            default:
                throw Unsupported(unary, "it has no counterpart in a query.");
        }
    }

    private Term Convert(UnaryExpression conversion)
    {
        var term = Translate(conversion.Operand);
        var from = Nullable.GetUnderlyingType(conversion.Operand.Type) ?? conversion.Operand.Type;
        var to = Nullable.GetUnderlyingType(conversion.Type) ?? conversion.Type;
        if (typeof(Shape).IsAssignableFrom(to))
        {
            return Cast(term, to, conversion);
        }

        if (IsInteger(to) && !from.IsEnum && !IsInteger(from) && from != typeof(object) && !IsWhole(term))
        {
            throw Unsupported(conversion, "a query does not cut off fractions. Use Math.Floor, Math.Round or Math.Ceiling.");
        }

        // The conversions C# needs between number types, nullables, dates and object say nothing about the value.
        return term;
    }

    private static bool IsInteger(Type type) => !type.IsEnum && Type.GetTypeCode(type) is >= TypeCode.SByte and <= TypeCode.UInt64;

    private static bool IsWhole(Term term) => term is CallTerm
    {
        Name: "STRLEN" or "ROUND" or "CEIL" or "FLOOR" or "YEAR" or "MONTH" or "DAY" or "HOURS" or "MINUTES" or "count",
    };

    private static Term Cast(Term term, Type to, Expression expression)
    {
        if (AsNodes(term) is PathTerm { Shape: { } shape } path)
        {
            // A cast to a base class reads the same node with fewer properties; it is no cast in the query.
            return to.IsAssignableFrom(shape.Type) ? path
                : shape.Catalog is { } catalog ? throw Unsupported(expression, $"a shape of {catalog} has no class to be read as.")
                : path with { Shape = Shapes.Get(to) };
        }

        return term is PathTerm { Last.List: true } ? throw ListIsWhole(term, expression)
            : term is ContextTerm or ContextPathTerm or CallTerm ? term
            : throw Unsupported(expression, "only a relation can be read as another shape.");
    }

    /// <summary>A property that can hold nodes as well as literals, read as nodes. Anything else stays what it is.</summary>
    private static Term AsNodes(Term term) => term is PathTerm { Shape: null, Last.HoldsNodes: true } path ? path with { Shape = Shapes.Root } : term;

    private Term Conditional(ConditionalExpression conditional)
    {
        var test = Translate(conditional.Test);
        return test is LiteralTerm { Value: bool known }
            ? Translate(known ? conditional.IfTrue : conditional.IfFalse)
            : new CallTerm("IF", test, Choice(conditional.IfTrue), Choice(conditional.IfFalse));
    }

    private Term Binary(BinaryExpression binary)
    {
        switch (binary.NodeType)
        {
            case ExpressionType.AndAlso or ExpressionType.And when IsCondition(binary):
                return Terms.And(Translate(binary.Left), Translate(binary.Right));
            case ExpressionType.OrElse or ExpressionType.Or when IsCondition(binary):
                return Terms.Or(Translate(binary.Left), Translate(binary.Right));
            case ExpressionType.Coalesce:
                return CallTerm.Of("COALESCE", [Choice(binary.Left), .. Alternatives(binary.Right)]);
            case ExpressionType.Equal:
                return Compare("=", binary);
            case ExpressionType.NotEqual:
                return Compare("!=", binary);
            case ExpressionType.GreaterThan:
                return Compare(">", binary);
            case ExpressionType.GreaterThanOrEqual:
                return Compare(">=", binary);
            case ExpressionType.LessThan:
                return Compare("<", binary);
            case ExpressionType.LessThanOrEqual:
                return Compare("<=", binary);
            case ExpressionType.Add or ExpressionType.AddChecked when binary.Type == typeof(string):
                return CallTerm.Of("CONCAT", [.. Parts(binary)]);
            case ExpressionType.Add or ExpressionType.AddChecked:
                return Arithmetic("+", binary);
            case ExpressionType.Subtract or ExpressionType.SubtractChecked:
                return Arithmetic("-", binary);
            case ExpressionType.Multiply or ExpressionType.MultiplyChecked:
                return Arithmetic("*", binary);
            case ExpressionType.Divide when IsInteger(Nullable.GetUnderlyingType(binary.Type) ?? binary.Type):
                throw Unsupported(binary, "C# would cut off the fraction, a query does not. Divide decimals: (decimal)p.Count / 2.");
            case ExpressionType.Divide:
                return Arithmetic("/", binary);
            default:
                throw Unsupported(binary, "a query has the operators == != < <= > >= && || ! + - * / ?? and ?:.");
        }

        static bool IsCondition(BinaryExpression e) => e.Type == typeof(bool) || e.Type == typeof(bool?);

        IEnumerable<Term> Alternatives(Expression right) =>
            StripConversions(right) is BinaryExpression { NodeType: ExpressionType.Coalesce } more
                ? Alternatives(more.Right).Prepend(Choice(more.Left))
                : [Choice(right)];
    }

    private CallTerm Arithmetic(string name, BinaryExpression binary)
    {
        if (IsEnum(StripConversions(binary.Left)) || IsEnum(StripConversions(binary.Right)))
        {
            throw Unsupported(binary, "an enum is stored as its text, not as a number.");
        }

        var type = Nullable.GetUnderlyingType(binary.Type) ?? binary.Type;
        return Type.GetTypeCode(type) is >= TypeCode.SByte and <= TypeCode.Decimal
            ? new CallTerm(name, Translate(binary.Left), Translate(binary.Right))
            : throw Unsupported(binary, "a query calculates with numbers only.");
    }

    /// <summary>A value to choose from.</summary>
    private Term Choice(Expression expression) => Translate(expression) switch
    {
        NothingTerm => throw Unsupported(expression, "a query cannot give null for a value. Give a constant, or select both values."),
        var term => term,
    };

    /// <summary>The parts of <c>a + b + c</c>, from the left; every part that is no text is made one.</summary>
    private List<Term> Parts(Expression expression)
    {
        Depth.Check();
        return expression is BinaryExpression { NodeType: ExpressionType.Add } sum && sum.Type == typeof(string) && !Local.IsLocal(sum, _scope)
            ? [.. Parts(sum.Left), TextOf(sum.Right)]
            : [TextOf(expression)];
    }

    private Term TextOf(Expression expression)
    {
        expression = StripConversions(expression);
        if (IsEnum(expression) && Local.IsLocal(expression, _scope) && Local.Evaluate(expression) is { } constant)
        {
            return new LiteralTerm(constant.ToString()!);
        }

        RejectOwnText(expression);
        return IsSet(expression)
            ? throw Unsupported(expression, "a set has no text. Select it, and join its values in the result.")
            : AsText(Translate(expression), expression.Type);
    }

    /// <summary>Refuses a value that C# writes in another way than a store does: <c>Paid</c> and <c>paid</c>, <c>True</c> and <c>true</c>.</summary>
    private void RejectOwnText(Expression value)
    {
        value = StripConversions(value);
        if ((IsEnum(value) || (Nullable.GetUnderlyingType(value.Type) ?? value.Type) == typeof(bool)) && !Local.IsLocal(value, _scope))
        {
            throw Unsupported(value, $"C# and a store write it as different texts. For the text of the store, write Expr.Str({Local.Show(value)}).");
        }
    }

    private bool IsSet(Expression expression) =>
        expression.Type != typeof(string) && ValueType.SetElement(expression.Type) is not null && !Local.IsLocal(expression, _scope);

    private const string EnumHasNoOrder =
        "an enum is stored as its text, which has another order. To use the order of the text, read it as one: p.Get<string>(\"status\").";

    private static bool IsEnum(Expression expression) => (Nullable.GetUnderlyingType(expression.Type) ?? expression.Type).IsEnum;

    private static Term AsText(Term term, Type type) => term switch
    {
        NothingTerm => new LiteralTerm(""),
        LiteralTerm { Value: string } => term,
        TypedTerm typed => new LiteralTerm(typed.Text),
        LiteralTerm { Value: bool flag } => new LiteralTerm(flag ? "True" : "False"),
        LiteralTerm { Value: double number } => new LiteralTerm(new JsonWriter().Number(number).ToString()),
        _ when type == typeof(string) => Text(term),
        _ => new CallTerm("STR", term),
    };

    /// <summary>A value that text functions can take: the IRI of a node counts as text only after <c>STR</c>.</summary>
    private static Term Text(Term term) => term is PathTerm { IsNode: true } ? new CallTerm("STR", term) : term;

    private static Term Bound(Term term, Expression expression) => term switch
    {
        PathTerm { IsMany: true } => throw Unsupported(expression, "a set is never null. Use Any() to ask whether it has members."),
        PathTerm { Last.List: true } => throw ListIsWhole(term, expression),
        _ => new CallTerm("BOUND", term),
    };

    private static Expression StripConversions(Expression expression)
    {
        while (expression is UnaryExpression { NodeType: ExpressionType.Convert or ExpressionType.ConvertChecked } conversion
            && !typeof(Shape).IsAssignableFrom(conversion.Type))
        {
            expression = conversion.Operand;
        }

        return expression;
    }

    /// <summary>C# 14 turns <c>array.Contains(x)</c> into a call on a span, with a conversion around the array.</summary>
    private static Expression StripSpan(Expression expression) => expression switch
    {
        MethodCallExpression { Method.Name: "op_Implicit", Arguments: [var array] } call when IsSpan(call.Type) => array,
        UnaryExpression { NodeType: ExpressionType.Convert } conversion when IsSpan(conversion.Type) => conversion.Operand,
        _ => expression,
    };

    private static bool IsSpan(Type type) => type.IsGenericType
        && (type.GetGenericTypeDefinition() == typeof(ReadOnlySpan<>) || type.GetGenericTypeDefinition() == typeof(Span<>));

    private static QueryException Unsupported(Expression expression, string reason) =>
        new($"`{Local.Show(expression)}` cannot be used in a query: {reason}");

    private static QueryException ListIsWhole(Term list, Expression expression) =>
        Unsupported(expression, $"the list '{(list is ContextPathTerm of ? of.Property : ((PathTerm)list).Last!).Label}' is read whole, its members in order. Select it, and work with the result.");
}

/// <summary>The object a composite group key is: each member with the path it stands for.</summary>
internal sealed record RowTerm(ImmutableArray<(string Name, Term Value)> Members) : Term;

/// <summary>A group: its key, and the members it holds.</summary>
internal sealed record GroupTerm(Term Key, ShapeMetadata Shape) : Term;

/// <summary>A value of each member of a group, before it is counted.</summary>
internal sealed record GroupValuesTerm(Term Value, bool IsDistinct) : Term;

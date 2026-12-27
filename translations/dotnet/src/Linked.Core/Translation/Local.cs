using System.Linq.Expressions;
using System.Reflection;
using System.Text.RegularExpressions;

namespace Linked;

/// <summary>
/// The parts of an expression that belong to the program and not to the query: captured variables, constants and
/// calls on them. They are evaluated when the query is built.
/// </summary>
internal static partial class Local
{
    [ThreadStatic]
    private static Memory? _memory;

    /// <summary>
    /// Until the result is disposed, what is evaluated is kept, so that a method of the program runs once however often the
    /// translation looks at its call.
    /// </summary>
    public static IDisposable Remember() => _memory = new Memory(_memory);

    /// <summary>Whether the expression reads nothing of the query.</summary>
    public static bool IsLocal(Expression expression, IReadOnlyDictionary<ParameterExpression, Term> scope)
    {
        var finder = new QueryPartFinder(scope);
        finder.Visit(expression);
        return !finder.Found;
    }

    public static object? Evaluate(Expression expression)
    {
        switch (expression)
        {
            case ConstantExpression constant:
                return constant.Value;
            case MemberExpression { Member: FieldInfo field } captured when captured.Expression is null or ConstantExpression:
                return field.GetValue(((ConstantExpression?)captured.Expression)?.Value);
        }

        if (_memory?.Values.TryGetValue(expression, out var known) == true)
        {
            return known;
        }

        try
        {
            var body = _memory is { Values.Count: > 0 } memory ? new Recall(memory).Visit(expression)! : expression;
            var value = Expression.Lambda<Func<object?>>(Expression.Convert(body, typeof(object))).Compile(preferInterpretation: true)();
            _memory?.Values.Add(expression, value);
            return value;
        }
        catch (Exception error) when (error is not QueryException)
        {
            throw new QueryException($"`{Show(expression)}` could not be evaluated: {error.Message}" +
                (error is InvalidCastException ? " To refer to a node of a shape, write Node.Ref<Person>(id)." : ""), error);
        }
    }

    /// <summary>The expression as the developer wrote it, more or less: captured variables by their name.</summary>
    public static string Show(Expression expression)
    {
        try
        {
            // The runtime writes an expression recursively and without a limit.
            new DepthLimit().Visit(expression);
        }
        catch (QueryException)
        {
            return "…";
        }

        return CompilerNames().Replace(new WithoutConversions().Visit(expression).ToString(), "$1");
    }

    /// <summary>What the compiler makes up for closures, anonymous types, initialisers and the variables of an async method.</summary>
    [GeneratedRegex(@"Void Add\([^()]*\)|value\([^()]*\)\.|<>\w+(?:`\d+)?|<(\w+)>\d+__\d+")]
    private static partial Regex CompilerNames();

    private sealed class Memory(Memory? outer) : IDisposable
    {
        public Dictionary<Expression, object?> Values { get; } = new(ReferenceEqualityComparer.Instance);

        public void Dispose() => _memory = outer;
    }

    /// <summary>Puts values that are known in the place of what gave them.</summary>
    private sealed class Recall(Memory memory) : ExpressionVisitor
    {
        public override Expression? Visit(Expression? node)
        {
            Depth.Check();
            return node is not null && memory.Values.TryGetValue(node, out var value) ? Expression.Constant(value, node.Type) : base.Visit(node);
        }
    }

    private sealed class DepthLimit : ExpressionVisitor
    {
        private int _depth;

        public override Expression? Visit(Expression? node)
        {
            if (++_depth > 100)
            {
                throw new QueryException("The expression is too deep to show.");
            }

            base.Visit(node);
            _depth--;
            return node;
        }
    }

    /// <summary>Leaves out the conversions of the compiler, by showing what they convert under its own name.</summary>
    private sealed class WithoutConversions : ExpressionVisitor
    {
        protected override Expression VisitUnary(UnaryExpression node) => node.NodeType is ExpressionType.Convert or ExpressionType.ConvertChecked
            ? Expression.Parameter(node.Type, Show(node.Operand))
            : base.VisitUnary(node);

        protected override Expression VisitMethodCall(MethodCallExpression node) => node is { Method.Name: "op_Implicit", Arguments: [var operand] }
            ? Expression.Parameter(node.Type, Show(operand))
            : base.VisitMethodCall(node);
    }

    private sealed class QueryPartFinder(IReadOnlyDictionary<ParameterExpression, Term> scope) : ExpressionVisitor
    {
        private int _lambdas;

        public bool Found { get; private set; }

        public override Expression? Visit(Expression? node)
        {
            Depth.Check();
            return Found ? node : base.Visit(node);
        }

        protected override Expression VisitParameter(ParameterExpression node)
        {
            Found |= scope.ContainsKey(node);
            return node;
        }

        protected override Expression VisitMethodCall(MethodCallExpression node)
        {
            // These have no meaning outside a query. Node.Ref and the like run here.
            Found |= node.Method.DeclaringType == typeof(Expr) || node.Method.DeclaringType == typeof(NodeExtensions)
                || Translator.IsMatch(node.Method) || QueryExtensions.Of(node.Method) is not null;
            return base.VisitMethodCall(node);
        }

        protected override Expression VisitLambda<T>(Expression<T> node)
        {
            _lambdas++;
            base.VisitLambda(node);
            _lambdas--;
            return node;
        }

        protected override Expression VisitMemberInit(MemberInitExpression node)
        {
            // A description keeps the order in which its properties are written, which an instance would lose. Inside
            // a lambda, as in items.Select(i => new Person { … }), only running it can tell how many there are.
            Found |= _lambdas == 0 && typeof(Shape).IsAssignableFrom(node.Type);
            return base.VisitMemberInit(node);
        }

        protected override Expression VisitMember(MemberExpression node)
        {
            base.VisitMember(node);
            if (!Found && node.Expression is not null && typeof(Shape).IsAssignableFrom(node.Expression.Type)
                && (node.Member.IsDefined(typeof(PropertyAttribute)) || node.Member.Name == nameof(Shape.Id))
                && Evaluate(node.Expression) is Shape shape
                && (node.Member.Name == nameof(Shape.Id) ? shape.ContextName is not null : shape is { IsReference: true, HasValues: false }))
            {
                Found = true;
            }

            return node;
        }
    }
}

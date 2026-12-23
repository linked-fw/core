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

        try
        {
            var body = Expression.Convert(expression, typeof(object));
            return Expression.Lambda<Func<object?>>(body).Compile(preferInterpretation: true)();
        }
        catch (Exception error) when (error is not QueryException)
        {
            throw new QueryException($"`{Show(expression)}` could not be evaluated: {error.Message}", error);
        }
    }

    /// <summary>The expression as the developer wrote it, more or less: captured variables by their name.</summary>
    public static string Show(Expression expression) => CompilerNames().Replace(expression.ToString(), "");

    /// <summary>The names the compiler gives to closures and anonymous types.</summary>
    [GeneratedRegex(@"value\([^()]*\)\.|<>\w+(`\d+)?")]
    private static partial Regex CompilerNames();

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
            Found |= node.Method.DeclaringType == typeof(Expr) || node.Method.DeclaringType == typeof(NodeExtensions);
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
            if (!Found && node.Expression is not null && node.Member.IsDefined(typeof(PropertyAttribute))
                && Evaluate(node.Expression) is Shape { IsReference: true })
            {
                Found = true;
            }

            return node;
        }
    }
}

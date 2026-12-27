using System.Collections.Immutable;
using System.Globalization;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.RegularExpressions;

namespace Linked;

/// <content>Method calls.</content>
internal sealed partial class Translator
{
    private const string ComparedWithZero = "compare the result with 0, on the right: a.CompareTo(b) > 0.";

    /// <summary>Whether it is <c>Article.Match(…)</c> or <c>Linked&lt;Article&gt;.Match(…)</c>.</summary>
    public static bool IsMatch(MethodInfo method) => method is { Name: "Match", DeclaringType: { } type }
        && (type == typeof(ShapeQueries) || (type.IsGenericType && type.GetGenericTypeDefinition() == typeof(Linked<>)));

    private Term Method(MethodCallExpression call)
    {
        var declaring = call.Method.DeclaringType!;
        var name = call.Method.Name;
        if (declaring == typeof(Expr))
        {
            return Function(call);
        }

        if (IsMatch(call.Method))
        {
            var shape = Shapes.Get((declaring.IsGenericType ? declaring.GetGenericArguments() : call.Method.GetGenericArguments())[0]);
            var all = new PathTerm(shape) { Scope = _here }.Append(PropertyMetadata.Match(shape));
            return call.Arguments.Count == 0 ? all : Filter(all, Lambda(call.Arguments[0]), call);
        }

        if (QueryExtensions.Of(call.Method) is { } extension)
        {
            return OfExtension(extension, call);
        }

        if (declaring == typeof(NodeExtensions))
        {
            return OnNode(call);
        }

        if (name is nameof(Equals) && call.Type == typeof(bool))
        {
            return EqualsMethod(call);
        }

        if (name == nameof(Enumerable.Contains) && declaring != typeof(string))
        {
            return ContainsMethod(call);
        }

        if (declaring == typeof(Enumerable))
        {
            return OnSet(call);
        }

        if (declaring == typeof(string))
        {
            return OnString(call);
        }

        if (declaring == typeof(Math) || declaring == typeof(MathF))
        {
            return OnNumber(call);
        }

        if (declaring == typeof(decimal) && name is nameof(Math.Round) or nameof(Math.Floor) or nameof(Math.Ceiling))
        {
            return OnNumber(call);
        }

        if (declaring == typeof(Regex))
        {
            return OnRegex(call);
        }

        if (name == nameof(ToString) && call is { Object: { } value, Arguments.Count: 0 })
        {
            RejectOwnText(value);
            return Str(value);
        }

        if (declaring == typeof(Uri) && name == nameof(Uri.EscapeDataString))
        {
            return new CallTerm("ENCODE_FOR_URI", Text(Translate(call.Arguments[0])));
        }

        if (Nullable.GetUnderlyingType(declaring) is not null && call.Arguments.Count == 1)
        {
            // GetValueOrDefault(other)
            return new CallTerm("COALESCE", Translate(call.Object!), Translate(call.Arguments[0]));
        }

        throw Unsupported(call, name == nameof(string.CompareTo)
            ? ComparedWithZero
            : "it has no counterpart in a query. Call it before the query, on values of your own.");
    }

    private CallTerm Str(Expression value) => IsSet(StripConversions(value))
        ? throw Unsupported(value, "a set has no text. Select it, and join its values in the result.")
        : new CallTerm("STR", Translate(value));

    private Term EqualsMethod(MethodCallExpression call)
    {
        var (left, right) = call.Object is { } instance ? (instance, call.Arguments[0]) : (call.Arguments[0], call.Arguments[1]);
        if (call.Arguments.Count > (call.Object is null ? 2 : 1))
        {
            CheckComparison(call);
        }

        (left, right) = (StripConversions(left), StripConversions(right));
        return Equal("=", left, right, call);
    }

    /// <summary>A function or an aggregate that a package adds.</summary>
    private CallTerm OfExtension(QueryExtensionInfo extension, MethodCallExpression call)
    {
        var parameters = call.Method.GetParameters();
        var arguments = call.Arguments
            .SelectMany((a, i) => parameters[i].IsDefined(typeof(ParamArrayAttribute), inherit: false) ? Items(a) : [a])
            .Select(Translate).ToImmutableArray();
        RejectLists(call, [.. arguments]);
        if (call.Method.GetCustomAttribute<QueryFunctionAttribute>() is { } function)
        {
            return arguments[0] is PathTerm { IsMany: true } many ? throw OfMany(many, call) : Named(function.Name);
        }

        // The values of a group are given as a set, as those of a node are.
        var values = arguments[0] is GroupValuesTerm { IsDistinct: false } ofGroup ? ofGroup.Value : arguments[0];
        return values is not (PathTerm { IsNode: false, Segments.IsEmpty: false } or CallTerm) || Terms.Contains(values, Terms.IsAggregate)
            ? throw Unsupported(call, "it combines the values of a property: b.Breaks.Hull(), or g.Select(b => b.During).Hull() of a group.")
            : Named(call.Method.GetCustomAttribute<QueryAggregateAttribute>()!.Name) with { Arguments = arguments.SetItem(0, values), IsCombined = true };

        CallTerm Named(string? name) => new($"{extension.Name}.{QueryExtensionInfo.NameOf(call.Method, name)}", arguments);
    }

    private static QueryException OfMany(PathTerm path, Expression call) => Unsupported(call,
        $"'{path.Labels}' has several values, and this would give one for each. Ask each member, in Select or Any of the relation, or combine the values first.");

    /// <summary><c>set.Contains(value)</c>, in every form it has: on a set of the node, or on a list of the program.</summary>
    private Term ContainsMethod(MethodCallExpression call)
    {
        IReadOnlyList<Expression> parts = call.Object is null ? call.Arguments : call.Arguments.Prepend(call.Object).ToArray();
        if (parts.Count > 2 && Local.Evaluate(parts[2]) is not null)
        {
            throw Unsupported(call, "a query compares by value; it takes no comparer.");
        }

        var set = StripSpan(parts[0]);
        if (Local.IsLocal(set, _scope))
        {
            if (Values.ComparesInItsOwnWay(Local.Evaluate(set)))
            {
                throw Unsupported(call, "the set has a comparer of its own, and a query compares exactly. To ignore case, compare ToLower() with a list in lower case.");
            }

            return OneOf("in", Translate(parts[1]), Members(set), call);
        }

        if (StripConversions(set) is NewArrayExpression or ListInitExpression)
        {
            return OneOf("in", Translate(parts[1]), Members(set), call);
        }

        return Compare("=", Translate(set), Operand(parts[1], set), call);
    }

    private ImmutableArray<Term> Members(Expression list) =>
        Translate(list) is ListTerm { Items: var items }
            ? items
            : throw Unsupported(list, "a list of values is expected here.");

    private Term Function(MethodCallExpression call)
    {
        var arguments = call.Arguments;
        switch (call.Method.Name)
        {
            case nameof(Expr.Str):
                return Str(arguments[0]);
            case nameof(Expr.Now):
                return new CallTerm("NOW");
            case nameof(Expr.Count):
                return new CallTerm("count", new PathTerm(Shapes.Root) { Scope = _here });
            case nameof(Expr.CountDistinct):
                return Aggregate("count", arguments[0], call);
            case nameof(Expr.Min):
                return Aggregate("min", arguments[0], call);
            case nameof(Expr.Max):
                return Aggregate("max", arguments[0], call);
            case nameof(Expr.Concat):
                return CallTerm.Of("CONCAT", [.. AtLeastTwo(Items(arguments[0]).Select(TextOf))]);
            case nameof(Expr.FirstDefined):
                return CallTerm.Of("COALESCE", [.. AtLeastTwo(Items(arguments[0]).Select(Choice))]);
            case nameof(Expr.HasOther):
                return HasOther(arguments[0], arguments[1], call);
            case nameof(Expr.NotOneOf):
                return OneOf("not-in", Translate(arguments[0]), Members(arguments[1]), call);
            case nameof(Expr.Where):
                return Filter(Translate(arguments[0]), Lambda(arguments[1]), call);
            case nameof(Expr.Unset):
                return new NothingTerm(IsExplicit: true);
        }

        var function = call.Method.Name switch
        {
            nameof(Expr.Before) => "STRBEFORE",
            nameof(Expr.After) => "STRAFTER",
            nameof(Expr.Md5) => "MD5",
            nameof(Expr.Sha256) => "SHA256",
            nameof(Expr.Sha512) => "SHA512",
            nameof(Expr.Lang) => "LANG",
            nameof(Expr.Datatype) => "DATATYPE",
            nameof(Expr.Iri) => "IRI",
            nameof(Expr.IsIri) => "isIRI",
            nameof(Expr.IsBlank) => "isBlank",
            nameof(Expr.IsLiteral) => "isLiteral",
            nameof(Expr.IsNumeric) => "isNumeric",
            nameof(Expr.Timezone) => "TIMEZONE",
            nameof(Expr.Tz) => "TZ",
            _ => throw Unsupported(call, "it is unknown."),
        };
        var terms = arguments.Select(Translate).ToImmutableArray();
        if (function is "STRBEFORE" or "STRAFTER" or "MD5" or "SHA256" or "SHA512")
        {
            terms = terms.SetItem(0, Text(terms[0]));
        }

        RejectLists(call, [.. terms]);
        return new CallTerm(function, terms);

        ImmutableArray<Term> AtLeastTwo(IEnumerable<Term> parts) =>
            parts.ToImmutableArray() is { Length: >= 2 } enough ? enough : throw Unsupported(call, "it needs at least two values.");
    }

    private static IEnumerable<Expression> Items(Expression array) => array is NewArrayExpression { NodeType: ExpressionType.NewArrayInit } items
        ? items.Expressions
        : throw Unsupported(array, "write the values as separate arguments.");

    private CallTerm Aggregate(string name, Expression argument, Expression call)
    {
        var term = Translate(argument);
        RejectLists(call, term);
        if (name != "count" && term is PathTerm { IsNode: true })
        {
            throw Unsupported(call, "nodes have no lowest or highest. Use one of their properties: p.Friends.Max(f => f.Age).");
        }

        if (name != "count" && term is ContextPathTerm)
        {
            throw Unsupported(call, NoExtremeOfContext);
        }

        return Terms.Contains(term, Terms.IsAggregate)
            ? throw Unsupported(call, "an aggregate cannot hold another.")
            : new CallTerm(name, term);
    }

    private Term OnNode(MethodCallExpression call)
    {
        var receiver = Translate(call.Arguments[0]);
        switch (call.Method.Name)
        {
            case nameof(NodeExtensions.Each):
                return call.Arguments.Count == 1 ? receiver
                    : receiver is not PathTerm { IsNode: true } ? throw Unsupported(call, "it goes on from a relation.")
                    : ValueType.SetElement(call.Method.ReturnType.GetGenericArguments()[0]) is not null
                    ? throw Unsupported(call, "it would be a list of lists. Use SelectMany, which gives one.")
                    : Inner(Lambda(call.Arguments[1]), receiver).Translate(Lambda(call.Arguments[1]).Body);
            case nameof(NodeExtensions.Types):
                return receiver is PathTerm { IsNode: true } node
                    ? node.Append(PropertyMetadata.Types)
                    : throw Unsupported(call, "only a node has types.");
            case nameof(NodeExtensions.Get) or nameof(NodeExtensions.GetAll):
                return ReadProperty(receiver, (string)Local.Evaluate(call.Arguments[1])!, call);
            case nameof(NodeExtensions.SharedAs) or nameof(NodeExtensions.SharedWith):
                var name = call.Method.Name == nameof(NodeExtensions.SharedAs) || Local.IsLocal(call.Arguments[1], _scope) ? LocalText(call.Arguments[1])
                    : Translate(call.Arguments[1]) switch
                    {
                        PathTerm { SharedAs: { } shared } => shared,
                        SubSelectTerm { Path.SharedAs: { } shared } => shared,
                        _ => throw Unsupported(call, "the other path needs a name: p.Hobby.SharedWith(p.BestFriend.Hobby.SharedAs(\"hobby\"))."),
                    };
                return name.Length == 0 ? throw Unsupported(call, "the end of a path needs a name that is not empty.") : receiver switch
                {
                    PathTerm { Segments.Length: > 0 } path => path with { SharedAs = name },
                    SubSelectTerm { Path: var path } relation => relation with { Path = path with { SharedAs = name } },
                    _ => throw Unsupported(call, "only the end of a path of properties can have a name, not the node of the query or a computed value."),
                };
            case nameof(NodeExtensions.Select):
                return SubSelect(receiver, call, Lambda(call.Arguments[1]));
            case nameof(NodeExtensions.SelectAll):
                return SubSelect(receiver, call, relation => Selections.All(relation.Shape));
            case nameof(NodeExtensions.PreloadFor):
                return Selections.Preload(receiver, Local.Evaluate(call.Arguments[1]) as IFieldSource
                    ?? throw Unsupported(call, "it needs a query or a field set."));
            case nameof(NodeExtensions.Add):
                return Change(receiver, call) with { Added = Combined(Change(receiver, call).Added, Members(call.Arguments[1])) };
            case nameof(NodeExtensions.Remove):
                return Change(receiver, call) with { Removed = Combined(Change(receiver, call).Removed, Members(call.Arguments[1])) };
            default:
                throw Unsupported(call, "it is unknown.");
        }

        static ImmutableArray<Term> Combined(ImmutableArray<Term>? before, ImmutableArray<Term> more) => (before ?? []).AddRange(more);
    }

    private static SetChangeTerm Change(Term receiver, Expression call) => receiver switch
    {
        SetChangeTerm change => change,
        PathTerm { Shape: not null, Filter: null, Segments: [_] } path => new SetChangeTerm(null, null) { Source = path },
        _ => throw Unsupported(call, "Add and Remove change a relation of the node itself: Friends = p.Friends.Add(…)."),
    };

    private Term OnSet(MethodCallExpression call)
    {
        var name = call.Method.Name;
        var receiver = Translate(call.Arguments[0]);
        if (name is nameof(Enumerable.ToList) or nameof(Enumerable.ToArray) or nameof(Enumerable.AsEnumerable) or nameof(Enumerable.Cast)
            && call.Method.GetGenericArguments()[0] == (ValueType.SetElement(call.Arguments[0].Type) ?? typeof(object)))
        {
            return receiver;
        }

        if (receiver is ListTerm)
        {
            throw Unsupported(call, "of a list of your own, a query has Contains: names.Contains(p.Name).");
        }

        if (receiver is GroupTerm or GroupValuesTerm)
        {
            return OnGroup(receiver, call);
        }

        RejectLists(call, receiver);
        var lambda = call.Arguments.Count > 1 && call.Arguments[1] is LambdaExpression or UnaryExpression { NodeType: ExpressionType.Quote }
            ? Lambda(call.Arguments[1])
            : null;
        switch (name)
        {
            case nameof(Enumerable.Where) when lambda is not null:
                return Filter(receiver, lambda, call);
            case nameof(Enumerable.Any) when lambda is null && receiver is PathTerm { Shape: not null, Segments.Length: > 0 } relation:
                return OfMembers(relation, scope => new CallTerm("BOUND", new PathTerm(relation.Shape!) { Scope = scope }), negated: false) with { IsBare = relation.Filter is null };
            case nameof(Enumerable.Any) when lambda is null:
                return new CallTerm(">", Size(receiver, call), new LiteralTerm(0d));
            case nameof(Enumerable.Any):
                return Quantifier(receiver, lambda!, every: false, call);
            case nameof(Enumerable.All):
                return Quantifier(receiver, lambda!, every: true, call);
            case nameof(Enumerable.Count) or nameof(Enumerable.LongCount) when lambda is null:
                return Size(receiver, call);
            case nameof(Enumerable.Count) or nameof(Enumerable.LongCount):
                throw Unsupported(call, "filter first: p.Friends.Where(f => …).Count().");
            case nameof(Enumerable.Min) or nameof(Enumerable.Max):
                RejectEnums(lambda?.Body, call);
                var values = lambda is null ? receiver : Inner(lambda, receiver).Translate(lambda.Body);
                return values is ContextPathTerm ? throw Unsupported(call, NoExtremeOfContext)
                    : values is PathTerm { IsNode: false }
                    ? new CallTerm(name == nameof(Enumerable.Min) ? "min" : "max", values)
                    : throw Unsupported(call, "it needs a property with literals, such as p.Friends.Max(f => f.Age).");
            case nameof(Enumerable.OfType) or nameof(Enumerable.Cast):
                return Cast(receiver, call.Method.GetGenericArguments()[0], call);
            case nameof(Enumerable.SelectMany) when lambda is not null && call.Arguments.Count == 2:
                return receiver is PathTerm { IsNode: true }
                    ? Inner(lambda, receiver).Translate(lambda.Body)
                    : throw Unsupported(call, "it goes on from a relation. Put sorting and paging after it.");
            case nameof(Enumerable.Select) when lambda is { Parameters.Count: 1 }:
                return SubSelect(receiver, call, lambda);
            case nameof(Enumerable.OrderBy) or nameof(Enumerable.OrderByDescending) or nameof(Enumerable.ThenBy) or nameof(Enumerable.ThenByDescending)
                when lambda is not null && call.Arguments.Count == 2:
                return Sort(receiver, lambda, call);
            case nameof(Enumerable.Take) when call.Arguments[1].Type == typeof(int):
                return Page(receiver, call, Paging.Take);
            case nameof(Enumerable.Skip):
                return Page(receiver, call, Paging.Skip);
            default:
                throw Unsupported(call, "of LINQ, a set inside a query has Where, Select, SelectMany, SelectAll, OfType, Each, Any, All, Contains, " +
                    "Count, Min, Max, OrderBy, ThenBy, Skip and Take.");
        }
    }

    private Term Quantifier(Term receiver, LambdaExpression lambda, bool every, Expression call)
    {
        switch (receiver)
        {
            case PathTerm { Shape: { } shape } relation:
                return OfMembers(relation, Predicate, negated: every);

                Term Predicate(Scope scope)
                {
                    var predicate = AtMember(lambda, shape, scope).ReadCondition(lambda) ?? throw Unsupported(call, "the condition is always true.");
                    return every ? Terms.Not(predicate) : predicate;
                }

            case ContextPathTerm:
                throw Unsupported(call, "of a context, a query reads values and no conditions. Ask in a query of its own: Person.Select().For(QueryContext.Get(\"user\")).");
            case PathTerm literals when !every
                && Inner(lambda, literals).Translate(lambda.Body) is CallTerm { Name: "=", Arguments: [PathTerm same, _] } equal && same == literals:
                return equal;
            default:
                throw Unsupported(call, "of a set of literals, a query can only ask whether it holds a value: p.NickNames.Contains(\"Moa\").");
        }
    }

    /// <summary>
    /// A condition on the members. A filter of the relation is a part of it: "every filtered one is" is "none passes the filter and is not".
    /// Behind a filter on an earlier relation it is a quantifier on that one, about the members that pass and have some fitting member
    /// further on (SPEC section 6).
    /// </summary>
    private static QuantifierTerm OfMembers(PathTerm relation, Func<Scope, Term> predicate, bool negated)
    {
        var last = relation.Segments.Length - 1;
        if (relation.Filter is not { } filter)
        {
            var scope = new Scope();
            return new(relation, scope, predicate(scope), negated);
        }

        relation = relation with { Filter = null };
        if (filter.Segment == last)
        {
            return new(relation, filter.Scope, Terms.And(filter.Condition, predicate(filter.Scope)), negated);
        }

        var filtered = relation with { Segments = relation.Segments[..(filter.Segment + 1)], Shape = filter.Shape };
        var further = relation with { Segments = relation.Segments[(filter.Segment + 1)..], Scope = filter.Scope };
        return new(filtered, filter.Scope, Terms.And(filter.Condition, OfMembers(further, predicate, negated: false)), negated);
    }

    private Term Filter(Term receiver, LambdaExpression lambda, Expression call)
    {
        if (receiver is not PathTerm { Segments.Length: > 0 } path)
        {
            throw Unsupported(call, "filter a set before sorting, paging or selecting from it.");
        }

        // A second filter on the same members is a part of the first.
        var segment = path.Segments.Length - 1;
        var scope = path.Filter is { } before && before.Segment == segment ? before.Scope : new Scope();
        var condition = AtMember(lambda, path.Shape, scope).ReadCondition(lambda);
        if (condition is null)
        {
            return path;
        }

        return path.Filter switch
        {
            null => path with { Filter = new PathFilter(segment, condition, scope, path.Shape) },
            { } first when first.Segment == segment => path with { Filter = first with { Condition = Terms.And(first.Condition, condition) } },
            _ => throw Unsupported(call, "a path takes one filter. Filter the inner set in a sub-select: p.Friends.Select(f => f.Friends.Where(…))."),
        };
    }

    private const string NoExtremeOfContext =
        "of a context, a query reads values and sizes. Read the set in a query of its own: Person.Select(p => p.BirthDate).For(QueryContext.Get(\"user\")).";

    private static CallTerm Size(Term receiver, Expression expression) => receiver switch
    {
        ContextPathTerm { Property.List: true } => throw ListIsWhole(receiver, expression),
        ContextPathTerm counted => new CallTerm("count", counted), // Not a size of the node, so it stands in a row as a computed value does.
        PathTerm { Last.List: true } => throw ListIsWhole(receiver, expression),
        PathTerm { SharedAs: not null } => throw Unsupported(expression, "the end of a path that is counted has no name. Select the set itself."),
        PathTerm { Segments.Length: > 0 } path => new CallTerm("count", path) { IsSize = true },
        _ => throw Unsupported(expression, "count a set of the node itself, before sorting, paging or selecting from it."),
    };

    private static SubSelectTerm Relation(Term receiver, Expression call) => receiver switch
    {
        SubSelectTerm relation => relation,
        PathTerm { Shape: { } shape, Segments.Length: > 0 } path => new SubSelectTerm(path, shape, null, [], null, null),
        PathTerm { Last.List: true } => throw ListIsWhole(receiver, call),
        _ => throw Unsupported(call, "it needs a relation: a property that holds nodes."),
    };

    private SubSelectTerm SubSelect(Term receiver, Expression call, LambdaExpression lambda)
    {
        var scope = new Scope();
        return SubSelect(receiver, call, relation => AtMember(lambda, relation.Shape, scope).ReadFields(lambda.Body)) with { Scopes = [scope] };
    }

    private static SubSelectTerm SubSelect(Term receiver, Expression call, Func<SubSelectTerm, Selection> select)
    {
        var relation = Relation(receiver, call);
        if (relation.Fields is not null)
        {
            throw Unsupported(call, "select once, with all fields in it.");
        }

        var selection = select(relation);
        return relation with { Fields = selection.Fields, Plan = selection.Plan };
    }

    private SubSelectTerm Sort(Term receiver, LambdaExpression lambda, MethodCallExpression call)
    {
        var relation = Relation(receiver, call);
        if (relation.Fields is not null || relation.Limit is not null || relation.Offset is not null)
        {
            throw Unsupported(call, "sort before selecting and paging.");
        }

        RejectEnums(lambda.Body, call);
        var members = new Scope();
        var key = AtMember(lambda, relation.Shape, members).Translate(lambda.Body);
        if (key is not PathTerm { Segments.Length: 1, Filter: null, Last.List: false } path || path.Scope != members)
        {
            // The wire keeps only the last label of a nested sort key (SPEC section 8), so a longer path would sort by
            // something else than what is written here.
            throw Unsupported(call, "a sub-select sorts by a property of its own members, not by a longer path or a computed value.");
        }

        var sort = new SortKey(key, call.Method.Name.EndsWith("Descending", StringComparison.Ordinal));
        return relation with { Sort = call.Method.Name.StartsWith("Order", StringComparison.Ordinal) ? [sort] : relation.Sort.Add(sort) };
    }

    private static SubSelectTerm Page(Term receiver, MethodCallExpression call, Func<int?, int?, int, (int? Offset, int? Limit)> change)
    {
        var relation = Relation(receiver, call);
        var number = (int)Local.Evaluate(call.Arguments[1])!;
        var (offset, limit) = change(relation.Offset, relation.Limit, Paging.Check(number));
        return relation with { Offset = offset, Limit = limit };
    }

    private Term OnGroup(Term receiver, MethodCallExpression call)
    {
        var lambda = call.Arguments.Count > 1 ? Lambda(call.Arguments[1]) : null;
        if (call.Method.Name is nameof(Enumerable.Min) or nameof(Enumerable.Max))
        {
            RejectEnums(lambda?.Body, call);
        }

        switch (receiver, call.Method.Name)
        {
            case (GroupTerm, nameof(Enumerable.Count) or nameof(Enumerable.LongCount)) when lambda is null:
                return new CallTerm("count", new PathTerm(Shapes.Root) { Scope = _here });
            case (GroupTerm group, nameof(Enumerable.Min) or nameof(Enumerable.Max)) when lambda is not null:
                return Extreme(Inner(lambda, new PathTerm(group.Shape)).Translate(lambda.Body));
            case (GroupTerm group, nameof(Enumerable.Select)) when lambda is { Parameters.Count: 1 }:
                return new GroupValuesTerm(Inner(lambda, new PathTerm(group.Shape)).Translate(lambda.Body), IsDistinct: false);
            case (GroupTerm group, nameof(Enumerable.SelectMany)) when lambda is { Parameters.Count: 1 } && call.Arguments.Count == 2:
                return Inner(lambda, new PathTerm(group.Shape)).Translate(lambda.Body);
            case (GroupValuesTerm values, nameof(Enumerable.Distinct)) when lambda is null:
                return values with { IsDistinct = true };
            case (GroupValuesTerm { IsDistinct: true } values, nameof(Enumerable.Count) or nameof(Enumerable.LongCount)) when lambda is null:
                RejectLists(call, values.Value);
                return new CallTerm("count", values.Value);
            case (GroupValuesTerm values, nameof(Enumerable.Min) or nameof(Enumerable.Max)) when lambda is null:
                return Extreme(values.Value);
            default:
                throw Unsupported(call, "a group has Key, Count(), Min(p => …), Max(p => …), Select(p => …).Distinct().Count() and " +
                    "SelectMany(p => p.Friends).Count().");
        }

        CallTerm Extreme(Term value) => value is PathTerm { IsNode: false, Last.List: false } or CallTerm
            ? new CallTerm(call.Method.Name == nameof(Enumerable.Min) ? "min" : "max", value)
            : throw Unsupported(call, "it needs a literal, such as p.Age.");
    }

    private Term OnString(MethodCallExpression call)
    {
        var name = call.Method.Name;
        if (call.Object is null)
        {
            return name switch
            {
                nameof(string.Concat) => CallTerm.Of("CONCAT",
                    [.. (call.Arguments is [NewArrayExpression parts] ? parts.Expressions : call.Arguments).Select(TextOf)]),
                nameof(string.Format) => Format(call),
                nameof(string.IsNullOrEmpty) or nameof(string.IsNullOrWhiteSpace) =>
                    throw Unsupported(call, "say which you mean: p.Name == null, a node without the property, or p.Name == \"\"."),
                nameof(string.Compare) when call.Arguments.Count > 2 => throw Unsupported(call, "a query compares text exactly. To ignore case, compare ToLower() of both."),
                nameof(string.Compare) or nameof(string.CompareOrdinal) => throw Unsupported(call, ComparedWithZero),
                _ => throw Unsupported(call, "it has no counterpart in a query."),
            };
        }

        var text = Text(Translate(call.Object));
        switch (name)
        {
            case nameof(string.ToUpper) or nameof(string.ToUpperInvariant) when call.Arguments.Count == 0:
                return new CallTerm("UCASE", text);
            case nameof(string.ToLower) or nameof(string.ToLowerInvariant) when call.Arguments.Count == 0:
                return new CallTerm("LCASE", text);
            case nameof(string.Contains) or nameof(string.StartsWith) or nameof(string.EndsWith):
                CheckComparison(call);
                return new CallTerm(
                    name == nameof(string.Contains) ? "CONTAINS" : name == nameof(string.StartsWith) ? "STRSTARTS" : "STRENDS",
                    text,
                    Searched(call.Arguments[0]));
            case nameof(string.Substring):
                // C# counts from 0, SPARQL from 1.
                var start = Whole(call.Arguments[0]) + 1;
                return call.Arguments.Count == 1
                    ? new CallTerm("SUBSTR", text, new LiteralTerm(start))
                    : new CallTerm("SUBSTR", text, new LiteralTerm(start), new LiteralTerm(Whole(call.Arguments[1])));
            case nameof(string.Replace):
                CheckComparison(call);
                // The wire replaces a regular expression, so the plain text is written as one; `$` and `\` are special in the replacement.
                return new CallTerm("REPLACE", text,
                    new LiteralTerm(EscapePattern(LocalText(call.Arguments[0]))),
                    new LiteralTerm(LocalText(call.Arguments[1]).Replace("\\", "\\\\", StringComparison.Ordinal).Replace("$", "\\$", StringComparison.Ordinal)));
            case nameof(string.CompareTo):
                throw Unsupported(call, ComparedWithZero);
            default:
                throw Unsupported(call, "of a string, a query has Length, ToUpper, ToLower, Contains, StartsWith, EndsWith, Substring, Replace and Regex.");
        }

        // Every text holds the empty one, so a null taken for that would match every node.
        Term Searched(Expression part) => Local.IsLocal(part, _scope) && Local.Evaluate(part) is null
            ? throw Unsupported(call, $"{Local.Show(part)} is null. Leave the condition out when there is nothing to search for.")
            : TextOf(part);

        double Whole(Expression argument) => Local.IsLocal(argument, _scope)
            ? (int)Local.Evaluate(argument)! is >= 0 and var number ? number : throw Unsupported(call, "a position cannot be negative.")
            : throw Unsupported(call, "the wire takes only plain numbers as positions, not computed ones.");
    }

    /// <summary>An interpolated string the compiler turned into string.Format.</summary>
    private CallTerm Format(MethodCallExpression call)
    {
        if (call.Arguments[0].Type != typeof(string))
        {
            throw Unsupported(call, "a query cannot format with a culture.");
        }

        var format = LocalText(call.Arguments[0]);
        IReadOnlyList<Expression> arguments = call.Arguments is [_, NewArrayExpression array] ? array.Expressions : call.Arguments.Skip(1).ToArray();
        var parts = new List<Term>();
        var position = 0;
        foreach (Match hole in Holes().Matches(format))
        {
            AddText(format[position..hole.Index]);
            position = hole.Index + hole.Length;
            if (hole.Value is "{{" or "}}")
            {
                AddText(hole.Value[..1]);
            }
            else if (hole.Groups[2].Length > 0)
            {
                throw Unsupported(call, $"a query cannot format as {hole.Value}.");
            }
            else
            {
                parts.Add(TextOf(arguments[int.Parse(hole.Groups[1].Value, CultureInfo.InvariantCulture)]));
            }
        }

        AddText(format[position..]);
        return CallTerm.Of("CONCAT", [.. parts]);

        void AddText(string text)
        {
            if (text.Length == 0)
            {
                return;
            }

            if (parts.Count > 0 && parts[^1] is LiteralTerm { Value: string before })
            {
                parts[^1] = new LiteralTerm(before + text);
            }
            else
            {
                parts.Add(new LiteralTerm(text));
            }
        }
    }

    private Term OnRegex(MethodCallExpression call)
    {
        var name = call.Method.Name;
        var isMatch = name == nameof(Regex.IsMatch);
        var fixedCount = isMatch ? 2 : 3;
        if (call.Object is not null || name is not (nameof(Regex.IsMatch) or nameof(Regex.Replace))
            || call.Arguments.Count > fixedCount + 1 || call.Arguments.Skip(1).Any(a => a.Type != typeof(string) && a.Type != typeof(RegexOptions)))
        {
            throw Unsupported(call, "a query has Regex.IsMatch(text, pattern) and Regex.Replace(text, pattern, replacement), both with RegexOptions.");
        }

        var arguments = new List<Term> { Text(Translate(call.Arguments[0])), new LiteralTerm(LocalText(call.Arguments[1])) };
        if (!isMatch)
        {
            arguments.Add(new LiteralTerm(LocalText(call.Arguments[2])));
        }

        if (call.Arguments.Count > fixedCount)
        {
            var options = (RegexOptions)Local.Evaluate(call.Arguments[fixedCount])!;
            const RegexOptions known = RegexOptions.IgnoreCase | RegexOptions.Multiline | RegexOptions.Singleline;
            const RegexOptions noEffect = RegexOptions.CultureInvariant | RegexOptions.Compiled;
            if ((options & ~known & ~noEffect) != 0)
            {
                throw Unsupported(call, "the options a query knows are IgnoreCase, Multiline and Singleline.");
            }

            var flags = (options.HasFlag(RegexOptions.IgnoreCase) ? "i" : "")
                + (options.HasFlag(RegexOptions.Multiline) ? "m" : "")
                + (options.HasFlag(RegexOptions.Singleline) ? "s" : "");
            if (flags.Length > 0)
            {
                arguments.Add(new LiteralTerm(flags));
            }
        }

        return CallTerm.Of(isMatch ? "REGEX" : "REPLACE", [.. arguments]);
    }

    private static void RejectEnums(Expression? key, MethodCallExpression call)
    {
        if (IsEnum(key is null ? call : StripConversions(key)))
        {
            throw Unsupported(call, EnumHasNoOrder);
        }
    }

    private Term OnNumber(MethodCallExpression call)
    {
        if (IsEnum(StripConversions(call.Arguments[0])))
        {
            throw Unsupported(call, "an enum is stored as its text, not as a number.");
        }

        var term = Translate(call.Arguments[0]);
        switch (call.Method.Name)
        {
            case nameof(Math.Abs) when call.Arguments.Count == 1:
                return new CallTerm("ABS", term);
            case nameof(Math.Round) when call.Arguments.Count == 1:
                return new CallTerm("ROUND", term);
            case nameof(Math.Ceiling):
                return new CallTerm("CEIL", term);
            case nameof(Math.Floor):
                return new CallTerm("FLOOR", term);
            case nameof(Math.Pow):
                var power = Local.IsLocal(call.Arguments[1], _scope) ? Local.Evaluate(call.Arguments[1]) : null;
                if (power is not double exponent || exponent is < 1 or > 20 || exponent % 1 != 0)
                {
                    throw Unsupported(call, "the exponent must be a whole number from 1 to 20.");
                }

                // The wire has no power: x to the third is (x * x) * x.
                return exponent is 1 && term is PathTerm path ? new ComputedPathTerm(path)
                    : Enumerable.Repeat(term, (int)exponent - 1).Aggregate(term, (product, x) => new CallTerm("*", product, x));
            default:
                throw Unsupported(call, "of Math, a query has Abs, Round, Ceiling, Floor and Pow.");
        }
    }

    private static void CheckComparison(MethodCallExpression call)
    {
        foreach (var argument in call.Arguments.Where(a => a.Type == typeof(StringComparison) || a.Type == typeof(bool)))
        {
            if (Local.Evaluate(argument) is not (StringComparison.Ordinal or false))
            {
                throw Unsupported(call, "a query compares text exactly. To ignore case, compare ToLower() of both.");
            }
        }
    }

    private string LocalText(Expression argument) =>
        Local.IsLocal(argument, _scope) && Local.Evaluate(argument) is { } value
            ? value.ToString()!
            : throw Unsupported(argument, "the wire takes only a plain text here: no null, and no value of the node.");

    private static string EscapePattern(string text) => Special().Replace(text, @"\$0");

    private static LambdaExpression Lambda(Expression expression) => expression switch
    {
        LambdaExpression lambda => lambda,
        UnaryExpression { NodeType: ExpressionType.Quote, Operand: LambdaExpression quoted } => quoted,
        _ => throw Unsupported(expression, "write the lambda in place."),
    };

    [GeneratedRegex(@"\{\{|\}\}|\{(\d+)([^}]*)\}")]
    private static partial Regex Holes();

    [GeneratedRegex(@"[\\^$.|?*+()\[\]{}\-]")]
    private static partial Regex Special();
}

using System.Collections.Immutable;
using System.Text;
using Linked.Ontologies;

namespace Linked;

/// <summary>Where a path is written: the shape and the scope of the node it is about, and what lies around it.</summary>
internal sealed record Frame(ShapeMetadata Shape, ImmutableArray<Scope?> Scopes, Frame? Outer)
{
    /// <summary>The node of the query itself.</summary>
    public Frame(ShapeMetadata shape)
        : this(shape, [null], null)
    {
    }

    public Frame Enter(ShapeMetadata shape, params ImmutableArray<Scope?> scopes) => new(shape, scopes, this);
}

/// <summary>Writes terms: paths, values and conditions (SPEC sections 3 to 6).</summary>
internal static class TermEncoder
{
    /// <summary>
    /// The labels of a path. <c>as(Shape)</c> marks where it takes a property that the shape it has reached does not have.
    /// </summary>
    public static string Path(IReadOnlyList<PropertyMetadata> segments, ShapeMetadata start)
    {
        var text = new StringBuilder();
        var current = start;
        foreach (var segment in segments)
        {
            if (text.Length > 0)
            {
                text.Append('.');
            }

            if (!segment.IsMatch && current.Find(segment.Label)?.Id != segment.Id)
            {
                var declaring = segment.DeclaringShape;
                text.Append("as(").Append(declaring, declaring.LastIndexOf('/') + 1, declaring.Length - declaring.LastIndexOf('/') - 1).Append(").");
                current = Shapes.Registered(declaring);
            }

            text.Append(segment.Label);
            current = segment.ValueShapeMetadata ?? current;
        }

        return text.ToString();
    }

    /// <summary>A path as it is written in a frame: with one <c>^</c> for each scope between it and the one it starts in (SPEC section 3).</summary>
    public static string Path(PathTerm path, Frame frame)
    {
        var up = new StringBuilder();
        for (var around = frame; around is not null; around = around.Outer)
        {
            if (around.Scopes.Contains(path.Scope))
            {
                var labels = Path(path.Segments, around.Shape);
                return labels.Length == 0 && up.Length > 0 ? up.ToString(0, up.Length - 1) : up + labels;
            }

            up.Append("^.");
        }

        throw new QueryException($"'{path.Labels}' is a path of another query, or of a lambda that is not around this one.");
    }

    /// <summary>Writes a value. Its paths start at <paramref name="start"/>, and so does a property of a context (SPEC section 15).</summary>
    public static void Value(JsonWriter json, Term term, Frame start)
    {
        Depth.Check();
        switch (term)
        {
            case LiteralTerm { Value: string text }:
                json.String(text);
                break;
            case LiteralTerm { Value: bool flag }:
                json.Boolean(flag);
                break;
            case LiteralTerm { Value: double number }:
                json.Number(number);
                break;
            case TypedTerm typed:
                json.Object(w => w.Key("@value").String(typed.Text).Key("@type").String(typed.Datatype));
                break;
            case DateTerm date:
                json.Object(w => w.Key("@date").Date(date.Utc));
                break;
            case ReferenceTerm node:
                json.Object(w => w.Key("@id").String(node.Id));
                break;
            case ContextTerm context:
                json.Object(w => w.Key("@ctx").String(context.Name));
                break;
            case ContextPathTerm path:
                json.Object(w => w.Key("@ctx").String(path.Name).Key("@path").String(Path([path.Property], start.Shape)));
                break;
            case PathTerm path:
                json.Object(w => w.Key("@path").String(Path(path, start)));
                break;
            case ComputedPathTerm computed:
                Value(json, computed.Path, start);
                break;
            case CallTerm call:
                CheckOperands(call);
                call = Days(call);
                json.Array(w =>
                {
                    w.String(call.Name);
                    foreach (var argument in call.Arguments)
                    {
                        Value(w, argument, start);
                    }
                });
                break;
            case QuantifierTerm when Terms.AsValue(term) is CallTerm question:
                Value(json, question, start);
                break;
            case QuantifierTerm:
                throw new QueryException(
                    "A condition on the members of a relation (Any, All, Contains) can be combined with other conditions, but not be part of a computed value.");
            default:
                throw new QueryException("A nested selection or list cannot be part of a computed value.");
        }
    }

    /// <summary>Writes a condition: as an object where the wire has one for it, else as a value.</summary>
    public static void Condition(JsonWriter json, Term condition, Frame frame) =>
        Part(json, Terms.Alone(condition), frame);

    private static void Part(JsonWriter json, Term term, Frame frame)
    {
        Depth.Check();
        switch (term)
        {
            case QuantifierTerm quantifier:
                Quantifier(json, quantifier, frame);
                break;
            case CallTerm { Name: "and" or "or" or "not", Arguments: var parts } when parts.Any(p => p is PathTerm):
                // A boolean property has no object form, so what holds it takes the form of a value (SPEC section 6).
                Value(json, term, frame);
                break;
            case CallTerm { Name: "and" } and:
                And(json, and, frame);
                break;
            case CallTerm { Name: "or" } or:
                json.Object(w => w.Key("or").Array(or.Arguments, (x, part) => Part(x, part, frame)));
                break;
            case CallTerm { Name: "not" } not:
                json.Object(w =>
                {
                    w.Key("not");
                    Part(w, not.Arguments[0], frame);
                });
                break;
            case CallTerm { Arguments: [PathTerm path, ..] } comparison when IsComparison(comparison.Name):
                comparison = Days(comparison);
                json.Object(w =>
                {
                    w.Key(Path(path, frame));
                    Comparison(w, comparison, frame);
                });
                break;
            default:
                Value(json, term, frame);
                break;
        }
    }

    /// <summary>What is compared or calculated with a day is a day.</summary>
    private static CallTerm Days(CallTerm call) => call.Arguments.OfType<PathTerm>().FirstOrDefault(p => p.Last?.Datatype == Xsd.date) is { } day
        ? call with { Arguments = [.. call.Arguments.Select(a => DateTerm.Of(a, day.Last))] }
        : call;

    private static bool IsComparison(string name) => name is "=" or "!=" or ">" or ">=" or "<" or "<=" or "in" or "not-in";

    private static void Comparison(JsonWriter json, CallTerm comparison, Frame frame)
    {
        if (comparison.Name == "=")
        {
            Value(json, comparison.Arguments[1], frame);
            return;
        }

        json.Object(w =>
        {
            if (comparison.Name is "in" or "not-in")
            {
                w.Key(comparison.Name == "in" ? "oneOf" : "notOneOf")
                    .Array(comparison.Arguments.Skip(1), (x, member) => Value(x, member, frame));
            }
            else
            {
                w.Key(comparison.Name);
                Value(w, comparison.Arguments[1], frame);
            }
        });
    }

    /// <summary>Two conditions with one key each become one object; anything else is a list.</summary>
    private static void And(JsonWriter json, CallTerm and, Frame frame)
    {
        if (SingleKey(and.Arguments[0], frame) is { } left && SingleKey(and.Arguments[1], frame) is { } right && left != right)
        {
            json.Object(w =>
            {
                foreach (var part in JavaScriptKeys.InOrder(and.Arguments, part => SingleKey(part, frame)!))
                {
                    w.Key(SingleKey(part, frame)!);
                    Comparison(w, Days((CallTerm)part), frame);
                }
            });
            return;
        }

        json.Object(w => w.Key("and").Array(and.Arguments, (x, part) => Part(x, part, frame)));
    }

    private static string? SingleKey(Term condition, Frame frame) => condition switch
    {
        CallTerm { Arguments: [PathTerm path, ..] } comparison when IsComparison(comparison.Name) => Path(path, frame),
        _ => null,
    };

    private static void Quantifier(JsonWriter json, QuantifierTerm quantifier, Frame frame)
    {
        Depth.Check();
        if (!quantifier.Chain.IsEmpty)
        {
            var link = quantifier.Chain[^1];
            var before = quantifier with { Chain = quantifier.Chain.RemoveAt(quantifier.Chain.Length - 1) };
            json.Object(w => w.Key(link.IsAnd ? "and" : "or").Array(x =>
            {
                Quantifier(x, before, frame);
                Part(x, Terms.Alone(link.Condition), frame);
            }));
            return;
        }

        var members = quantifier.Path.Shape!;
        var key = Path(quantifier.Path, frame);
        if (members.Id != (quantifier.Path.Last is { } last ? Relations.ShapeOnTheWire(last) : frame.Shape)?.Id)
        {
            key += $".as({members.Name})";
        }

        // "none of them is not" is written "every one is", except around another quantifier.
        var every = quantifier.Negated && quantifier.Predicate is CallTerm { Name: "not" };
        var predicate = every ? ((CallTerm)quantifier.Predicate).Arguments[0] : quantifier.Predicate;
        json.Object(w =>
        {
            w.Key(key + (every ? ".every" : quantifier.Negated ? ".none" : ".some"));
            Part(w, Terms.Alone(predicate), frame.Enter(members, quantifier.Scope));
        });
    }

    private static void CheckOperands(CallTerm call)
    {
        foreach (var part in call.Name is "and" or "or" or "not" ? call.Arguments : call.Name == "IF" ? call.Arguments[..1] : [])
        {
            if (part is PathTerm path)
            {
                Terms.CheckFlag(path);
            }
        }
    }
}

using System.Collections.Immutable;
using System.Text;
using Linked.Ontologies;

namespace Linked;

/// <summary>Writes terms: paths, values and conditions (SPEC sections 3 to 6).</summary>
internal static class TermEncoder
{
    /// <summary>
    /// The labels of a path. With <paramref name="start"/>, <c>as(Shape)</c> marks where the path takes a property that the
    /// shape it has reached does not have; without, it is the labels alone.
    /// </summary>
    public static string Path(ImmutableArray<PropertyMetadata> segments, ShapeMetadata? start)
    {
        var text = new StringBuilder();
        var current = start;
        foreach (var segment in segments)
        {
            if (text.Length > 0)
            {
                text.Append('.');
            }

            if (current is not null && current.Find(segment.Label)?.Id != segment.Id)
            {
                var declaring = segment.DeclaringShape;
                text.Append("as(").Append(declaring, declaring.LastIndexOf('/') + 1, declaring.Length - declaring.LastIndexOf('/') - 1).Append(").");
                current = Shapes.Registered(declaring);
            }

            text.Append(segment.Label);
            if (current is not null && segment.ValueShapeMetadata is { } next)
            {
                current = next;
            }
        }

        return text.ToString();
    }

    /// <summary>Writes a value. Without <paramref name="start"/> its paths are written without casts.</summary>
    public static void Value(JsonWriter json, Term term, ShapeMetadata? start)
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
                json.Object(w => w.Key("@ctx").String(path.Name).Key("@path").String(path.Property.Label));
                break;
            case PathTerm path:
                json.Object(w => w.Key("@path").String(Path(path.Segments, start)));
                break;
            case ComputedPathTerm computed:
                Value(json, computed.Path, start);
                break;
            case CallTerm call:
                CheckOperands(call, start);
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
            case QuantifierTerm:
                throw new QueryException(
                    "A condition on the members of a relation (Any, All, Contains) can be combined with other conditions, but not be part of a computed value.");
            default:
                throw new QueryException("A nested selection or list cannot be part of a computed value.");
        }
    }

    /// <summary>Writes a condition: as an object where the wire has one for it, else as a value.</summary>
    public static void Condition(JsonWriter json, Term condition, ShapeMetadata shape) =>
        Part(json, Terms.NoFlag(condition), shape);

    private static void Part(JsonWriter json, Term term, ShapeMetadata shape)
    {
        Depth.Check();
        switch (term)
        {
            case QuantifierTerm quantifier:
                Quantifier(json, quantifier, shape);
                break;
            case CallTerm { Name: "and" } and:
                CheckOperands(and, shape);
                And(json, and, shape);
                break;
            case CallTerm { Name: "or" } or:
                CheckOperands(or, shape);
                json.Object(w => w.Key("or").Array(or.Arguments, (x, part) => Part(x, part, shape)));
                break;
            case CallTerm { Name: "not" } not:
                json.Object(w =>
                {
                    w.Key("not");
                    Part(w, not.Arguments[0], shape);
                });
                break;
            case CallTerm { Arguments: [PathTerm path, ..] } comparison when IsComparison(comparison.Name):
                comparison = Days(comparison);
                json.Object(w =>
                {
                    w.Key(Path(path.Segments, shape));
                    Comparison(w, comparison, shape);
                });
                break;
            default:
                Value(json, term, shape);
                break;
        }
    }

    /// <summary>What is compared or calculated with a day is a day.</summary>
    private static CallTerm Days(CallTerm call) => call.Arguments.OfType<PathTerm>().FirstOrDefault(p => p.Last?.Datatype == Xsd.date) is { } day
        ? call with { Arguments = [.. call.Arguments.Select(a => DateTerm.Of(a, day.Last))] }
        : call;

    private static bool IsComparison(string name) => name is "=" or "!=" or ">" or ">=" or "<" or "<=" or "in" or "not-in";

    private static void Comparison(JsonWriter json, CallTerm comparison, ShapeMetadata shape)
    {
        if (comparison.Name == "=")
        {
            Value(json, comparison.Arguments[1], shape);
            return;
        }

        json.Object(w =>
        {
            if (comparison.Name is "in" or "not-in")
            {
                w.Key(comparison.Name == "in" ? "oneOf" : "notOneOf")
                    .Array(comparison.Arguments.Skip(1), (x, member) => Value(x, member, shape));
            }
            else
            {
                w.Key(comparison.Name);
                Value(w, comparison.Arguments[1], shape);
            }
        });
    }

    /// <summary>Two conditions with one key each become one object; anything else is a list.</summary>
    private static void And(JsonWriter json, CallTerm and, ShapeMetadata shape)
    {
        if (SingleKey(and.Arguments[0], shape) is { } left && SingleKey(and.Arguments[1], shape) is { } right && left != right)
        {
            json.Object(w =>
            {
                foreach (var part in JavaScriptKeys.InOrder(and.Arguments, part => SingleKey(part, shape)!))
                {
                    w.Key(SingleKey(part, shape)!);
                    if (part is CallTerm comparison)
                    {
                        Comparison(w, Days(comparison), shape);
                    }
                    else
                    {
                        w.String(Path(((PathTerm)part).Segments, shape));
                    }
                }
            });
            return;
        }

        json.Object(w => w.Key("and").Array(and.Arguments, (x, part) => Part(x, part, shape)));
    }

    private static string? SingleKey(Term condition, ShapeMetadata shape) => condition switch
    {
        // A boolean property on its own is {"@path": …}, and merges under that key (SPEC section 19).
        PathTerm => "@path",
        CallTerm { Arguments: [PathTerm path, ..] } comparison when IsComparison(comparison.Name) => Path(path.Segments, shape),
        _ => null,
    };

    private static void Quantifier(JsonWriter json, QuantifierTerm quantifier, ShapeMetadata shape)
    {
        Depth.Check();
        if (!quantifier.Chain.IsEmpty)
        {
            var link = quantifier.Chain[^1];
            var before = quantifier with { Chain = quantifier.Chain.RemoveAt(quantifier.Chain.Length - 1) };
            json.Object(w => w.Key(link.IsAnd ? "and" : "or").Array(x =>
            {
                Quantifier(x, before, shape);
                Part(x, Terms.NoFlag(link.Condition), shape);
            }));
            return;
        }

        var members = quantifier.Path.Shape!;
        var key = Path(quantifier.Path.Segments, shape);
        if (members.Id != (quantifier.Path.Last is { } last ? Relations.ShapeOnTheWire(last) : shape)?.Id)
        {
            key += $".as({members.Name})";
        }

        // "none of them is not" is written "every one is", except around another quantifier.
        var every = quantifier.Negated && quantifier.Predicate is CallTerm { Name: "not" };
        var predicate = every ? ((CallTerm)quantifier.Predicate).Arguments[0] : quantifier.Predicate;
        json.Object(w =>
        {
            w.Key(key + (every ? ".every" : quantifier.Negated ? ".none" : ".some"));
            Part(w, Terms.NoFlag(predicate), members);
        });
    }

    private static void CheckOperands(CallTerm call, ShapeMetadata? start)
    {
        if (call.Name is "and" or "or")
        {
            Terms.NoFlag(call.Arguments[1]);
        }
        else if (call.Name == "IF")
        {
            Terms.NoFlag(call.Arguments[0]);
        }

        // Outside a condition a path is written without its casts. Of sets, core does that for these calls only.
        if (start is null && call.Arguments.Any(a => a switch
        {
            PathTerm path => IsCastSet(path) && call.Name is not ("=" or "!=" or "count" or "min" or "max"),
            CallTerm { IsSize: true, Arguments: [PathTerm path] } => IsCastSet(path) && !IsComparison(call.Name),
            _ => false,
        }))
        {
            throw new QueryException("A set read as another shape cannot be part of a computed value. Compute it in a sub-select: p.Pets.OfType<Dog>().Select(d => …).");
        }
    }

    private static bool IsCastSet(PathTerm path) => path.IsMany && Path(path.Segments, Shapes.Get(path.Segments[0].DeclaringShape)).Contains("as(", StringComparison.Ordinal);
}

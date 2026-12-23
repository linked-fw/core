using System.Collections.Immutable;
using System.Text;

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
                current = Shapes.Get(declaring);
            }

            text.Append(segment.Label);
            if (current is not null && segment.ValueShapeType is { } next)
            {
                current = Shapes.Get(next);
            }
        }

        return text.ToString();
    }

    /// <summary>Writes a value. Without <paramref name="start"/> its paths are written without casts.</summary>
    public static void Value(JsonWriter json, Term term, ShapeMetadata? start)
    {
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
        Part(json, HasBareFlag(condition) ? WithComparedFlags(condition) : condition, shape);

    private static void Part(JsonWriter json, Term term, ShapeMetadata shape)
    {
        switch (term)
        {
            case QuantifierTerm quantifier:
                Quantifier(json, quantifier, shape);
                break;
            case CallTerm { Name: "and" } and:
                And(json, and, shape);
                break;
            case CallTerm { Name: "or" } or:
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
                        Comparison(w, comparison, shape);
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
        if (!quantifier.Chain.IsEmpty)
        {
            var link = quantifier.Chain[^1];
            var before = quantifier with { Chain = quantifier.Chain.RemoveAt(quantifier.Chain.Length - 1) };
            json.Object(w => w.Key(link.IsAnd ? "and" : "or").Array(x =>
            {
                Quantifier(x, before, shape);
                Part(x, link.Condition, shape);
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
            Part(w, predicate, members);
        });
    }

    /// <summary>
    /// Whether a boolean property stands on its own where core takes only a comparison. Under <c>not</c>, and as the first
    /// part of an <c>and</c> or <c>or</c>, core writes it as <c>{"@path": …}</c>, which its own reader cannot read back
    /// (SPEC section 19); elsewhere it refuses.
    /// </summary>
    private static bool HasBareFlag(Term condition) => condition switch
    {
        PathTerm => true,
        CallTerm { Name: "and" or "or" or "not" } logic =>
            (logic.Arguments[0] is not PathTerm && HasBareFlag(logic.Arguments[0])) || logic.Arguments.Skip(1).Any(HasBareFlag),
        QuantifierTerm quantifier => HasBareFlag(quantifier.Predicate) || quantifier.Chain.Any(link => HasBareFlag(link.Condition)),
        _ => false,
    };

    /// <summary>The same condition with <c>p.IsActive</c> written as <c>p.IsActive == true</c>.</summary>
    private static Term WithComparedFlags(Term condition) => condition switch
    {
        PathTerm flag => new CallTerm("=", flag, Terms.True),
        CallTerm { Name: "and" or "or" or "not" } logic => CallTerm.Of(logic.Name, [.. logic.Arguments.Select(WithComparedFlags)]),
        QuantifierTerm quantifier => quantifier with
        {
            Predicate = WithComparedFlags(quantifier.Predicate),
            Chain = [.. quantifier.Chain.Select(link => link with { Condition = WithComparedFlags(link.Condition) })],
        },
        _ => condition,
    };
}

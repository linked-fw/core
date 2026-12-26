using System.Collections.Immutable;
using System.Text.RegularExpressions;
using Linked.Ontologies;

namespace Linked;

/// <summary>Checks data against its shape, before it is written (SPEC section 14).</summary>
internal sealed partial class Validation
{
    private readonly List<string> _errors = [];
    private readonly bool _isComplete;

    private Validation(bool isComplete) => _isComplete = isComplete;

    /// <param name="data">The data.</param>
    /// <param name="shape">Its shape.</param>
    /// <param name="isComplete">Whether a required property that is absent is a mistake: so for a create.</param>
    public static void Check(DescriptionTerm data, ShapeMetadata shape, bool isComplete)
    {
        var validation = new Validation(isComplete);
        validation.CheckNode(data, shape);
        if (validation._errors.Count > 0)
        {
            throw new ShapeValidationException(validation._errors);
        }
    }

    private void CheckNode(DescriptionTerm node, ShapeMetadata shape)
    {
        Depth.Check();
        if (_isComplete)
        {
            foreach (var property in shape.AllProperties.Where(p => p.MinCount > 0 && p.Deactivated != true && node.Properties.All(given => given.Key != p.Label)))
            {
                _errors.Add($"Property '{property.Label}' requires at least {property.MinCount} value(s), but none were provided.");
            }
        }

        foreach (var (label, value) in node.Properties)
        {
            if (label == PropertyMetadata.TypesLabel || shape.Find(label) is not { } property)
            {
                _errors.Add($"The shape {shape.Name} has no property '{label}'.");
                continue;
            }

            CheckProperty(property, value);
        }
    }

    private void CheckProperty(PropertyMetadata property, Term value)
    {
        if (property.List)
        {
            CheckList(property, value);
            return;
        }

        ImmutableArray<Term> values;
        switch (value)
        {
            case NothingTerm nothing:
                if (!nothing.IsExplicit && property.Deactivated != true && property.MinCount > 0)
                {
                    _errors.Add($"Property '{property.Label}' requires at least {property.MinCount} value(s) and cannot be cleared.");
                }

                return;
            case SetChangeTerm change:
                if (property.ValueShape is null)
                {
                    _errors.Add($"Property '{property.Label}' cannot be added to or removed from: it declares no shape for its values. Give it all its values.");
                    return;
                }

                values = change.Added ?? [];
                break;
            case ListTerm list:
                values = list.Items;
                break;
            default:
                values = [value];
                break;
        }

        if (property.Deactivated != true)
        {
            // A property that takes no value takes none from a context or a computation either.
            if ((value is not SetChangeTerm && IsData(value)) || (property.MaxCount == 0 && values.Length > 0))
            {
                CheckCount(property, values.Length);
            }

            foreach (var item in values.Where(IsData))
            {
                CheckKind(property, item);
                CheckClass(property, item);
                CheckDatatype(property, item);
                CheckRange(property, item);
                CheckText(property, item);
                CheckChoice(property, item);
            }
        }

        foreach (var node in values.OfType<DescriptionTerm>())
        {
            CheckNested(property, node);
        }
    }

    private void CheckNested(PropertyMetadata property, DescriptionTerm node)
    {
        if (property.ValueShapeMetadata is { } expected && node.Shape is { } given && !given.IsOrExtends(expected))
        {
            _errors.Add($"A value of '{property.Label}' must be a {Named(expected, given)}, not a {given.Name}.");
            return;
        }

        var shape = node.Shape ?? property.ValueShapeMetadata;
        if (shape is null)
        {
            _errors.Add(property.ValueShape is { } missing
                ? $"The value of '{property.Label}' has the shape <{missing}>, which {property.Catalog} does not hold."
                : $"The value of '{property.Label}' needs a shape, because the property declares none: new NodeData(typeof(…)) {{ … }}.");
        }
        else
        {
            CheckNode(node, shape);
        }
    }

    // A class and a shape of a catalog can have one name.
    private static string Named(ShapeMetadata expected, ShapeMetadata given) =>
        expected.Name == given.Name && expected.Catalog is { } catalog ? $"{expected.Name} of {catalog}" : expected.Name;

    private void CheckList(PropertyMetadata property, Term value)
    {
        if (value is NothingTerm nothing)
        {
            if (!nothing.IsExplicit && property.Deactivated != true && property.MinCount > 0)
            {
                _errors.Add($"Property '{property.Label}' requires at least {property.MinCount} value(s) and cannot be cleared.");
            }

            return;
        }

        if (property.MaxCount == 0)
        {
            CheckCount(property, 1);
            return;
        }

        if (value is not ListTerm list)
        {
            _errors.Add($"The list property '{property.Label}' takes the list of its members, in order: it is replaced as a whole.");
            return;
        }

        foreach (var member in list.Items)
        {
            var isLiteral = IsLiteral(member);
            var isNode = member is ReferenceTerm or ContextTerm;
            var fits = property.ListMemberKind switch
            {
                NodeKind.Literal => isLiteral,
                NodeKind.Iri => isNode,
                _ => isLiteral || isNode,
            };
            if (!fits)
            {
                _errors.Add($"A member of the list property '{property.Label}' must be " + property.ListMemberKind switch
                {
                    NodeKind.Literal => "a literal.",
                    NodeKind.Iri => "a reference to a node.",
                    _ => "a literal or a reference to a node.",
                });
            }
            else
            {
                CheckIsText(property, member);
            }
        }
    }

    private void CheckCount(PropertyMetadata property, int count)
    {
        if (count > property.MaxCount)
        {
            _errors.Add($"Property '{property.Label}' allows at most {property.MaxCount} value(s), but {count} were provided.");
        }

        if (count < property.MinCount)
        {
            _errors.Add($"Property '{property.Label}' requires at least {property.MinCount} value(s), but {count} were provided.");
        }
    }

    private void CheckKind(PropertyMetadata property, Term value)
    {
        var isNode = !IsLiteral(value);
        var pointsAtNodes = property.ValueShape is not null || property.Class is not null;
        if (isNode && (property.NodeKind == NodeKind.Literal || (property.NodeKind == NodeKind.Any && property.Datatype is not null && !pointsAtNodes)))
        {
            _errors.Add($"Property '{property.Label}' is a literal property but was given a node.");
        }
        else if (!isNode && (property.NodeKind is NodeKind.Iri or NodeKind.BlankNode or NodeKind.BlankNodeOrIri
            || (property.NodeKind == NodeKind.Any && pointsAtNodes)))
        {
            _errors.Add($"Property '{property.Label}' is a relation but was given {Describe(value)}. Use Node.Ref for a node that exists, or describe a new one.");
        }
    }

    /// <summary>
    /// Refuses a reference of a shape that has nothing to do with that of the property. A node can still be both, and an IRI alone
    /// says nothing.
    /// </summary>
    private void CheckClass(PropertyMetadata property, Term value)
    {
        if (value is ReferenceTerm { Class: { } type, Id: var id } && property is { Catalog: null, ValueShapeMetadata: { } expected }
            && Shapes.Get(type) is var given && !given.IsOrExtends(expected) && !expected.IsOrExtends(given))
        {
            _errors.Add($"A value of '{property.Label}' must be a {expected.Name}, not a {given.Name}. If <{id}> is both, write Node.Ref<{expected.Name}>(id).");
        }
    }

    private void CheckDatatype(PropertyMetadata property, Term value)
    {
        if (property.Datatype is null || value is ReferenceTerm)
        {
            CheckIsText(property, value);
            return;
        }

        if (value is TypedTerm typed && typed.Datatype == property.Datatype)
        {
            return;
        }

        var literal = (value as LiteralTerm)?.Value;
        var (fits, expected) = property.Datatype switch
        {
            Xsd.string_ => (literal is string, "a string"),
            Xsd.boolean => (literal is bool, "a boolean"),
            Xsd.integer or Xsd.long_ => (literal is double number && double.IsInteger(number), "a whole number"),
            Xsd.decimal_ or Xsd.float_ or Xsd.double_ => (literal is double number && double.IsFinite(number), "a number"),
            Xsd.date or Xsd.dateTime => (value is DateTerm, "a date"),
            Xsd.time => (literal is string text && Time().IsMatch(text), "a time such as 14:30:00, 14:30:00.250 or 14:30:00Z"),
            _ => (true, ""),
        };
        if (!fits)
        {
            var datatype = "xsd:" + property.Datatype[Xsd.Namespace.Length..];
            _errors.Add($"Property '{property.Label}' expects {datatype} ({expected}), but was given {Describe(value)}.");
        }
    }

    /// <summary>The shape states no datatype for a string, but the class does, and data without one can hold anything.</summary>
    private void CheckIsText(PropertyMetadata property, Term value)
    {
        if (property is { Datatype: null, Member: { } member } && (ValueType.SetElement(member.PropertyType) ?? member.PropertyType) == typeof(string)
            && value is DateTerm or LiteralTerm { Value: not string })
        {
            _errors.Add($"Property '{property.Label}' holds text, but was given {Describe(value)}.");
        }
    }

    private void CheckRange(PropertyMetadata property, Term value)
    {
        if (value is not LiteralTerm { Value: double number })
        {
            return;
        }

        Bound(property.MinInclusive, number >= property.MinInclusive, "at least");
        Bound(property.MaxInclusive, number <= property.MaxInclusive, "at most");
        Bound(property.MinExclusive, number > property.MinExclusive, "greater than");
        Bound(property.MaxExclusive, number < property.MaxExclusive, "less than");

        void Bound(double? limit, bool holds, string phrase)
        {
            if (limit is { } bound && !holds)
            {
                _errors.Add($"Property '{property.Label}' must be {phrase} {Text(bound)}, but was given {Text(number)}.");
            }
        }
    }

    private void CheckText(PropertyMetadata property, Term value)
    {
        if (value is not LiteralTerm { Value: string text })
        {
            return;
        }

        if (text.Length < property.MinLength)
        {
            _errors.Add($"Property '{property.Label}' must be at least {property.MinLength} character(s), but was given {text.Length}.");
        }

        if (text.Length > property.MaxLength)
        {
            _errors.Add($"Property '{property.Label}' must be at most {property.MaxLength} character(s), but was given {text.Length}.");
        }

        if (property.Pattern is { } pattern && !JavaScriptPattern.IsMatch(text, pattern, property.PatternFlags))
        {
            _errors.Add($"Property '{property.Label}' must match /{pattern}/{property.PatternFlags}, but was given \"{text}\".");
        }
    }

    private void CheckChoice(PropertyMetadata property, Term value)
    {
        if (property.In is not { Count: > 0 } allowed)
        {
            return;
        }

        var fits = allowed.Any(option => option is NodeId node
            ? value is ReferenceTerm given && given.Id == node.Value
            : value is LiteralTerm literal && literal.Value.Equals(option));
        if (!fits)
        {
            _errors.Add($"Property '{property.Label}' must be one of [{string.Join(", ", allowed.Select(o => o is string s ? $"\"{s}\"" : o))}].");
        }
    }

    /// <summary>Whether the value is there to check: not a computed one, a context or nothing.</summary>
    private static bool IsData(Term value) => value is LiteralTerm or TypedTerm or DateTerm or ReferenceTerm or DescriptionTerm or ListTerm;

    private static bool IsLiteral(Term value) => value is LiteralTerm or TypedTerm or DateTerm;

    private static string Text(double number) => double.IsFinite(number) ? new JsonWriter().Number(number).ToString() : number.ToString();

    private static string Describe(Term value) => value switch
    {
        TypedTerm typed => $"a <{typed.Datatype}> literal",
        DateTerm => "a date",
        LiteralTerm { Value: string } => "a string",
        LiteralTerm { Value: bool } => "a boolean",
        LiteralTerm { Value: double number } => double.IsInteger(number) ? "a whole number" : "a decimal number",
        ListTerm => "a list",
        _ => "a node",
    };

    [GeneratedRegex(@"\A([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])?\z", RegexOptions.CultureInvariant)]
    private static partial Regex Time();
}

using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Runtime.Serialization;
using System.Text.Json;
using Linked.Ontologies;

namespace Linked;

/// <summary>Reads the metadata of a shape from its class.</summary>
internal static class ShapeReader
{
    private const string RdfsLabel = Rdfs.label;

    public static ShapeMetadata Read(ShapeIdentity identity)
    {
        if (identity.Type == typeof(Shape))
        {
            return Root(identity);
        }

        const BindingFlags unread = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
        if (identity.Type.GetProperties(unread).FirstOrDefault(p => IsProperty(p) && p.GetMethod is not { IsPublic: true, IsStatic: false }) is { } hidden)
        {
            throw new ShapeException($"{identity.Type.Name}.{hidden.Name} has [Property], but is no public property of an object. Make it public, or take the attribute away.");
        }

        var parent = Shapes.Get(identity.Type.BaseType!);
        var properties = new List<PropertyMetadata>();

        // Declaration order is part of the contract (it is the order of SelectAll); the runtime returns members in
        // that order, and the token makes it independent of its cache.
        var members = identity.Type
            .GetProperties(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
            .OrderBy(p => p.MetadataToken);
        foreach (var member in members)
        {
            var disallowed = member.IsDefined(typeof(DisallowedAttribute));
            var option = member.GetCustomAttribute<PropertyAttribute>();
            if (option is null && !disallowed)
            {
                continue;
            }

            if (member.Name == nameof(Shape.Id))
            {
                // In a query, Id is the node itself.
                throw new ShapeException($"{identity.Type.Name}.Id hides the IRI of the node. Give the C# property another name; its Label can be \"id\".");
            }

            var label = LabelOf(member);
            CheckLabel(label);
            if (properties.Any(p => p.Label == label))
            {
                throw new ShapeException($"{identity.Type.Name} declares the label '{label}' twice.");
            }

            var inherited = parent.Find(label);
            properties.Add((disallowed
                ? Disallow(identity, parent, label, inherited)
                : new PropertyReader(identity, parent, member, option!, label, inherited).Read()) with
            {
                Id = $"{identity.Id}.{label}",
                Label = label,
                Member = member,
            });
        }

        return new ShapeMetadata(identity, parent, properties);
    }

    /// <summary>Whether a member of a shape class is a property of the shape, allowed or not.</summary>
    public static bool IsProperty(MemberInfo member) =>
        member.IsDefined(typeof(PropertyAttribute)) || member.IsDefined(typeof(DisallowedAttribute));

    /// <summary>The label a C# property has in queries.</summary>
    public static string LabelOf(MemberInfo member) =>
        member.GetCustomAttribute<PropertyAttribute>()?.Label ?? CamelCase(member.Name);

    public static string CamelCase(string name) => JsonNamingPolicy.CamelCase.ConvertName(name);

    /// <summary>The text of an enum member: its <see cref="EnumMemberAttribute"/>, else its name in camel case.</summary>
    public static string EnumText(Type type, string name) =>
        type.GetField(name)!.GetCustomAttribute<EnumMemberAttribute>()?.Value ?? CamelCase(name);

    // The root declares two properties every node has. They are no C# members, which leaves the names Label and Type
    // to the shapes: p.Get<string>("label"), p.Types().
    private static ShapeMetadata Root(ShapeIdentity identity) => new(identity, null,
    [
        new PropertyMetadata
        {
            Id = identity.Id + ".label", Label = "label", Path = PropertyPath.Parse(RdfsLabel), MaxCount = 1, NodeKind = NodeKind.Literal,
        },
        new PropertyMetadata
        {
            Id = identity.Id + ".type", Label = "type", Path = PropertyPath.Parse(Rdf.type), NodeKind = NodeKind.Iri, ValueShapeType = typeof(Shape),
        },
    ]);

    public static void CheckLabel(string label)
    {
        if (label.StartsWith('$') || label is "and" or "or" or "not")
        {
            throw new ShapeException(
                $"The label '{label}' is reserved: names with '$' are facts about a node, and 'and', 'or' and 'not' combine conditions in the JSON. " +
                "Give the property another Label; its path can stay.");
        }
    }

    /// <summary>An empty name, description or group is none. Only values can be empty (SPEC section 21).</summary>
    public static string? TextOrNull(string? text) => string.IsNullOrEmpty(text) ? null : text;

    /// <summary>
    /// Why no data could conform to these counts and to those of a shape above; null when some can. Every shape above is asked, and
    /// the furthest one that does not agree is named: those below it may only have inherited the count. What is not in use asks nothing.
    /// </summary>
    public static string? CountConflict(string label, int? min, int? max, ShapeMetadata parent)
    {
        string? conflict = null;
        foreach (var shape in parent.SuperShapes.Prepend(parent))
        {
            if (shape.Properties.FirstOrDefault(p => p.Label == label) is not { Deactivated: not true } above)
            {
                continue;
            }

            var name = shape.Name;
            conflict = above.MinCount > max
                ? $"MaxCount {max} is below the MinCount {above.MinCount} of {name}, which requires the property. " +
                    $"{(max == 0 ? "Make it optional" : "Lower its MinCount")} in {name}, or do not extend {name}."
                : above.MaxCount < min
                ? $"MinCount {min} is above the MaxCount {above.MaxCount} of {name}, which " +
                    $"{(above.MaxCount == 0 ? "disallows the property. Allow it" : "allows no more. Raise its MaxCount")} in {name}, or do not extend {name}."
                : conflict;
        }

        return conflict;
    }

    private static PropertyMetadata Disallow(ShapeIdentity identity, ShapeMetadata parent, string label, PropertyMetadata? inherited)
    {
        if (inherited is null)
        {
            throw new ShapeException($"{identity.Type.Name}.{label} is [Disallowed], but no base shape declares it.");
        }

        if (CountConflict(label, null, 0, parent) is { } conflict)
        {
            throw new ShapeException($"{identity.Type.Name}.{label} cannot override the inherited property: {conflict}");
        }

        // The prohibition is in use also when the property was not, and then nothing asks for a value.
        return inherited.Deactivated == true
            ? inherited with { MaxCount = 0, Deactivated = false, MinCount = null, HasValue = null, EqualTo = null }
            : inherited with { MaxCount = 0 };
    }
}

/// <summary>Reads one property: what its C# type says, what its attribute says, and what it inherits.</summary>
internal sealed class PropertyReader(
    ShapeIdentity shape, ShapeMetadata parent, PropertyInfo member, PropertyAttribute option, string label, PropertyMetadata? inherited)
{
    private string Name => $"{shape.Type.Name}.{label}";

    public PropertyMetadata Read()
    {
        var type = ValueType.Of(member);
        var path = PropertyPath.Parse(option.Path);
        var kind = option.NodeKind != NodeKind.Any ? option.NodeKind : type.Kind;
        var valueShape = option.ValueShape ?? type.ValueShape;
        if (valueShape is not null)
        {
            // Fails here, with the name of the class, when it is no shape.
            Shapes.IriOf(valueShape);
        }

        if (option is { GivenRequired: { } required, GivenMinCount: { } count } && required != count > 0)
        {
            throw new ShapeException($"{Name} says Required = {(required ? "true" : "false")} and MinCount = {count}: say one of them.");
        }

        var pattern = option.Pattern is null ? null : JavaScriptPattern.Source(option.Pattern);
        if (pattern is not null)
        {
            JavaScriptPattern.Check(pattern, option.PatternFlags);
        }

        if (type.IsUnknown && option is { GivenRequired: null, GivenMinCount: null })
        {
            throw new ShapeException(
                $"{Name} does not say whether it needs a value: nullable reference types are off where it is declared. Put <Nullable>enable</Nullable> in the project, " +
                "or say Required = true or false.");
        }

        if (inherited is not null)
        {
            CheckType(type, kind, inherited);
        }

        var property = new PropertyMetadata
        {
            Path = path,
            Name = ShapeReader.TextOrNull(option.Name),
            Description = ShapeReader.TextOrNull(option.Description),
            Class = option.Class,
            EqualTo = option.EqualTo,
            Disjoint = option.Disjoint,
            LessThan = option.LessThan,
            LessThanOrEquals = option.LessThanOrEquals,
            Pattern = pattern,
            PatternFlags = pattern is null ? null : JavaScriptPattern.Flags(option.PatternFlags),
            LanguageIn = option.LanguageIn,
            UniqueLang = option.GivenUniqueLang,
            MinLength = option.GivenMinLength,
            MaxLength = option.GivenMaxLength,
            MinInclusive = option.GivenMinInclusive,
            MaxInclusive = option.GivenMaxInclusive,
            MinExclusive = option.GivenMinExclusive,
            MaxExclusive = option.GivenMaxExclusive,
            Order = option.GivenOrder,
            Group = ShapeReader.TextOrNull(option.Group),
            DisplayRank = option.GivenDisplayRank,
            DisplayHidden = option.GivenDisplayHidden,
            DefaultValue = option.DefaultValue is null ? null : ConstraintValue(option.DefaultValue, type, "DefaultValue"),
            HasValue = option.HasValue is null ? null : ConstraintValue(option.HasValue, type, "HasValue"),
            In = option.In?.Select(v => ConstraintValue(v, type, "In")).ToArray() ?? type.EnumTexts,
            SortBy = option.SortBy is null ? null : PropertyPath.Parse(option.SortBy),
            MinCount = option.GivenMinCount ?? (option.GivenRequired ?? type is { IsMany: false, IsNullable: false } ? 1 : null),
            Deactivated = option.GivenDeactivated ?? inherited?.Deactivated,
            MustHaveValue = type is { IsMany: false, IsNullable: false } && option.GivenRequired is not false && option.GivenMinCount is not 0,
        };
        property = option.List || inherited?.List == true
            ? ReadList(property, type)
            : property with
            {
                MaxCount = option.GivenMaxCount ?? (type.IsMany ? null : 1),
                NodeKind = kind,
                Datatype = option.Datatype ?? type.Datatype,
                ValueShapeType = valueShape,
                Contains = option.Contains,
            };
        if (option.Contains && valueShape is null && !property.List && inherited?.ValueShapeType is null)
        {
            throw new ShapeException(
                $"{Name} owns its values (Contains), so it must name their shape: use a shape class as the C# type, or ValueShape.");
        }

        if (inherited is not null)
        {
            return Narrow(property, inherited);
        }

        var other = parent.AllProperties.FirstOrDefault(p => p.Path.ToString() == path.ToString());
        return other is null
            ? property
            : throw Invalid($"the path {path} is already declared as the inherited property '{other.Label}'; redeclare it under that label.");
    }

    private PropertyMetadata ReadList(PropertyMetadata property, ValueType type)
    {
        string?[] stated =
        [
            type.ValueShape is not null || option.ValueShape is not null ? "a value shape" : null,
            option.Class is not null ? "Class" : null,
            option.Datatype is not null ? "Datatype" : null,
            option.NodeKind != NodeKind.Any ? "NodeKind" : null,
            option.GivenContains is not null ? "Contains" : null,
            option.GivenMaxCount is not null ? "MaxCount" : null,
        ];
        if (stated.Any(s => s is not null))
        {
            throw new ShapeException(
                $"The list {Name} cannot also declare {string.Join(", ", stated.OfType<string>())}: its value is one rdf:List it owns, " +
                "and its members are literals (IReadOnlyList<string>), nodes (IReadOnlyList<Shape>) or both (IReadOnlyList<object>).");
        }

        if (!type.IsMany)
        {
            throw new ShapeException($"The list {Name} needs a list type, such as IReadOnlyList<string>.");
        }

        return property with
        {
            List = true,
            ListMemberKind = type.Kind,
            MaxCount = 1,
            Contains = true,
            ValueShapeType = typeof(List),
        };
    }

    /// <summary>Takes over what the override leaves out, and refuses whatever would widen the inherited property.</summary>
    private PropertyMetadata Narrow(PropertyMetadata own, PropertyMetadata from)
    {
        if (own.List && !from.List)
        {
            throw Invalid("a property that is not a list cannot become one.");
        }

        // What only the C# type says is a default: it gives way to what the inherited property states.
        var statesDatatype = option.Datatype is not null;
        var statesOther = option.Class is not null || own.ValueShapeType is not null;
        var narrowed = own with
        {
            MinCount = own.MinCount ?? from.MinCount,

            // A property a base shape disallows stays so.
            MaxCount = from.MaxCount == 0 && option.GivenMaxCount is null ? 0 : own.MaxCount ?? from.MaxCount,
            NodeKind = option.NodeKind != NodeKind.Any ? option.NodeKind : from.NodeKind,
            Datatype = statesDatatype || statesOther ? own.Datatype : from.Datatype ?? own.Datatype,
            Class = own.Class ?? (statesDatatype ? null : from.Class),
            ValueShapeType = own.ValueShapeType ?? (statesDatatype ? null : from.ValueShapeType),
            Contains = option.GivenContains ?? from.Contains,
        };
        if (narrowed.MinCount < from.MinCount)
        {
            throw Invalid($"MinCount cannot be lowered ({from.MinCount} -> {narrowed.MinCount}).");
        }

        if (narrowed.MaxCount > from.MaxCount)
        {
            throw Invalid($"MaxCount cannot be raised ({from.MaxCount} -> {narrowed.MaxCount}).");
        }

        if (ShapeReader.CountConflict(label, narrowed.MinCount, narrowed.MaxCount, parent) is { } conflict)
        {
            throw Invalid(conflict);
        }

        if (narrowed.NodeKind != NodeKind.Any && !NodeKinds.Narrows(from.NodeKind, narrowed.NodeKind))
        {
            throw Invalid($"NodeKind cannot be widened ({from.NodeKind} -> {narrowed.NodeKind}).");
        }

        if (from.Datatype is not null && narrowed.Datatype is not null && from.Datatype != narrowed.Datatype)
        {
            throw Invalid($"the datatype cannot change ({from.Datatype} -> {narrowed.Datatype}).");
        }

        if (from.ValueShapeType is not null && narrowed.ValueShapeType is not null
            && !from.ValueShapeType.IsAssignableFrom(narrowed.ValueShapeType))
        {
            throw Invalid($"the value shape {narrowed.ValueShape} is not {from.ValueShape} or a sub-shape of it.");
        }

        if (from.Contains && !narrowed.Contains)
        {
            throw Invalid("Contains cannot be dropped: the inherited property owns its values.");
        }

        if (from.List && from.ListMemberKind != NodeKind.Any && from.ListMemberKind != narrowed.ListMemberKind)
        {
            throw Invalid($"the members of the list cannot change kind ({from.ListMemberKind} -> {narrowed.ListMemberKind}).");
        }

        if (from.Deactivated != true && narrowed.Deactivated == true)
        {
            throw Invalid("an inherited active property cannot be deactivated: its constraints still apply to the sub-shape.");
        }

        return from.Path.ToString() == own.Path.ToString()
            ? narrowed
            : throw Invalid($"the path cannot change ({from.Path} -> {own.Path})." +
                (from.DeclaringShape == Shapes.Root.Id ? $" Every node has '{from.Label}' already, so give yours another name." : ""));
    }

    /// <summary>
    /// Refuses a C# type that cannot hold the values of the inherited property. Its rule stays whatever the type says, so the type would be
    /// wrong about the values. What the attribute states is compared by <see cref="Narrow"/>.
    /// </summary>
    private void CheckType(ValueType type, NodeKind kind, PropertyMetadata from)
    {
        if (from.Member is not { } member || from.MaxCount == 0)
        {
            return;
        }

        var before = ValueType.Of(member);
        if (type.IsMany && !before.IsMany && option.GivenMaxCount is null)
        {
            throw Invalid("a list cannot take the place of one value.");
        }

        var (element, inheritedElement) = (type.Element, before.Element);
        var isEnumOfOthers = element.IsEnum && inheritedElement.IsEnum && type.EnumTexts!.Except(before.EnumTexts!).Any();
        var contradicts = !element.IsAssignableFrom(inheritedElement) && !inheritedElement.IsAssignableFrom(element) && !(inheritedElement == typeof(string) && from.Datatype is null)
            && !(type.Datatype is not null && type.Datatype == (from.Datatype ?? before.Datatype))
            && !(element.IsEnum && inheritedElement.IsEnum);
        var isOtherKind = option.NodeKind == NodeKind.Any && kind != NodeKind.Any && before.Kind != NodeKind.Any && kind != before.Kind;
        if (option.Datatype is null && option.ValueShape is null && (contradicts || isEnumOfOthers || isOtherKind))
        {
            throw Invalid($"the type cannot change ({AnswerReader.NameOf(inheritedElement)} -> {AnswerReader.NameOf(element)}).");
        }
    }

    private ShapeException Invalid(string reason) => new($"{Name} cannot override the inherited property: {reason}");

    /// <summary>A value an attribute holds, which can be no node and no date: those are written as text.</summary>
    private object ConstraintValue(object value, ValueType type, string option)
    {
        switch (value)
        {
            case string text when text.StartsWith(Node.Iri, StringComparison.Ordinal):
                return new NodeId(text[Node.Iri.Length..], isReference: true);
            case string iri when type.IsRelation:
                return new NodeId(iri, isReference: true);
            case string text when type.Datatype is Xsd.date or Xsd.dateTime:
                return option != "DefaultValue"
                    ? throw new ShapeException($"{Name} holds dates, and {option} cannot name one: it would be compared as text, which no date equals.")
                    : DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var date)
                    ? date.UtcDateTime
                    : throw new ShapeException($"The DefaultValue \"{text}\" of {Name} is no date. Write it as 2024-02-29 or 2024-02-29T10:00:00Z.");
            case string or bool:
                return value;
            case Enum constant:
                return Values.ToTerm(constant) is LiteralTerm literal ? literal.Value : throw new UnreachableException();
            default:
                return Numbers.TryRead(value, out var number)
                    ? number
                    : throw new ShapeException($"The {option} of {Name} cannot be {value}: it takes strings, numbers, booleans and enum members.");
        }
    }
}

/// <summary>What the C# type of a property says about its values.</summary>
internal sealed record ValueType(Type Element, bool IsMany, bool IsNullable)
{
    /// <summary>Whether <c>string</c> and <c>string?</c> cannot be told apart, as nullable reference types are off.</summary>
    public bool IsUnknown { get; init; }

    public static ValueType Of(PropertyInfo member)
    {
        var type = member.PropertyType;
        var element = SetElement(type);
        if (element is not null)
        {
            return new ValueType(Nullable.GetUnderlyingType(element) ?? element, IsMany: true, IsNullable: true).Checked(member);
        }

        var underlying = Nullable.GetUnderlyingType(type);
        var state = type.IsValueType ? NullabilityState.NotNull : new NullabilityInfoContext().Create(member).ReadState;
        return new ValueType(underlying ?? type, IsMany: false, underlying is not null || state != NullabilityState.NotNull)
        {
            IsUnknown = state == NullabilityState.Unknown,
        }.Checked(member);
    }

    /// <summary>The element type of a list type; null for anything else, a string included.</summary>
    public static Type? SetElement(Type type) =>
        type == typeof(string) ? null
        : type.IsGenericType && type.GetGenericTypeDefinition() == typeof(IEnumerable<>) ? type.GetGenericArguments()[0]
        : type.GetInterfaces().FirstOrDefault(i => i.IsGenericType && i.GetGenericTypeDefinition() == typeof(IEnumerable<>))?.GetGenericArguments()[0];

    public bool IsRelation => typeof(Shape).IsAssignableFrom(Element);

    public NodeKind Kind => IsRelation ? NodeKind.Iri : Element == typeof(object) ? NodeKind.Any : NodeKind.Literal;

    public Type? ValueShape => IsRelation && Element != typeof(Shape) ? Element : null;

    public IReadOnlyList<object>? EnumTexts =>
        Element.IsEnum ? [.. Enum.GetNames(Element).Select(name => ShapeReader.EnumText(Element, name))] : null;

    public string? Datatype => Type.GetTypeCode(Element) switch
    {
        _ when Element.IsEnum => null,
        TypeCode.Boolean => Xsd.boolean,

        // The size of a number is a matter of C#. A program in another language has no name for it, and its shape would differ.
        >= TypeCode.SByte and <= TypeCode.UInt64 => Xsd.integer,
        TypeCode.Decimal => Xsd.decimal_,
        TypeCode.Double or TypeCode.Single => Xsd.double_,
        TypeCode.DateTime => Xsd.dateTime,
        _ when Element == typeof(DateTimeOffset) => Xsd.dateTime,
        _ when Element == typeof(DateOnly) => Xsd.date,
        _ when Element == typeof(TimeOnly) => Xsd.time,
        _ when IsTyped => TypedLiteral.DatatypeOf(Element),
        _ => null,
    };

    private bool IsTyped => typeof(TypedLiteral).IsAssignableFrom(Element);

    private ValueType Checked(PropertyInfo member) =>
        IsRelation || Element == typeof(object) || Element == typeof(string) || Element.IsEnum || IsTyped || Datatype is not null
            ? this
            : throw new ShapeException(
                $"{member.DeclaringType!.Name}.{member.Name} has the type {Element.Name}, which holds no RDF value. Use a string, number, " +
                "boolean, date, enum, TypedLiteral or shape class, a list of one, or object.");
}

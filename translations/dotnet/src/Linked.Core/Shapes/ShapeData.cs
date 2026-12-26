using Linked.Ontologies;

namespace Linked;

/// <summary>Describes shapes as data (SPEC section 21): the keys are labels of <see cref="NodeShape"/> and <see cref="PropertyShape"/>.</summary>
internal static class ShapeData
{
    /// <summary>What a sync stores: the shape, and the shapes generated from it.</summary>
    public static NodeData Of(ShapeMetadata shape)
    {
        var data = Declared(shape);
        var generated = SingleOwners(shape);
        if (generated.Count > 0)
        {
            data.Add("generatedShapes", generated);
        }

        return data;
    }

    /// <summary>The shape as its class declares it.</summary>
    public static NodeData Declared(ShapeMetadata shape)
    {
        var data = new NodeData(shape.Id);
        Give(data, "targetClass", Node(shape.TargetClass));
        Give(data, "description", shape.Description);
        Give(data, "extends", shape.Parent is { Parent: not null } parent ? Node(parent.Id) : null);
        Give(data, "dependent", OnlyTrue(shape.Dependent));
        Give(data, "sharedTargetClass", OnlyTrue(shape.SharedTargetClass));
        Give(data, "closed", shape.Closed);
        Give(data, "ignoredProperties", shape.IgnoredProperties is { Count: > 0 } ignored ? ignored.Select(Node).ToArray() : null);
        data.Add("properties", shape.Properties.Select(Of).ToArray());
        return data;
    }

    /// <summary>
    /// For each property that owns its values, a shape that says that a value has one owner: at most one instance of the class
    /// points at it. A path of several steps has no single predicate to say it of, and a shape without a class no owners.
    /// </summary>
    public static IReadOnlyList<NodeData> SingleOwners(ShapeMetadata shape) => shape.TargetClass is not { } owner ? [] :
    [
        .. shape.Properties
            .Where(p => p.Contains && p.ValueShapeType is not null && p.Path.Kind == PathKind.Predicate)
            .Select(p => SingleOwner(p, owner)),
    ];

    private static NodeData SingleOwner(PropertyMetadata property, string owner)
    {
        var id = property.Id + ".singleOwner";
        return new NodeData(id)
        {
            { "generated", true },
            { "targetObjectsOf", new[] { Path(property.Path, property) } },
            {
                "properties", new[]
                {
                    new NodeData(id + ".owners")
                    {
                        { "label", "owners" },
                        { "path", new NodeData(typeof(PathNode)) { { "inversePath", Path(property.Path, property) } } },
                        { "qualifiedValueShape", new NodeData(typeof(NodeShape)) { { "class", Node(owner) } } },
                        { "qualifiedMaxCount", 1 },
                    },
                }
            },
        };
    }

    private static NodeData Of(PropertyMetadata property)
    {
        var data = new NodeData(property.Id) { { "path", Path(property.Path, property) }, { "label", property.Label } };
        Give(data, "nodeKind", Node(NodeKinds.Iri(property.NodeKind)));
        Give(data, "datatype", Node(property.Datatype));
        Give(data, "minCount", property.MinCount);
        Give(data, "maxCount", property.MaxCount);
        Give(data, "name", property.Name);
        Give(data, "description", property.Description);
        Give(data, "order", property.Order);
        Give(data, "group", Node(property.Group));
        Give(data, "displayRank", property.DisplayRank);
        Give(data, "displayHidden", property.DisplayHidden);
        Give(data, "class", Node(property.Class));
        Give(data, "in", property.In);
        Give(data, "equalsConstraint", Node(property.EqualTo));
        Give(data, "disjoint", Node(property.Disjoint));
        Give(data, "lessThan", Node(property.LessThan));
        Give(data, "lessThanOrEquals", Node(property.LessThanOrEquals));
        Give(data, "minInclusive", property.MinInclusive);
        Give(data, "maxInclusive", property.MaxInclusive);
        Give(data, "minExclusive", property.MinExclusive);
        Give(data, "maxExclusive", property.MaxExclusive);
        Give(data, "minLength", property.MinLength);
        Give(data, "maxLength", property.MaxLength);
        Give(data, "pattern", property.Pattern);
        Give(data, "flags", JavaScriptPattern.ShaclFlags(property.PatternFlags));
        Give(data, "languageIn", property.LanguageIn is { } languages ? Languages(property.Id + ".languageIn", languages) : null);
        Give(data, "uniqueLang", property.UniqueLang);
        Give(data, "hasValue", property.HasValue);
        Give(data, "defaultValue", property.DefaultValue);
        Give(data, "valueShape", Node(property.ValueShape));
        Give(data, "contains", OnlyTrue(property.Contains));
        Give(data, "deactivated", property.Deactivated);
        return data;
    }

    // An rdf:List whose cells have names, as those of a property that is a list.
    private static object Languages(string id, IReadOnlyList<string> languages) => languages
        .Select((language, index) => (language, index)).Reverse()
        .Aggregate(Node(Rdf.nil)!, (rest, cell) => new NodeData($"{id}.{cell.index}", typeof(List)) { { "first", cell.language }, { "rest", rest } });

    private static object Path(PropertyPath path, PropertyMetadata property)
    {
        return Step(path);

        object Step(PropertyPath step) => step.Kind switch
        {
            // Stored shapes hold no prefixes, and every program must read the same predicate in them.
            PathKind.Predicate => Node(Expanded(step.Iri!))!,
            PathKind.Sequence => Cells(step.Items),
            PathKind.Alternative => Operator("alternativePath", Cells(step.Items)),
            PathKind.Inverse => Operator("inversePath", Step(step.Items[0])),
            PathKind.ZeroOrMore => Operator("zeroOrMorePath", Step(step.Items[0])),
            PathKind.OneOrMore => Operator("oneOrMorePath", Step(step.Items[0])),
            PathKind.ZeroOrOne => Operator("zeroOrOnePath", Step(step.Items[0])),
            _ => throw new ShapeException(
                $"{property.Id} has the path {path}. SHACL cannot say \"any property but these\", so the shape can be queried, but not be stored or written as Turtle."),
        };

        string Expanded(string iri)
        {
            try
            {
                return Prefix.ToFull(iri);
            }
            catch (UnknownPrefixException error)
            {
                throw new ShapeException(
                    $"{property.Id} has the path {path}, and the prefix '{error.Name}' is not in use. Say what it stands for, " +
                    $"Prefix.Add(\"{error.Name}\", \"https://…\"), before the shapes are stored or written.", error);
            }
        }

        object Cells(IReadOnlyList<PropertyPath> steps) => steps.Reverse().Aggregate(
            Node(Rdf.nil)!, (rest, step) => new NodeData(typeof(PathList)) { { "first", Step(step) }, { "rest", rest } });

        static NodeData Operator(string label, object operand) => new(typeof(PathNode)) { { label, operand } };
    }

    /// <summary>
    /// A shape that a caller gives as data, without what says nothing: core leaves an empty text or list and a false mark out,
    /// so that they change neither the hash nor the Turtle (SPEC section 21).
    /// </summary>
    public static DescriptionTerm Given(NodeData shape) => Meaningful(Values.Describe(shape), isProperty: false);

    private static DescriptionTerm Meaningful(DescriptionTerm node, bool isProperty) => node with
    {
        Properties =
        [
            .. node.Properties
                .Where(p => !SaysNothing(p.Key, p.Value, isProperty))
                .Select(p => KeyValuePair.Create(p.Key, (p.Key, p.Value) switch
                {
                    ("pattern", LiteralTerm { Value: string pattern }) => new LiteralTerm(JavaScriptPattern.Source(pattern)),
                    ("properties", _) => Nested(p.Value, isProperty: true),
                    ("generatedShapes", _) => Nested(p.Value, isProperty: false),
                    _ => p.Value,
                })),
        ],
    };

    private static Term Nested(Term value, bool isProperty) => value switch
    {
        DescriptionTerm node => Meaningful(node, isProperty),
        ListTerm list => list with { Items = [.. list.Items.Select(i => Nested(i, isProperty))] },
        _ => value,
    };

    private static bool SaysNothing(string label, Term value, bool isProperty) => value switch
    {
        // An empty pattern is one: it matches everything.
        LiteralTerm { Value: "" } => label is not ("defaultValue" or "hasValue" or "pattern"),
        LiteralTerm { Value: false } => label is "dependent" or "sharedTargetClass" or "contains",
        ListTerm { Items.IsEmpty: true } => label is "ignoredProperties" or "message" or "targetSubjectsOf" || (isProperty && label == "properties"),
        ReferenceTerm { Id: Rdf.nil } => label is "andShapes" or "xoneShapes",
        _ => false,
    };

    private static void Give(NodeData data, string label, object? value)
    {
        if (value is not null)
        {
            data.Add(label, value);
        }
    }

    private static object? Node(string? iri) => iri is null ? null : new NodeId(iri, isReference: true);

    private static object? OnlyTrue(bool value) => value ? true : null;
}

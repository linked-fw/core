using System.Collections.Immutable;

namespace Linked;

/// <summary>Writes the envelopes of selects, counts and asks (SPEC sections 7 to 12).</summary>
internal static class QueryEncoder
{
    public static string Select(SelectModel model)
    {
        var requires = Requires(model);
        var grouping = model.Grouping;
        var json = new JsonWriter();
        return json.Object(w =>
        {
            w.Key("v").String(Wire.Version).Key("shape").String(model.Shape.Id);
            if (requires.Length > 0)
            {
                Requirements(w, Features(model));
            }

            if (model.Fields is { } fields)
            {
                w.Key("fields");
                Fields(w, fields, new Frame(model.Shape));
            }

            Paging(w, model.Limit, model.Offset);
            Subjects(w, model);
            if (model.One)
            {
                w.Key("one").Boolean(true);
            }

            Where(w, model);
            if (!model.Sort.IsEmpty)
            {
                w.Key("sortBy").Array(model.Sort, (x, key) => Sort(x, key, new Frame(model.Shape)));
            }

            Tail(w, model);
            if (grouping is not null)
            {
                // Without min or max, op and requires come after the select instead of at its front (SPEC section 11).
                if (requires.IsEmpty)
                {
                    Requirements(w, [QueryFeatures.GroupBy]);
                }

                Groups(w, grouping, model.Shape);
            }

            Transaction(w, model.TransactionId);
        }).ToString();
    }

    /// <summary>The features a dataset must have to answer the query, whichever operation it becomes.</summary>
    public static ImmutableArray<string> Features(SelectModel model)
    {
        // Of groups, core names the paths that end at one node first.
        var requires = Requires(model);
        return model.Grouping is null ? requires
            : requires.Contains(QueryFeatures.SharedNodes) ? [QueryFeatures.SharedNodes, QueryFeatures.GroupBy, .. requires.Remove(QueryFeatures.SharedNodes)]
            : [QueryFeatures.GroupBy, .. requires];
    }

    public static string Count(SelectModel model) => Aggregate("count", model.Shape, model);

    /// <param name="shape">Null for an ask about a node of any type.</param>
    /// <param name="model">What to ask about.</param>
    public static string Ask(ShapeMetadata? shape, SelectModel model) => Aggregate("ask", shape, model);

    public static string FieldSet(Frame frame, ImmutableArray<Field> fields) =>
        new JsonWriter().Object(w =>
        {
            w.Key("shape").String(frame.Shape.Id).Key("fields");
            Fields(w, fields, frame);
        }).ToString();

    public static void Transaction(JsonWriter json, string? id)
    {
        if (id is not null)
        {
            json.Key("txId").String(id);
        }
    }

    /// <summary>What a dataset must have for a count or an ask: they have no fields and no sorting.</summary>
    public static ImmutableArray<string> ConditionFeatures(SelectModel model) => Requires(model with { Fields = null, Sort = [] });

    /// <summary>The query extensions a count, an ask or a write calls: the only thing these say to require.</summary>
    public static void Extensions(JsonWriter json, IEnumerable<Term?> terms)
    {
        if (Terms.Extensions(terms) is { IsEmpty: false } names)
        {
            json.Key("requires").Array(names, (w, name) => w.String(name));
        }
    }

    // A count and an ask never name another feature they need, also when their condition holds an aggregate (SPEC section 19).
    private static string Aggregate(string operation, ShapeMetadata? shape, SelectModel model)
    {
        if (SharedNames(model.Fields ?? []).FirstOrDefault() is { } name)
        {
            throw new QueryException($"The select has paths that end at one node, '{name}', and Count and Exists would not look at them. Compare the paths in Where instead.");
        }

        return new JsonWriter().Object(w =>
        {
            w.Key("v").String(Wire.Version).Key("op").String(operation);
            Extensions(w, Conditions(model));
            if (shape is not null)
            {
                w.Key("shape").String(shape.Id);
            }

            Subjects(w, model);
            Where(w, model);
            Tail(w, model);
            Transaction(w, model.TransactionId);
        }).ToString();
    }

    private static void Requirements(JsonWriter json, ImmutableArray<string> names) =>
        json.Key("op").String("select").Key("requires").Array(names, (w, name) => w.String(name));

    private static void Paging(JsonWriter json, int? limit, int? offset)
    {
        if (limit is { } most)
        {
            json.Key("limit").Number(most);
        }

        if (offset is { } skipped)
        {
            json.Key("offset").Number(skipped);
        }
    }

    private static void Subjects(JsonWriter json, SelectModel model)
    {
        if (model.Subject is { } subject)
        {
            json.Key("subject");
            Target(json, subject);
        }

        if (model.Subjects is { } subjects)
        {
            json.Key("subjects").Array(subjects, (w, node) => w.String(Id(node)));
        }
    }

    /// <summary>The IRI of a node, where the JSON has no place for a context: it is the node that the context has now.</summary>
    public static string Id(Term node) => node switch
    {
        ReferenceTerm reference => reference.Id,
        ContextTerm context => QueryContext.Find(context.Name)
            ?? throw new UnresolvedContextException(context.Name),
        _ => throw new QueryException("Only existing nodes can be named here: use Node.Ref."),
    };

    /// <summary>A node an envelope is about: its IRI as a plain string, or a context.</summary>
    public static void Target(JsonWriter json, Term target)
    {
        if (target is ReferenceTerm node)
        {
            json.String(node.Id);
        }
        else
        {
            TermEncoder.Value(json, target, new Frame(Shapes.Root));
        }
    }

    private static void Where(JsonWriter json, SelectModel model)
    {
        if (model.Where is { } condition)
        {
            json.Key("where");
            TermEncoder.Condition(json, condition, new Frame(model.Shape));
        }
    }

    private static void Tail(JsonWriter json, SelectModel model)
    {
        if (!model.Minus.IsEmpty)
        {
            json.Key("minusEntries").Array(model.Minus, (w, entry) => Minus(w, entry, model.Shape));
        }

        if (model.NullSubject)
        {
            json.Key("nullSubject").Boolean(true);
        }

        if (!model.Graphs.IsEmpty)
        {
            json.Key("graphs").Array(model.Graphs, (w, graph) => w.String(graph));
        }
    }

    private static void Minus(JsonWriter json, Exclusion entry, ShapeMetadata shape) => json.Object(w =>
    {
        if (entry.Shape is { } other)
        {
            w.Key("shapeId").String(other.Id);
        }
        else if (entry.Where is { } condition)
        {
            w.Key("where");
            TermEncoder.Condition(w, condition, new Frame(shape));
        }
        else
        {
            w.Key("propertyPaths")
                .Array(entry.Having!.Value, (x, path) => x.Array(path.Segments, (y, segment) => y.String(segment.Id)));
        }
    });

    private static void Groups(JsonWriter json, Grouping grouping, ShapeMetadata shape)
    {
        json.Key("groupBy").Array(grouping.Keys, (w, key) => w.String(key));
        if (grouping.Having is { } having)
        {
            json.Key("having");
            TermEncoder.Condition(json, having, new Frame(shape));
        }

        if (!grouping.Order.IsEmpty)
        {
            json.Key("groupOrderBy").Array(grouping.Order, (w, key) =>
                w.Object(x => x.Key("field").String(key.Field).Key("direction").String(Direction(key.Descending))));
        }
    }

    private static string Direction(bool descending) => descending ? "DESC" : "ASC";

    private static void Sort(JsonWriter json, SortKey key, Frame frame) => json.Object(w =>
    {
        if (key.Value is not PathTerm path)
        {
            w.Key("value");
            TermEncoder.Value(w, key.Value, frame);
            w.Key("direction").String(Direction(key.Descending));
            return;
        }

        w.Key(TermEncoder.Path(path, frame));
        if (path.Filter is null)
        {
            w.String(Direction(key.Descending));
        }
        else
        {
            w.Object(x =>
            {
                x.Key("direction").String(Direction(key.Descending));
                Filter(x, path, frame, Relations.ShapeOnTheWire(path.Segments[path.Filter.Segment]));
            });
        }
    });

    private static void Fields(JsonWriter json, ImmutableArray<Field> fields, Frame frame) =>
        json.Array(fields, (w, field) => Field(w, field, frame));

    private static void Field(JsonWriter json, Field field, Frame frame)
    {
        var (path, subSelect, isSize) = field.Value switch
        {
            _ when field.IsOuter => (null, null, false),
            PathTerm p => (p, null, false),
            SubSelectTerm s => (s.Path, s, false),
            CallTerm { IsSize: true } size => ((PathTerm)size.Arguments[0], null, true),
            _ => ((PathTerm?)null, (SubSelectTerm?)null, false),
        };
        if (path is null)
        {
            json.Object(w =>
            {
                w.Key("value");
                TermEncoder.Value(w, field.Value, frame);
                CustomKey(w, field.Name);
            });
            return;
        }

        var filter = path.Filter;
        var fields = subSelect?.Fields ?? [];
        var shapeId = subSelect is null || fields.IsEmpty || subSelect.Shape.Id == path.Last?.ValueShape ? null : subSelect.Shape.Id;
        var hasPaging = subSelect is not null && (subSelect.Limit is not null || subSelect.Offset is not null || !subSelect.Sort.IsEmpty);
        var key = TermEncoder.Path(path, frame);
        if (!isSize && field.Name is null && path.SharedAs is null && filter is null && !hasPaging && shapeId is null)
        {
            if (fields.IsEmpty)
            {
                json.String(key);
            }
            else
            {
                json.Object(w =>
                {
                    w.Key(key);
                    Fields(w, fields, frame.Enter(subSelect!.Shape, subSelect.Scopes));
                });
            }

            return;
        }

        json.Object(w => w.Key(key).Object(x =>
        {
            if (shapeId is not null)
            {
                x.Key("shape").String(shapeId);
            }

            if (isSize)
            {
                x.Key("aggregation").String("count");
            }

            CustomKey(x, field.Name);
            if (path.SharedAs is { } shared)
            {
                x.Key("sharedAs").String(shared);
            }

            if (filter is not null)
            {
                Filter(x, path, frame, path.Segments[filter.Segment].ValueShapeMetadata);
            }

            if (hasPaging)
            {
                Paging(x, subSelect!.Limit, subSelect.Offset);
                if (!subSelect.Sort.IsEmpty)
                {
                    // Only the last label of each path (SPEC section 8).
                    x.Key("orderBy").Array(subSelect.Sort, (y, sort) =>
                        y.Object(z => z.Key(((PathTerm)sort.Value).Last!.Label).String(Direction(sort.Descending))));
                }
            }

            if (!fields.IsEmpty)
            {
                x.Key("fields");
                Fields(x, fields, frame.Enter(subSelect!.Shape, subSelect.Scopes));
            }
        }));
    }

    private static void CustomKey(JsonWriter json, string? name)
    {
        if (name is not null)
        {
            json.Key("customKey").String(name);
        }
    }

    /// <summary>
    /// A filter inside a path. Its own paths start from the shape the filtered segment declares, not from the one it was cast
    /// to, so a cast member shows in them (SPEC section 8). A sort key also knows the shape for a class, a field does not.
    /// </summary>
    private static void Filter(JsonWriter json, PathTerm path, Frame frame, ShapeMetadata? members)
    {
        var filter = path.Filter!;
        json.Key("where");
        TermEncoder.Condition(json, filter.Condition, frame.Enter(members ?? frame.Shape, filter.Scope));
        json.Key("whereIndex").Number(filter.Segment);
    }

    /// <summary>
    /// The features a store must have: only <c>min</c> and <c>max</c>, and only in computed fields and the condition. What a
    /// component needs is left out.
    /// </summary>
    private static ImmutableArray<string> Requires(SelectModel model)
    {
        var fields = model.Fields ?? [];
        return
        [
            .. new[] { QueryFeatures.Min, QueryFeatures.Max }.Where(name => Uses(fields, name) || Terms.Contains(model.Where, t => t is CallTerm call && call.Name == name)),
            .. Terms.Extensions([.. fields.Select(f => f.Value), .. model.Sort.Select(s => s.Value), .. Conditions(model)]),
            .. SharedNames(fields).Any() ? [QueryFeatures.SharedNodes] : ReadOnlySpan<string>.Empty,
        ];
    }

    /// <summary>The conditions of a query: all that a count and an ask have of it.</summary>
    private static IEnumerable<Term?> Conditions(SelectModel model) => model.Minus.Select(m => m.Where).Prepend(model.Where);

    /// <summary>The names paths end at together, at any depth and also in what a component needs.</summary>
    private static IEnumerable<string> SharedNames(ImmutableArray<Field> fields) => fields.SelectMany(field => field.Value switch
    {
        PathTerm { SharedAs: { } name } => [name],
        SubSelectTerm s => SharedNames(s.Fields ?? []).Concat(s.Path.SharedAs is { } name ? [name] : []),
        _ => Enumerable.Empty<string>(),
    });

    private static bool Uses(ImmutableArray<Field> fields, string aggregate) => fields.Any(field => field.Value switch
    {
        SubSelectTerm { IsPreload: false } s => Uses(s.Fields ?? [], aggregate),
        CallTerm call => Terms.Contains(call, t => t is CallTerm c && c.Name == aggregate),
        _ => false,
    });
}

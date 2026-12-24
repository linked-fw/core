using System.Collections.Immutable;

namespace Linked;

/// <summary>Writes the envelopes of mutations (SPEC section 13).</summary>
internal static class MutationEncoder
{
    public static string Write(WriteModel model) => new JsonWriter().Object(w =>
    {
        w.Key("v").String(Wire.Version).Key("op").String(model.Operation).Key("shape").String(model.Shape.Id);
        if (model.Operation != "create")
        {
            w.Key("mode").String(model.Target is not null ? "for" : model.All ? "forAll" : "where");
        }

        w.Key("data");
        Node(w, model.Data, model.Shape);
        if (model.Target is { } target)
        {
            w.Key("targetId");
            QueryEncoder.Target(w, target);
        }

        Where(w, model.Where, model.Shape);
        QueryEncoder.Transaction(w, model.TransactionId);
    }).ToString();

    public static string Write(DeleteModel model) => new JsonWriter().Object(w =>
    {
        w.Key("v").String(Wire.Version).Key("op").String("delete");
        if (model.Shape is { } shape)
        {
            w.Key("shape").String(shape.Id);
        }

        w.Key("mode").String(model.Shape is null ? "shapeless" : model.All ? "all" : model.Where is not null ? "where" : "ids");
        if (!model.Ids.IsEmpty)
        {
            w.Key("ids").Array(model.Ids, QueryEncoder.Target);
        }

        if (model.KeepIncoming)
        {
            w.Key("keepIncoming").Boolean(true);
        }

        Where(w, model.Where, model.Shape);
        QueryEncoder.Transaction(w, model.TransactionId);
    }).ToString();

    private static void Where(JsonWriter json, Term? condition, ShapeMetadata? shape)
    {
        if (condition is not null)
        {
            json.Key("where");
            TermEncoder.Condition(json, condition, shape!);
        }
    }

    private static void Node(JsonWriter json, DescriptionTerm node, ShapeMetadata? expectedShape)
    {
        // Validation has seen to it that there is a shape.
        var shape = node.Shape ?? expectedShape!;
        json.Object(w =>
        {
            if (node.Id is not null)
            {
                w.Key("__id").String(node.Id);
            }

            if (shape.Id != expectedShape?.Id)
            {
                w.Key("__shape").String(shape.Id);
            }

            foreach (var (label, value) in JavaScriptKeys.InOrder(node.Properties, p => p.Key))
            {
                w.Key(label);
                Value(w, value, shape.Find(label)!);
            }
        });
    }

    private static void Value(JsonWriter json, Term value, PropertyMetadata property)
    {
        switch (value)
        {
            case NothingTerm:
                json.Object(w => w.Key("@unset").Boolean(true));
                break;
            case ListTerm list:
                json.Object(w => w.Key("@list").Array(list.Items, (x, item) => Member(x, item, property)));
                break;
            case SetChangeTerm change:
                json.Object(w =>
                {
                    if (change.Added is { } added)
                    {
                        w.Key("@add").Array(added, (x, item) => Member(x, item, property));
                    }

                    if (change.Removed is { } removed)
                    {
                        w.Key("@remove").Array(removed, (x, item) => x.String(RemovedId(item, property)));
                    }
                });
                break;
            default:
                Member(json, value, property);
                break;
        }
    }

    private static void Member(JsonWriter json, Term value, PropertyMetadata property)
    {
        switch (value)
        {
            case DescriptionTerm node:
                Node(json, node, property.ValueShapeType is { } type ? Shapes.Get(type) : null);
                break;
            case ListTerm or SetChangeTerm or NothingTerm:
                throw new QueryException($"A value of '{property.Label}' cannot itself be a list or null.");
            case var _ when Terms.Contains(value, t => t is PathTerm { Filter: not null }):
                throw new QueryException($"The value of '{property.Label}' cannot read a filtered set.");
            default:
                TermEncoder.Value(json, value, null);
                break;
        }
    }

    private static string RemovedId(Term value, PropertyMetadata property) => value switch
    {
        ReferenceTerm node => node.Id,
        // The wire has no context here, so it becomes its node when the query is written (SPEC section 15).
        ContextTerm context => LinkedContext.Find(context.Name) ?? throw new QueryException($"The context \"{context.Name}\" has no value yet, which Remove needs: set it with LinkedContext.Set."),
        _ => throw new QueryException($"Only existing nodes can be removed from '{property.Label}': name them with Node.Ref."),
    };
}

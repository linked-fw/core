using System.Collections.Immutable;
using System.Linq.Expressions;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Reads and writes whole named graphs, with their record in the graph registry. The type parameter says what kind of graph it is:
/// <see cref="NamedGraph"/>, <see cref="OntologyGraph"/>, <see cref="ShapesGraph"/>, <see cref="ComponentsGraph"/> or <see cref="DraftGraph"/>.
/// The records are read like any shape: <c>NamedGraph.Select(…)</c>.
/// </summary>
public static class Graph
{
    /// <summary>Creates a graph. The Id of the record is the name of the graph.</summary>
    public static CreateGraphQuery Create<T>(Expression<Func<T>> record)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(record);
        var shape = Shapes.Get<T>();
        var data = Translator.Data(record, shape);
        return new(new GraphModel("graph_create", data.Id ?? throw new QueryException("A new graph needs a name: set the Id of its record."), shape)
        {
            Record = data,
        });
    }

    /// <summary>Changes the record of a graph: <c>Update&lt;OntologyGraph&gt;(iri, g =&gt; new OntologyGraph { Version = "2" })</c>. <c>null</c> clears a field.</summary>
    public static UpdateGraphQuery Update<T>(NodeId graph, Expression<Func<T, T>> changes)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(graph);
        ArgumentNullException.ThrowIfNull(changes);
        var shape = Shapes.Get<T>();
        var data = Translator.Data(changes, shape);
        return data.Id is null
            ? new(new GraphModel("graph_patch", Name(graph), shape) { Record = data })
            : throw new QueryException("The changes cannot hold an Id: the graph is named already.");
    }

    /// <summary>Replaces the content of a graph.</summary>
    public static GraphQuery ReplaceContent<T>(NodeId graph, GraphContent content, string? contentHash = null)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(graph);
        ArgumentNullException.ThrowIfNull(content);
        return new(new GraphModel("graph_replace", Name(graph), Shapes.Get<T>()) { Content = content, ContentHash = contentHash });
    }

    /// <summary>Adds triples to a graph and removes others: <c>PatchContent&lt;DraftGraph&gt;(iri).Delete(old).Insert(new)</c>.</summary>
    public static PatchGraphQuery PatchContent<T>(NodeId graph)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(graph);
        return new(new GraphModel("graph_patch", Name(graph), Shapes.Get<T>()));
    }

    /// <summary>Deletes a graph, with its content and its record.</summary>
    public static GraphQuery Drop<T>(NodeId graph)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(graph);
        return new(new GraphModel("graph_drop", Name(graph), Shapes.Get<T>()));
    }

    /// <summary>Reads the triples of one graph.</summary>
    public static TriplesQuery ReadContent<T>(NodeId graph)
        where T : NamedGraph
    {
        ArgumentNullException.ThrowIfNull(graph);
        return new(new TriplesModel { Graphs = GraphNames.Read([graph]), Record = Shapes.Get<T>() });
    }

    private static string Name(NodeId graph) => graph.ToIri(iri => iri);
}

/// <summary>Triples, written out.</summary>
/// <param name="MediaType">The notation.</param>
/// <param name="Text">The triples.</param>
public sealed record GraphContent(string MediaType, string Text)
{
    /// <summary>
    /// Whether the JSON has the text before the notation. It means the same; it is for content that must have the bytes of a
    /// TypeScript program that writes it so.
    /// </summary>
    public bool TextFirst { get; init; }

    /// <summary>Content in Turtle.</summary>
    public static GraphContent Turtle(string text) => new("text/turtle", text);

    /// <summary>Content in N-Triples.</summary>
    public static GraphContent NTriples(string text) => new("application/n-triples", text);
}

/// <summary>What a store has done with a graph.</summary>
/// <param name="Graph">Its name.</param>
/// <param name="Changed">Whether anything was written.</param>
/// <param name="ContentHash">The hash its record has now; null after a drop.</param>
/// <param name="Modified">When it last changed.</param>
public sealed record GraphResult(string Graph, bool Changed, string? ContentHash, DateTimeOffset? Modified);

/// <summary>Writes a graph.</summary>
public class GraphQuery : LinkedQuery<GraphResult>
{
    internal GraphQuery(GraphModel model) => Model = model;

    private protected GraphModel Model { get; }

    internal override ShapeMetadata Route => Model.Shape;

    /// <inheritdoc/>
    public override string ToJson() => GraphEncoder.Write(Model);

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        var answer = await SendAsync(dataset, (d, json, token) => d.GraphQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
        return new GraphResult(
            Read<string>("graph") ?? throw Place.Answer.Field("graph").Wrong("is missing."), Read<bool?>("changed") ?? false, Read<string>("contentHash"), Read<DateTimeOffset?>("modified"));

        T? Read<T>(string name) => (T?)AnswerReader.Read(AnswerReader.Field(answer, name, Place.Answer), typeof(T), Place.Answer.Field(name));
    }

    private protected static GraphModel WithContent(GraphModel model, GraphContent content, string? contentHash)
    {
        ArgumentNullException.ThrowIfNull(content);
        return model with { Content = content, ContentHash = contentHash };
    }
}

/// <summary>Creates a graph.</summary>
public sealed class CreateGraphQuery : GraphQuery
{
    internal CreateGraphQuery(GraphModel model)
        : base(model)
    {
    }

    /// <summary>Gives the graph its content.</summary>
    /// <param name="content">The triples.</param>
    /// <param name="contentHash">A hash of them, to see later whether they changed.</param>
    public CreateGraphQuery WithContent(GraphContent content, string? contentHash = null) => new(WithContent(Model, content, contentHash));
}

/// <summary>Changes the record of a graph, and its content where asked.</summary>
public sealed class UpdateGraphQuery : GraphQuery
{
    internal UpdateGraphQuery(GraphModel model)
        : base(model)
    {
    }

    /// <summary>Replaces the content as well.</summary>
    public UpdateGraphQuery ReplaceContent(GraphContent content, string? contentHash = null) =>
        new(WithContent(Model, content, contentHash) with { Kind = "graph_replace" });

    /// <summary>Adds triples as well.</summary>
    public PatchGraphQuery Insert(GraphContent content) => Patch().Insert(content);

    /// <summary>Removes triples as well.</summary>
    public PatchGraphQuery Delete(GraphContent content) => Patch().Delete(content);

    private PatchGraphQuery Patch() => Model.Kind == "graph_patch"
        ? new(Model)
        : throw new QueryException("The content is replaced already: a query replaces it, or adds and removes triples.");
}

/// <summary>Adds triples to a graph, removes others, or both. They are written in the order given.</summary>
public sealed class PatchGraphQuery : GraphQuery
{
    internal PatchGraphQuery(GraphModel model)
        : base(model)
    {
    }

    /// <summary>Adds triples.</summary>
    public PatchGraphQuery Insert(GraphContent content) => With("insert", content);

    /// <summary>Removes triples.</summary>
    public PatchGraphQuery Delete(GraphContent content) => With("delete", content);

    /// <summary>Gives a hash of the content, to see later whether it changed.</summary>
    public PatchGraphQuery WithContentHash(string contentHash) => new(Model with { ContentHash = contentHash });

    /// <inheritdoc/>
    public override string ToJson() => Model.Patch.IsEmpty
        ? throw new QueryException("A patch needs triples to add or to remove: Insert(…), Delete(…) or both.")
        : base.ToJson();

    private PatchGraphQuery With(string change, GraphContent content)
    {
        ArgumentNullException.ThrowIfNull(content);
        return Model.Patch.Any(p => p.Change == change)
            ? throw new QueryException($"A patch has one text to {change}: put all triples in it.")
            : new(Model with { Patch = Model.Patch.Add((change, content)) });
    }
}

internal sealed record GraphModel(string Kind, string Graph, ShapeMetadata Shape)
{
    public DescriptionTerm? Record { get; init; }

    public GraphContent? Content { get; init; }

    public ImmutableArray<(string Change, GraphContent Content)> Patch { get; init; } = [];

    public string? ContentHash { get; init; }
}

/// <summary>Writes graph queries (SPEC section 17). A record in them is plain JSON, without the tags of a mutation.</summary>
internal static class GraphEncoder
{
    public static string Write(GraphModel model)
    {
        Iris.RequireAbsolute(model.Graph, "A graph name");
        if (Graphs.IsPortable(model.Graph))
        {
            throw new QueryException($"<{model.Graph}> is a name every store has; it can be read, never written.");
        }

        return new JsonWriter().Object(w =>
        {
            w.Key("kind").String(model.Kind).Key("graph").String(model.Graph).Key("recordClass").String(model.Shape.TargetClass!);
            if (model.Record is { } record)
            {
                w.Key("record").Object(x =>
                {
                    foreach (var (label, value) in JavaScriptKeys.InOrder(record.Properties, p => p.Key)
                        .Where(p => p.Value is not NothingTerm { IsExplicit: true }))
                    {
                        x.Key(label);
                        Value(x, value);
                    }
                });
            }

            if (model.Content is { } content)
            {
                w.Key("content");
                Content(w, content);
            }

            if (!model.Patch.IsEmpty)
            {
                w.Key("patch").Object(x =>
                {
                    foreach (var (change, triples) in model.Patch)
                    {
                        x.Key(change);
                        Content(x, triples);
                    }
                });
            }

            if (model.ContentHash is { Length: > 0 } hash)
            {
                w.Key("contentHash").String(hash);
            }
        }).ToString();
    }

    private static void Content(JsonWriter json, GraphContent content) => json.Object(w =>
    {
        if (content.TextFirst)
        {
            w.Key("text").String(content.Text).Key("mediaType").String(content.MediaType);
        }
        else
        {
            w.Key("mediaType").String(content.MediaType).Key("text").String(content.Text);
        }
    });

    private static void Value(JsonWriter json, Term value)
    {
        switch (value)
        {
            case NothingTerm:
                json.Null();
                break;
            case LiteralTerm:
                TermEncoder.Value(json, value, new Frame(Shapes.Root));
                break;
            case DateTerm date:
                json.Date(date.Utc);
                break;
            case ReferenceTerm node:
                json.Object(w => w.Key("id").String(node.Id));
                break;
            case ListTerm list:
                json.Array(list.Items, Value);
                break;
            default:
                throw new QueryException("The record of a graph holds plain values and references: a graph query computes nothing.");
        }
    }
}

using System.Collections.Immutable;
using System.Text.Json;

namespace Linked;

/// <summary>Reads the plain triples of a store, below any shape.</summary>
public static class Triples
{
    /// <summary>The triples of a subject.</summary>
    public static TriplesQuery ForNode(NodeId subject) => new(new TriplesModel { Subject = TriplesModel.Term(subject, "subject") });

    /// <summary>The triples that point at a node.</summary>
    public static TriplesQuery ToNode(NodeId target) => new(new TriplesModel { Target = TriplesModel.Term(target, "object") });

    /// <summary>The triples of a predicate. They are read from the graphs named with <see cref="TriplesQuery.From"/>.</summary>
    public static TriplesQuery WithPredicate(NodeId predicate) => new(new TriplesModel { Predicate = TriplesModel.Term(predicate, "predicate") });

    /// <summary>Which of these nodes occur as objects.</summary>
    public static TermsQuery ToNodes(params NodeId[] targets) => new(new TriplesModel { Targets = TriplesModel.Terms(targets, "objects") });

    /// <summary>Which of these predicates occur.</summary>
    public static TermsQuery WithPredicates(params NodeId[] predicates) =>
        new(new TriplesModel { Predicates = TriplesModel.Terms(predicates, "predicates") });
}

/// <summary>One triple of a store.</summary>
/// <param name="Subject">The IRI of the subject.</param>
/// <param name="Predicate">The IRI of the predicate.</param>
/// <param name="Object">The node it points at, or a literal.</param>
/// <param name="Graph">The named graph it is in; null in the default graph.</param>
public sealed record Triple(string Subject, string Predicate, TripleObject Object, string? Graph);

/// <summary>The object of a triple.</summary>
/// <param name="Value">The IRI of a node, or the text of a literal.</param>
/// <param name="Datatype">The IRI of the datatype of a literal; null for a node.</param>
/// <param name="Language">The language of a literal that has one.</param>
public sealed record TripleObject(string Value, string? Datatype = null, string? Language = null)
{
    /// <summary>Whether it is a node.</summary>
    public bool IsNode => Datatype is null;
}

/// <summary>
/// Reads triples: a list. A read of one node goes to every dataset, because no shape says which has it, and gives the triples of all.
/// </summary>
public sealed class TriplesQuery : LinkedQuery<IReadOnlyList<Triple>>
{
    private readonly TriplesModel _model;

    internal TriplesQuery(TriplesModel model) => _model = model;

    internal override ShapeMetadata? Route => _model.Record;

    internal override IReadOnlyList<string> Features => _model.Features;

    /// <summary>Only those with this predicate.</summary>
    public TriplesQuery WithPredicate(NodeId predicate) => new(_model with { Predicate = TriplesModel.Term(predicate, "predicate") });

    /// <summary>Which of these predicates occur, instead of the triples.</summary>
    public TermsQuery WithPredicates(params NodeId[] predicates) =>
        new(_model with { Predicate = null, Limit = null, Predicates = TriplesModel.Terms(predicates, "predicates") });

    /// <summary>Reads from these named graphs only.</summary>
    public TriplesQuery From(params NodeId[] graphs) => _model.Record is null
        ? new(_model with { Graphs = GraphNames.Read(graphs) })
        : throw new QueryException("This reads one graph, which it names already.");

    /// <summary>Reads at most this many.</summary>
    public TriplesQuery Take(int count) => count > 0
        ? new(_model with { Limit = _model.Limit is { } limit ? Math.Min(limit, count) : count })
        : throw new QueryException($"Triples are read with a limit of at least 1, not {count}.");

    /// <summary>Whether there is any such triple: reads one.</summary>
    public TriplesAskQuery Exists() => new(new(_model with { Limit = 1 }));

    /// <inheritdoc/>
    public override string ToJson() => _model.ToJson();

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        var triples = new List<Triple>();
        foreach (var target in Targets(dataset ?? (Route is null ? null : LinkedStorage.RequireDataset(Route)), Features))
        {
            var answer = await SendAsync(target, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
            triples.AddRange(ListOf(answer, "triples").Select(t => Read(t.Value, t.Place)));
            if (triples.Count >= _model.Limit)
            {
                return triples.GetRange(0, _model.Limit.Value);
            }
        }

        return triples;
    }

    /// <summary>The datasets a read goes to. Each is checked before the first is asked.</summary>
    internal static IReadOnlyList<IDataset> Targets(IDataset? dataset, IReadOnlyList<string> features)
    {
        IReadOnlyList<IDataset> targets = dataset is null ? LinkedStorage.RequireDatasets() : [dataset];
        foreach (var target in targets)
        {
            QueryFeatures.Require(target, features);
        }

        return targets;
    }

    internal static IEnumerable<(JsonElement Value, Place Place)> ListOf(JsonElement answer, string what) => answer.ValueKind == JsonValueKind.Array
        ? AnswerReader.Items(answer, Place.Answer)
        : throw Place.Answer.Wrong($"is {AnswerReader.Kind(answer)}, not a list of {what}.");

    private static Triple Read(JsonElement triple, Place place)
    {
        var (value, at) = Part("object");
        var target = value.ValueKind == JsonValueKind.Object && value.TryGetProperty("value", out var text)
            ? new TripleObject((string?)AnswerReader.Read(text, typeof(string), at) ?? throw at.Wrong("has no value."), Node("datatype", value, at), Text("language", value, at))
            : new TripleObject(AnswerReader.Id(value, at));
        return new(AnswerReader.Id(Part("subject").Value, Part("subject").Place), AnswerReader.Id(Part("predicate").Value, Part("predicate").Place), target, Optional("graph"));

        (JsonElement Value, Place Place) Part(string name) => (AnswerReader.Field(triple, name, place), place.Field(name));

        string? Optional(string name) => Part(name) is { Value.ValueKind: JsonValueKind.Object } part ? AnswerReader.Id(part.Value, part.Place) : null;

        static string Node(string name, JsonElement literal, Place at) => AnswerReader.Id(AnswerReader.Field(literal, name, at), at.Field(name));

        static string? Text(string name, JsonElement literal, Place at) =>
            (string?)AnswerReader.Read(AnswerReader.Field(literal, name, at), typeof(string), at.Field(name));
    }
}

/// <summary>Asks whether there is any triple.</summary>
public sealed class TriplesAskQuery : LinkedQuery<bool>
{
    private readonly TriplesQuery _triples;

    internal TriplesAskQuery(TriplesQuery triples) => _triples = triples;

    internal override ShapeMetadata? Route => _triples.Route;

    /// <inheritdoc/>
    public override string ToJson() => _triples.ToJson();

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken) =>
        await _triples.RunAsync(dataset, cancellationToken).ConfigureAwait(false) is IReadOnlyList<Triple> { Count: > 0 };
}

/// <summary>Reads which of a list of terms occur: their IRIs, in the order they were given.</summary>
public sealed class TermsQuery : LinkedQuery<IReadOnlyList<string>>
{
    private readonly TriplesModel _model;

    internal TermsQuery(TriplesModel model) => _model = model;

    internal override IReadOnlyList<string> Features => _model.Features;

    /// <summary>Only in triples with this predicate.</summary>
    public TermsQuery WithPredicate(NodeId predicate) => _model.Predicates is null
        ? new(_model with { Predicate = TriplesModel.Term(predicate, "predicate") })
        : throw new QueryException("This asks about predicates already.");

    /// <summary>Reads from these named graphs only.</summary>
    public TermsQuery From(params NodeId[] graphs) => new(_model with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => _model.ToJson();

    internal override async Task<object?> RunAsync(IDataset? dataset, CancellationToken cancellationToken)
    {
        var terms = _model.Targets ?? _model.Predicates!.Value;
        var found = new HashSet<string>(StringComparer.Ordinal);
        if (terms.IsEmpty)
        {
            return Array.Empty<string>();
        }

        foreach (var target in TriplesQuery.Targets(dataset, Features))
        {
            var answer = await SendAsync(target, (d, json, token) => d.ReadQueryAsync(json, token), cancellationToken).ConfigureAwait(false);
            found.UnionWith(TriplesQuery.ListOf(answer, "IRIs").Select(t => (string?)AnswerReader.Read(t.Value, typeof(string), t.Place) ?? ""));
            if (terms.All(found.Contains))
            {
                break;
            }
        }

        return terms.Where(found.Contains).ToList();
    }
}

internal sealed record TriplesModel
{
    public string? Subject { get; init; }

    public string? Predicate { get; init; }

    public string? Target { get; init; }

    /// <summary>The predicates asked about; null when the query does not ask about them.</summary>
    public ImmutableArray<string>? Predicates { get; init; }

    /// <summary>The objects asked about; null when the query does not ask about them.</summary>
    public ImmutableArray<string>? Targets { get; init; }

    public ImmutableArray<string> Graphs { get; init; } = [];

    public int? Limit { get; init; }

    /// <summary>The kind of graph that is read, which says where it is.</summary>
    public ShapeMetadata? Record { get; init; }

    public IReadOnlyList<string> Features =>
        AsksForTerms ? [QueryFeatures.TriplesTerms, QueryFeatures.TriplesPattern]
        : Predicate is not null || Target is not null ? [QueryFeatures.Triples, QueryFeatures.TriplesPattern]
        : [QueryFeatures.Triples];

    private bool AsksForTerms => Predicates is not null || Targets is not null;

    public static string Term(NodeId node, string position)
    {
        ArgumentNullException.ThrowIfNull(node);
        return Iris.RequireAbsolute(node.ToIri(iri => iri), $"The {position} of a triple");
    }

    public static ImmutableArray<string> Terms(NodeId[] nodes, string position)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        return [.. nodes.Select(n => Term(n, position)).Distinct(StringComparer.Ordinal)];
    }

    /// <summary>The envelope of SPEC section 16. It carries no version: its transport does.</summary>
    public string ToJson()
    {
        if (Graphs.IsEmpty && Subject is null && Target is null && Targets is null)
        {
            throw new QueryException("Reading by predicate only needs graphs to read: From(…).");
        }

        return new JsonWriter().Object(w =>
        {
            w.Key("kind").String(AsksForTerms ? "triples_terms" : "triples");
            Text("subject", Subject);
            Text("predicate", Predicate);
            Text("object", Target);
            List("predicates", Predicates);
            List("objects", Targets);
            List("graphs", Graphs.IsEmpty ? null : Graphs);
            if (Limit is { } limit)
            {
                w.Key("limit").Number(limit);
            }

            Text("recordClass", Record?.TargetClass);

            void Text(string key, string? value)
            {
                if (value is not null)
                {
                    w.Key(key).String(value);
                }
            }

            void List(string key, ImmutableArray<string>? values)
            {
                if (values is { } terms)
                {
                    w.Key(key).Array(terms, (x, value) => x.String(value));
                }
            }
        }).ToString();
    }
}

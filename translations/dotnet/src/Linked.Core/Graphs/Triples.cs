using System.Collections.Immutable;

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

/// <summary>Reads triples.</summary>
public sealed class TriplesQuery : LinkedQuery
{
    private readonly TriplesModel _model;

    internal TriplesQuery(TriplesModel model) => _model = model;

    /// <summary>Only those with this predicate.</summary>
    public TriplesQuery WithPredicate(NodeId predicate) => new(_model with { Predicate = TriplesModel.Term(predicate, "predicate") });

    /// <summary>Which of these predicates occur, instead of the triples.</summary>
    public TermsQuery WithPredicates(params NodeId[] predicates) =>
        new(_model with { Predicate = null, Limit = null, Predicates = TriplesModel.Terms(predicates, "predicates") });

    /// <summary>Reads from these named graphs only.</summary>
    public TriplesQuery From(params NodeId[] graphs) => _model.RecordClass is null
        ? new(_model with { Graphs = GraphNames.Read(graphs) })
        : throw new QueryException("This reads one graph, which it names already.");

    /// <summary>Reads at most this many.</summary>
    public TriplesQuery Take(int count) => count > 0
        ? new(_model with { Limit = _model.Limit is { } limit ? Math.Min(limit, count) : count })
        : throw new QueryException($"Triples are read with a limit of at least 1, not {count}.");

    /// <summary>Whether there is any such triple: reads one.</summary>
    public TriplesQuery Exists() => new(_model with { Limit = 1 });

    /// <inheritdoc/>
    public override string ToJson() => _model.ToJson();
}

/// <summary>Reads which of a list of terms occur.</summary>
public sealed class TermsQuery : LinkedQuery
{
    private readonly TriplesModel _model;

    internal TermsQuery(TriplesModel model) => _model = model;

    /// <summary>Only in triples with this predicate.</summary>
    public TermsQuery WithPredicate(NodeId predicate) => _model.Predicates is null
        ? new(_model with { Predicate = TriplesModel.Term(predicate, "predicate") })
        : throw new QueryException("This asks about predicates already.");

    /// <summary>Reads from these named graphs only.</summary>
    public TermsQuery From(params NodeId[] graphs) => new(_model with { Graphs = GraphNames.Read(graphs) });

    /// <inheritdoc/>
    public override string ToJson() => _model.ToJson();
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

    public string? RecordClass { get; init; }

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

            Text("recordClass", RecordClass);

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

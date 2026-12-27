using System.Text.Json;
using Linked.Ontologies;

namespace Linked;

/// <summary>How to sync ontologies as graphs.</summary>
public sealed record OntologyGraphSyncOptions
{
    /// <summary>Write every graph, also one that has not changed: for a store whose graphs were changed by others.</summary>
    public bool Force { get; init; }

    /// <summary>
    /// Only these packages. Where all packages share one graph it is written whole or not at all, and this only limits what the
    /// result names.
    /// </summary>
    public IReadOnlyCollection<string>? Packages { get; init; }

    /// <summary>
    /// Also drop the graphs of packages that no assembly has registered. Only when this process knows every package the store should
    /// have: register all assemblies first. No effect together with <see cref="Packages"/>.
    /// </summary>
    public bool DropOrphans { get; init; }

    /// <summary>
    /// For <see cref="LinkedStorage.SyncOntologiesAsync"/>: drop the graph of a package from the default dataset when it no longer
    /// belongs there. True unless said otherwise.
    /// </summary>
    public bool DropMoved { get; init; } = true;

    /// <summary>Where the graphs go; <see cref="GraphTargets.FromVariables"/> unless given.</summary>
    public GraphTargets? Targets { get; init; }

    /// <summary>The ontologies to sync; <see cref="Ontology.All"/> unless given.</summary>
    public IReadOnlyList<Ontology>? Ontologies { get; init; }

    /// <summary>For <see cref="LinkedStorage.SyncOntologiesAsync"/>: the shapes that decide what goes where; <see cref="Shapes.Registry"/> unless given.</summary>
    public ShapeRegistry? Registry { get; init; }
}

/// <summary>What a sync of ontologies as graphs has done.</summary>
public sealed record OntologyGraphSyncResult
{
    /// <summary>Where the graphs go: <see cref="GraphTargets.Package"/> or the IRI of one graph for all.</summary>
    public required string Target { get; init; }

    /// <summary>The packages whose ontologies were written.</summary>
    public IReadOnlyList<string> Written { get; init; } = [];

    /// <summary>The packages whose ontologies were left as they are, as they have not changed or another one could not be read.</summary>
    public IReadOnlyList<string> Unchanged { get; init; } = [];

    /// <summary>The packages whose data could not be read. What the store has of them stays.</summary>
    public IReadOnlyList<string> Unreadable { get; init; } = [];

    /// <summary>The packages whose ontologies were removed, as this process does not have them.</summary>
    public IReadOnlyList<string> Dropped { get; init; } = [];
}

/// <summary>
/// Stores the ontologies of the program as graphs: for each package one, <c>https://linked.cm/pkg/people/graph/ontology</c>, with the
/// triples of its data files. A graph is written only when a file has changed since the last sync, in whichever language that was.
/// </summary>
public static class OntologyGraphSync
{
    /// <summary>The node that says that the ontologies are in the default graph.</summary>
    private const string InDefaultGraph = "https://linked.cm/pkg/core/ontology-sync/default-graph";

    /// <summary>
    /// Stores the ontologies in this dataset: that of the library, and those of every registered assembly
    /// (<see cref="Ontology.Register(System.Reflection.Assembly)"/>) that have <see cref="Ontology.Data"/>.
    /// <see cref="LinkedStorage.SyncOntologiesAsync"/> finds the datasets itself.
    /// </summary>
    /// <remarks>
    /// Each package is one write; it stops at the first failure, and the next sync goes on from there. A package whose files cannot be
    /// read is left out, with a warning. Before the first write, a few triples show whether the store infers from these graphs, and are
    /// removed again.
    /// </remarks>
    /// <exception cref="ShapeException">A catalog is active.</exception>
    /// <exception cref="ArgumentException">All graphs of others are to be dropped and no ontology is registered.</exception>
    /// <exception cref="DatasetException">
    /// The dataset refuses, or has no queries of whole graphs, or the ontologies are to go to the default graph, which no client can write
    /// them to.
    /// </exception>
    public static Task<OntologyGraphSyncResult> SyncOntologiesAsync(
        this IDataset dataset, OntologyGraphSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        options = Checked(options);
        var (readable, unreadable) = OntologyPackage.Read(options.Ontologies!);
        return RunAsync(dataset, options, readable, unreadable, cancellationToken);
    }

    /// <summary>The options with what is not given filled in, once for all datasets.</summary>
    internal static OntologyGraphSyncOptions Checked(OntologyGraphSyncOptions? options)
    {
        ShapeSync.RefuseInCatalog();
        options ??= new OntologyGraphSyncOptions();
        options = options with
        {
            Ontologies = options.Ontologies ?? Ontology.All,
            Registry = options.Registry ?? Shapes.Registry,
            Targets = options.Targets ?? GraphTargets.FromVariables(),
        };
        return options.Targets.Ontologies == GraphTargets.Default
            ? throw new DatasetException(
                "The ontologies cannot go to the default graph: no query replaces the terms of a package there. Give each package a graph of its own " +
                "(LINKED_ONTOLOGY_GRAPH=package), or all one graph, by its IRI.")
            : options.DropOrphans && options.Ontologies.All(o => o.Package == ShapeRegistry.CorePackage)
            ? throw new ArgumentException(
                "No ontologies are registered but that of the library, so this sync would remove every other one from the store. Register yours first: Ontology.Register(typeof(MyOntology).Assembly).", nameof(options))
            : options;
    }

    /// <summary>Syncs these packages, which are not all when others belong to other datasets.</summary>
    internal static async Task<OntologyGraphSyncResult> RunAsync(
        IDataset dataset, OntologyGraphSyncOptions options, IReadOnlyList<OntologyPackage> readable, IReadOnlyList<string> unreadable, CancellationToken cancellationToken)
    {
        var target = options.Targets!.Ontologies;
        try
        {
            var records = await GraphSync<OntologyGraph>.ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false);
            await WarnOfOthersAsync().ConfigureAwait(false);
            return target == GraphTargets.Package
                ? await ToPackagesAsync(records).ConfigureAwait(false)
                : await ToOneGraphAsync(target, records.GetValueOrDefault(target)).ConfigureAwait(false);

            async Task WarnOfOthersAsync()
            {
                var found = records
                    .Where(r => r.Key != target && (r.Value.IsShared || (target != GraphTargets.Package && r.Value.Package is not null && GraphTargets.IsGraphOfOntology(r.Key))))
                    .Select(r => $"<{r.Key}>").ToList();
                if (await HasDefaultGraphAsync(dataset, cancellationToken).ConfigureAwait(false))
                {
                    found.Add("the default graph");
                }

                if (found.Count > 0)
                {
                    Warning.Write(
                        $"Ontologies go to \"{target}\", but {QueryFeatures.NameOf(dataset)} also has some that were synced elsewhere: {string.Join(", ", found)}. " +
                        "They stay as they are; remove them if nothing uses them.");
                }
            }
        }
        catch (GraphQueryException error) when (error.Code == GraphQueryException.Unsupported)
        {
            throw new GraphQueryException(
                error.Code, $"{QueryFeatures.NameOf(dataset)} has no queries of whole graphs, so it cannot hold ontologies. ({error.Message})", error.Graph, error);
        }

        async Task<OntologyGraphSyncResult> ToPackagesAsync(SortedDictionary<string, GraphRecord> records)
        {
            var (written, unchanged) = (new List<string>(), new List<string>());
            foreach (var package in readable.Where(p => IsAsked(p.Name)))
            {
                var graph = OntologyGraph.IriFor(package.Name);
                var record = records.GetValueOrDefault(graph);
                if (!options.Force && record?.Hash == package.Hash)
                {
                    unchanged.Add(package.Name);
                    continue;
                }

                await InferenceTrial.RunAsync(dataset, cancellationToken).ConfigureAwait(false);
                var write = new GraphWrite(graph, package.Name, [GraphWrite.Field("sources", package.Sources)], Content([package]), package.Hash);
                await GraphSync<OntologyGraph>.WriteAsync<NamedGraph>(dataset, write, record is not null, cancellationToken).ConfigureAwait(false);
                written.Add(package.Name);
            }

            var dropped = new SortedSet<string>(StringComparer.Ordinal);
            if (options is { DropOrphans: true, Packages: null })
            {
                var known = options.Ontologies!.Select(o => o.Package).ToHashSet(StringComparer.Ordinal);
                foreach (var (graph, record) in records)
                {
                    if (record is { Package: { } name, IsShared: false } && !known.Contains(name))
                    {
                        await GraphSync<OntologyGraph>.DropAsync(dataset, graph, cancellationToken).ConfigureAwait(false);
                        dropped.Add(name);
                    }
                }
            }

            return Result() with { Written = written, Unchanged = unchanged, Dropped = [.. dropped] };
        }

        async Task<OntologyGraphSyncResult> ToOneGraphAsync(string graph, GraphRecord? record)
        {
            var names = readable.Select(p => p.Name).ToList();
            var asked = names.Where(IsAsked).ToList();
            if (unreadable.Count > 0)
            {
                Warning.Write($"<{graph}> is not written: without the ontologies of {string.Join(", ", unreadable)}, which cannot be read, it would lose their terms.");
                return Result() with { Unchanged = asked };
            }

            var hashes = readable.Select(p => $"{p.Name} {p.Hash}").ToList();
            var hash = OntologyPackage.HashOf(hashes);
            if (!options.Force && record?.Hash == hash)
            {
                return Result() with { Unchanged = asked };
            }

            await InferenceTrial.RunAsync(dataset, cancellationToken).ConfigureAwait(false);
            var write = new GraphWrite(
                graph,
                null,
                [GraphWrite.Field("sources", readable.SelectMany(p => p.Sources, (p, file) => $"{p.Name}/{file}")), GraphWrite.Field("packageHashes", hashes)],
                Content(readable),
                hash);
            await GraphSync<OntologyGraph>.WriteAsync<NamedGraph>(dataset, write, record is not null, cancellationToken).ConfigureAwait(false);
            return Result() with { Written = asked, Dropped = record?.PackagesBeside(names) ?? [] };
        }

        bool IsAsked(string package) => options.Packages?.Contains(package) != false;

        OntologyGraphSyncResult Result() => new() { Target = target, Unreadable = [.. unreadable.Where(IsAsked)] };

        static GraphContent Content(IEnumerable<OntologyPackage> packages) => GraphContent.NTriples(TurtleReader.ToNTriples(packages.SelectMany(p => p.Named)));
    }

    /// <summary>Whether a sync of the TypeScript core has put ontologies in the default graph. It keeps their hash there.</summary>
    private static async Task<bool> HasDefaultGraphAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        var answer = await dataset.ReadQueryAsync(
            $$"""{"v":"{{Wire.Version}}","shape":"https://linked.cm/shape/core/OntologySync","fields":["ontologyHash"]}""", cancellationToken)
            .ConfigureAwait(false);
        return answer.ValueKind == JsonValueKind.Array && answer.EnumerateArray().Any(row =>
            row.ValueKind == JsonValueKind.Object && row.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String && id.ValueEquals(InDefaultGraph));
    }
}

/// <summary>Which dataset gets which ontologies (SPEC section 32).</summary>
internal static class OntologyRouting
{
    private static readonly HashSet<string> OfTerms =
    [
        Rdfs.Class, Rdf.Property, Owl.Namespace + "Class", Owl.Namespace + "Restriction",
        Owl.ObjectProperty, Owl.DatatypeProperty, Owl.Namespace + "AnnotationProperty",
    ];

    /// <summary>
    /// What <see cref="LinkedStorage"/> says now: the default dataset, and those of the shapes that are of the package, are for one of its
    /// classes, or describe classes and properties. Nothing without a default dataset.
    /// </summary>
    public static IReadOnlyDictionary<string, IReadOnlySet<IDataset>> Of(IEnumerable<Ontology> ontologies, ShapeRegistry registry)
    {
        var places = new Dictionary<string, IReadOnlySet<IDataset>>(StringComparer.Ordinal);
        if (LinkedStorage.DefaultDataset is not { } otherwise)
        {
            return places;
        }

        foreach (var package in ontologies.Where(o => o.Data is not null).GroupBy(o => o.Package))
        {
            var users = registry.All.Where(shape => shape.Package == package.Key
                || (shape.TargetClass is { } target && (OfTerms.Contains(target) || package.Any(o => target.StartsWith(o.Namespace, StringComparison.Ordinal)))));
            places[package.Key] = new HashSet<IDataset>(
                users.Select(shape => LinkedStorage.GetDatasetForShapeClass(shape.Type) ?? otherwise).Append(otherwise), ReferenceEqualityComparer.Instance);
        }

        return places;
    }
}

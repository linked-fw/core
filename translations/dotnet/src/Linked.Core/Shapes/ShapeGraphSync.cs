using System.Collections.Immutable;
using Linked.Ontologies;

namespace Linked;

/// <summary>How to sync shapes as graphs.</summary>
public sealed record ShapeGraphSyncOptions
{
    /// <summary>Write every graph, also one that has not changed: for a store whose graphs were changed by others.</summary>
    public bool Force { get; init; }

    /// <summary>
    /// Only these packages. Where all packages share one graph, they are all it is to hold: another package that is in it now is
    /// taken out.
    /// </summary>
    public IReadOnlyCollection<string>? Packages { get; init; }

    /// <summary>
    /// A graph for the shapes that say that an owned node has one owner (<see cref="ShapeTurtle.WriteSingleOwners"/>). They
    /// depend on all shapes of the application, so they belong to it, and not to a package. Not written unless given.
    /// </summary>
    public AppShapeGraph? AppGraph { get; init; }

    /// <summary>
    /// Also drop the graphs of packages that have no shapes in this process. Only when it knows every package the store should
    /// have: register all assemblies first. No effect together with <see cref="Packages"/>.
    /// </summary>
    public bool DropOrphans { get; init; }

    /// <summary>
    /// For <see cref="LinkedStorage.SyncShapeGraphsAsync"/>: drop the graph of a package from the default dataset when its shapes
    /// now belong to another one. True unless said otherwise.
    /// </summary>
    public bool DropMoved { get; init; } = true;

    /// <summary>Where the graphs go; <see cref="GraphTargets.FromVariables"/> unless given.</summary>
    public GraphTargets? Targets { get; init; }

    /// <summary>
    /// The Turtle of a package, for one that ships a file; null for the text <see cref="ShapeTurtle.WritePackage"/> gives. Another
    /// text for the same shapes is another content to a sync.
    /// </summary>
    public Func<string, string?>? TurtleOf { get; init; }

    /// <summary>The shapes to sync; <see cref="Shapes.Registry"/> unless given.</summary>
    public ShapeRegistry? Registry { get; init; }
}

/// <summary>The graph of an application for shapes that belong to no package.</summary>
/// <param name="Graph">Its name.</param>
/// <param name="Package">The name of the application, for the record of the graph.</param>
public sealed record AppShapeGraph(string Graph, string? Package = null);

/// <summary>What a sync of shapes as graphs has done.</summary>
public sealed record ShapeGraphSyncResult
{
    /// <summary>Where the graphs go: <see cref="GraphTargets.Package"/>, <see cref="GraphTargets.Default"/> or the IRI of one graph for all.</summary>
    public required string Target { get; init; }

    /// <summary>The packages whose shapes were written.</summary>
    public IReadOnlyList<string> Written { get; init; } = [];

    /// <summary>The packages whose shapes had not changed.</summary>
    public IReadOnlyList<string> Unchanged { get; init; } = [];

    /// <summary>The packages whose shapes were removed, as this process does not have them.</summary>
    public IReadOnlyList<string> Dropped { get; init; } = [];

    /// <summary>How many shapes were removed from the default graph, as they are in the graph of their package now.</summary>
    public int Cleaned { get; init; }

    /// <summary>Whether the shapes of the application were written; null without a graph for them.</summary>
    public bool? AppGraphWritten { get; init; }

    /// <summary>How many shapes were written to the default graph, one by one; null when they went to graphs.</summary>
    public int? WrittenToDefaultGraph { get; init; }

    /// <summary>Whether the shapes went to the default graph because the store has no queries of whole graphs.</summary>
    public bool IsFallback { get; init; }
}

/// <summary>
/// Stores the shapes of the program as graphs: for each package one, <c>https://linked.cm/pkg/people/graph/shapes</c>, with a hash of
/// the content. A graph is written only when it has changed since the last sync, in whichever language that was.
/// </summary>
public static class ShapeGraphSync
{
    /// <summary>The file a package keeps its shapes in, as the record of its graph names it.</summary>
    private const string Source = "data/shapes.ttl";

    /// <summary>
    /// Stores the shapes in this dataset, whichever they belong to: those of the library, and those of every registered assembly
    /// (<see cref="Shapes.Register"/>). <see cref="LinkedStorage.SyncShapeGraphsAsync"/> finds the datasets itself.
    /// </summary>
    /// <remarks>
    /// Each package is one write; it stops at the first failure, and the next sync goes on from there. A shape that
    /// <see cref="ShapeSync.SyncShapesAsync"/> left in the default graph is then removed from it. A data server does not let a client do
    /// that, and a warning tells what is left. A store without queries of whole graphs gets the shapes in its default graph.
    /// </remarks>
    /// <exception cref="ShapeException">A shape cannot be written, or a catalog is active, or all graphs of others are to be dropped and no shape is registered.</exception>
    /// <exception cref="DatasetException">A name of a graph cannot be used, or the dataset refuses.</exception>
    public static Task<ShapeGraphSyncResult> SyncShapeGraphsAsync(
        this IDataset dataset, ShapeGraphSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        options = Checked(options);
        return RunAsync(dataset, options, new ShapeTexts(options), cancellationToken);
    }

    /// <summary>The options with what is not given filled in, once for all datasets.</summary>
    internal static ShapeGraphSyncOptions Checked(ShapeGraphSyncOptions? options)
    {
        ShapeSync.RefuseInCatalog();
        options ??= new ShapeGraphSyncOptions();
        options = options with { Registry = options.Registry ?? Shapes.Registry, Targets = options.Targets ?? GraphTargets.FromVariables() };
        if (options.AppGraph is { } app)
        {
            GraphTargets.RequireOwn(app.Graph, nameof(options.AppGraph));
        }

        if (options.DropOrphans)
        {
            ShapeSync.RequireOwnShapes(options.Registry!);
        }

        return options;
    }

    internal static async Task<ShapeGraphSyncResult> RunAsync(
        IDataset dataset, ShapeGraphSyncOptions options, ShapeTexts texts, CancellationToken cancellationToken)
    {
        var target = options.Targets!.Shapes;
        var run = new Run(dataset, options, texts, cancellationToken);
        try
        {
            return target switch
            {
                GraphTargets.Package => await run.ToPackagesAsync().ConfigureAwait(false),
                GraphTargets.Default => await run.ToDefaultGraphAsync().ConfigureAwait(false),
                _ => await run.ToOneGraphAsync(target).ConfigureAwait(false),
            };
        }
        catch (GraphQueryException error) when (error.Code == GraphQueryException.Unsupported && !run.HasWritten)
        {
            return await run.OneByOneAsync(target).ConfigureAwait(false) with { IsFallback = true };
        }
    }

    /// <summary>The record of every graph of shapes, by its name.</summary>
    internal static async Task<SortedDictionary<string, GraphRecord>> ReadRecordsAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        var rows = await ShapesGraph.Select(["package", "contentHash", "packageHashes"])
            .ExecAsync(new ShapeSync.Empty(dataset), cancellationToken).ConfigureAwait(false);
        var records = new SortedDictionary<string, GraphRecord>(StringComparer.Ordinal);
        foreach (var row in rows)
        {
            records[row.Id] = new(row.Get<string?>("package"), row.Get<string?>("contentHash"), row.Get<IReadOnlyList<string>>("packageHashes"));
        }

        return records;
    }

    internal static Task DropAsync(IDataset dataset, string graph, CancellationToken cancellationToken) =>
        Graph.Drop<ShapesGraph>(Node.Ref(graph)).ExecAsync(dataset, cancellationToken);

    /// <summary>What the registry of graphs has of a graph of shapes.</summary>
    /// <param name="Package">The package, or the application.</param>
    /// <param name="Hash">The hash of the content.</param>
    /// <param name="PackageHashes">For a graph of several packages: the name and the hash of each.</param>
    internal sealed record GraphRecord(string? Package, string? Hash, IReadOnlyList<string> PackageHashes);

    /// <summary>One sync with one dataset (SPEC section 32).</summary>
    private sealed class Run(IDataset dataset, ShapeGraphSyncOptions options, ShapeTexts texts, CancellationToken cancellationToken)
    {
        private readonly ShapeRegistry _registry = options.Registry!;

        /// <summary>A store that has written a graph has queries of whole graphs, whatever it says later.</summary>
        public bool HasWritten { get; private set; }

        public async Task<ShapeGraphSyncResult> ToPackagesAsync()
        {
            var records = await ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false);
            WarnOfOthers(records.Where(r => r.Value.PackageHashes.Count > 0).Select(r => r.Key));
            var (written, unchanged, dropped) = (new List<string>(), new List<string>(), new List<string>());
            foreach (var name in Packages())
            {
                var isNew = await WriteAsync(ShapesGraph.IriFor(name), texts.Of(name), [Field("package", name), Field("sources", Source)]).ConfigureAwait(false);
                (isNew ? written : unchanged).Add(name);
            }

            bool? app = options.AppGraph is { } own
                ? await WriteAsync(own.Graph, texts.App, own.Package is { } package ? [Field("package", package)] : []).ConfigureAwait(false)
                : null;
            var cleaned = await CleanAsync([.. Packages().SelectMany(_registry.InPackage)]).ConfigureAwait(false);
            if (options is { DropOrphans: true, Packages: null })
            {
                var known = _registry.Packages;
                foreach (var (graph, record) in records)
                {
                    if (record.Package is { } name && record.PackageHashes.Count == 0 && !known.Contains(name) && GraphTargets.IsGraphOfShapes(graph))
                    {
                        await DropAsync(dataset, graph, cancellationToken).ConfigureAwait(false);
                        dropped.Add(name);
                    }
                }
            }

            return new() { Target = GraphTargets.Package, Written = written, Unchanged = unchanged, Dropped = dropped, Cleaned = cleaned, AppGraphWritten = app };

            async Task<bool> WriteAsync(string graph, string text, ImmutableArray<KeyValuePair<string, Term>> fields)
            {
                var hash = ShapeHash.OfGraph(text);
                var record = records.GetValueOrDefault(graph);
                if (!options.Force && record?.Hash == hash)
                {
                    return false;
                }

                // Whose graph it is does not change.
                await SendAsync(record is null ? "graph_create" : "graph_replace", graph, text, hash, record is null ? fields : fields.RemoveAll(f => f.Key == "package"))
                    .ConfigureAwait(false);
                return true;
            }
        }

        public async Task<ShapeGraphSyncResult> ToOneGraphAsync(string graph)
        {
            var records = await ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false);
            var names = Packages().ToList();
            var parts = names.Select(texts.Of).ToList();
            var left = await ShapeSync.ReadHashesAsync(dataset, [.. _registry.Packages.SelectMany(_registry.InPackage)], cancellationToken).ConfigureAwait(false);
            WarnOfOthers(records.Keys.Where(other => other != graph), left.Count(s => s.Value is not null));

            var hashes = names.Zip(parts, (name, text) => $"{name} {ShapeHash.OfGraph(text)}").ToList();
            var hash = ShapeHash.OfParts(hashes, ShapeHash.OfGraph(texts.App));
            var record = records.GetValueOrDefault(graph);
            var result = new ShapeGraphSyncResult { Target = graph, AppGraphWritten = options.AppGraph is null ? null : false };
            if (!options.Force && record?.Hash == hash)
            {
                return result with { Unchanged = names };
            }

            var content = string.Join('\n', parts.Append(texts.App));
            ImmutableArray<KeyValuePair<string, Term>> fields = [Field("sources", [.. names.Select(name => $"{name}/{Source}")]), Field("packageHashes", hashes)];
            await ReplaceOrCreateAsync().ConfigureAwait(false);
            return result with
            {
                Written = names,
                AppGraphWritten = options.AppGraph is null ? null : true,
                Dropped = [.. (record?.PackageHashes ?? []).Select(line => line.Split(' ')[0]).Except(names).Order(StringComparer.Ordinal)],
            };

            async Task ReplaceOrCreateAsync()
            {
                if (record is null)
                {
                    try
                    {
                        await SendAsync("graph_create", graph, content, hash, fields).ConfigureAwait(false);
                        return;
                    }
                    catch (GraphQueryException error) when (error.Code == "graph-exists")
                    {
                        // Another program was first, or the graph has no record.
                    }
                }

                try
                {
                    await SendAsync("graph_replace", graph, content, hash, fields).ConfigureAwait(false);
                }
                catch (GraphQueryException error) when (record is null && error.Code == "graph-not-registered")
                {
                    await DropAsync(dataset, graph, cancellationToken).ConfigureAwait(false);

                    // Without it the shapes would be gone.
                    await SendAsync("graph_create", graph, content, hash, fields, CancellationToken.None).ConfigureAwait(false);
                }
            }
        }

        public async Task<ShapeGraphSyncResult> ToDefaultGraphAsync()
        {
            try
            {
                WarnOfOthers((await ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false)).Keys);
            }
            catch (Exception) when (!cancellationToken.IsCancellationRequested)
            {
                // A store without a registry of graphs has none to warn of. Any other reason fails the sync below.
            }

            return await OneByOneAsync(GraphTargets.Default).ConfigureAwait(false);
        }

        public async Task<ShapeGraphSyncResult> OneByOneAsync(string target)
        {
            var tasks = await dataset.SyncShapesAsync(new() { Force = options.Force, Registry = _registry }, cancellationToken).ConfigureAwait(false);
            return new() { Target = target, WrittenToDefaultGraph = tasks.Count };
        }

        private static KeyValuePair<string, Term> Field(string label, string value) => new(label, new LiteralTerm(value));

        private static KeyValuePair<string, Term> Field(string label, List<string> values) =>
            new(label, new ListTerm([.. values.Select(value => new LiteralTerm(value))]));

        private IEnumerable<string> Packages() => _registry.Packages.Where(name => options.Packages?.Contains(name) != false);

        private async Task SendAsync(
            string kind, string graph, string turtle, string hash, ImmutableArray<KeyValuePair<string, Term>> fields, CancellationToken? token = null)
        {
            var shape = Shapes.Get<ShapesGraph>();
            var query = new GraphQuery(new GraphModel(kind, graph, shape)
            {
                Record = new DescriptionTerm(shape, null, fields),
                Content = GraphContent.Turtle(turtle),
                ContentHash = hash,
            });
            await query.ExecAsync(dataset, token ?? cancellationToken).ConfigureAwait(false);
            HasWritten = true;
        }

        /// <summary>Removes shapes from the default graph that the graphs hold now. Links to them stay, as the shapes do.</summary>
        private async Task<int> CleanAsync(IReadOnlyList<ShapeMetadata> shapes)
        {
            if (shapes.Count == 0)
            {
                return 0;
            }

            var stored = await ShapeSync.ReadHashesAsync(dataset, shapes, cancellationToken).ConfigureAwait(false);

            // One without a hash was written by somebody else.
            var left = stored.Where(s => s.Value is not null).Select(s => s.Key).Order(StringComparer.Ordinal).ToList();
            for (var i = 0; i < left.Count; i++)
            {
                try
                {
                    await NodeShape.Delete(Node.Ref(left[i])).KeepingIncoming().ExecAsync(dataset, cancellationToken).ConfigureAwait(false);
                }
                catch (RemoteDatasetException error) when (ShapeSync.IsKeepIncomingRefused(error))
                {
                    Warning.Write(
                        $"The default graph behind {error.Url} still has {left.Count - i} shapes of an earlier sync, <{left[i]}> first. Their graphs hold them now, " +
                        "but a data server lets no client remove them there: do it at the store itself.");
                    return i;
                }
            }

            return left.Count;
        }

        /// <summary>Tells of shapes that a sync with other <see cref="GraphTargets"/> left. They are never moved.</summary>
        private void WarnOfOthers(IEnumerable<string> graphs, int inDefaultGraph = 0)
        {
            var found = graphs.Select(graph => $"<{graph}>").ToList();
            if (inDefaultGraph > 0)
            {
                found.Add($"{inDefaultGraph} in the default graph");
            }

            if (found.Count > 0)
            {
                Warning.Write(
                    $"Shapes go to \"{options.Targets!.Shapes}\", but {QueryFeatures.NameOf(dataset)} also has some that were synced elsewhere: {string.Join(", ", found)}. " +
                    "They stay as they are; remove them if nothing uses them.");
            }
        }
    }
}

/// <summary>The Turtle of a sync, each written once and only when it is needed.</summary>
internal sealed class ShapeTexts(ShapeGraphSyncOptions options)
{
    private readonly Dictionary<string, Lazy<string>> _packages = new(StringComparer.Ordinal);

    // The shapes of the library are always there, and some of them own something.
    private readonly Lazy<string> _app = new(() => ShapeTurtle.WriteSingleOwners(options.Registry!.Packages.SelectMany(options.Registry.InPackage))!);

    public string App => _app.Value;

    public string Of(string package)
    {
        if (!_packages.TryGetValue(package, out var text))
        {
            _packages.Add(package, text = new(() => options.TurtleOf?.Invoke(package) ?? ShapeTurtle.WritePackage(package, registry: options.Registry)!));
        }

        return text.Value;
    }
}

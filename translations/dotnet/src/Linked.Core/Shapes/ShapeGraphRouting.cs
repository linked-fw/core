namespace Linked;

/// <summary>What a sync of shapes with every dataset they belong to has done.</summary>
public sealed record RoutedShapeGraphSyncResult
{
    /// <summary>The datasets that were synced, in order, with what was done there.</summary>
    public IReadOnlyList<(IDataset Dataset, ShapeGraphSyncResult Result)> Synced { get; init; } = [];

    /// <summary>Graphs dropped from the default dataset, as the shapes of the package belong to another one now.</summary>
    public IReadOnlyList<MisplacedGraph> Dropped { get; init; } = [];

    /// <summary>The same in other datasets. They stay, as another application may use them there.</summary>
    public IReadOnlyList<MisplacedGraph> Leftovers { get; init; } = [];

    /// <summary>The datasets where something failed. The others were synced all the same.</summary>
    public IReadOnlyList<(IDataset Dataset, Exception Error)> Failed { get; init; } = [];

    /// <summary>Throws when something failed.</summary>
    /// <returns>The result itself.</returns>
    /// <exception cref="DatasetException">A dataset failed. The message has every one, and the cause is the first.</exception>
    public RoutedShapeGraphSyncResult ThrowIfFailed() => Failed is [var first, ..]
        ? throw new DatasetException(
            $"The shapes were not synced with {string.Join("; nor with ", Failed.Select(f => $"{QueryFeatures.NameOf(f.Dataset)}: {f.Error.Message}"))}", first.Error)
        : this;
}

/// <summary>A graph of shapes in a dataset that the package no longer belongs to.</summary>
/// <param name="Dataset">The dataset.</param>
/// <param name="Package">The package.</param>
/// <param name="Graph">The name of the graph.</param>
public sealed record MisplacedGraph(IDataset Dataset, string Package, string Graph);

/// <summary>Which dataset gets which shapes (SPEC section 32).</summary>
/// <param name="Packages">For each package the datasets of its shapes, and those of <see cref="NodeShape"/> and <see cref="PropertyShape"/>.</param>
/// <param name="App">The datasets of the shapes that own something, and those of <see cref="NodeShape"/> and <see cref="PropertyShape"/>.</param>
/// <param name="Datasets">Every dataset, in order.</param>
internal sealed record ShapeGraphRouting(
    IReadOnlyDictionary<string, IReadOnlySet<IDataset>> Packages, IReadOnlySet<IDataset> App, IReadOnlyList<IDataset> Datasets)
{
    /// <summary>What <see cref="LinkedStorage"/> says now; null without a default dataset.</summary>
    public static ShapeGraphRouting? Of(ShapeRegistry registry)
    {
        if (LinkedStorage.DefaultDataset is not { } otherwise)
        {
            return null;
        }

        var all = registry.All;
        var describing = DatasetsOf(all.Where(s => s.TargetClass is Ontologies.Shacl.NodeShape or Ontologies.Shacl.PropertyShape));
        var owning = all.Where(s => ShapeData.SingleOwners(s).Count > 0).Select(s => s.Type).ToList();
        return new(
            registry.Packages.ToDictionary(name => name, name => (IReadOnlySet<IDataset>)DatasetsOf(registry.InPackage(name), describing)),
            DatasetsOf(all.Where(s => owning.Exists(owner => owner.IsAssignableFrom(s.Type))), describing),
            LinkedStorage.GetDatasets());

        HashSet<IDataset> DatasetsOf(IEnumerable<ShapeMetadata> shapes, HashSet<IDataset>? more = null) =>
            new(shapes.Select(s => LinkedStorage.GetDatasetForShapeClass(s.Type) ?? otherwise).Concat(more ?? []), ReferenceEqualityComparer.Instance);
    }

    public async Task<RoutedShapeGraphSyncResult> SyncAsync(ShapeGraphSyncOptions options, CancellationToken cancellationToken)
    {
        var texts = new ShapeTexts(options);
        var synced = new List<(IDataset, ShapeGraphSyncResult)>();
        var failed = new List<(IDataset Dataset, Exception)>();
        foreach (var dataset in Datasets)
        {
            var packages = Packages.Where(p => p.Value.Contains(dataset)).Select(p => p.Key).ToList();
            var hasApp = App.Contains(dataset);
            if (packages.Count == 0 && !hasApp)
            {
                continue;
            }

            await TryAsync(dataset, async () => synced.Add((dataset, await ShapeGraphSync.RunAsync(
                dataset,
                options with
                {
                    // Without a list, a dataset with every package may drop the orphans.
                    Packages = options.Packages is { } only ? [.. packages.Intersect(only)] : packages.Count == Packages.Count ? null : packages,
                    AppGraph = hasApp ? options.AppGraph : null,
                },
                texts,
                cancellationToken).ConfigureAwait(false)))).ConfigureAwait(false);
        }

        var (dropped, leftovers) = (new List<MisplacedGraph>(), new List<MisplacedGraph>());
        if (options is { DropMoved: true, Targets.Shapes: GraphTargets.Package })
        {
            foreach (var dataset in Datasets.Where(d => !failed.Exists(f => ReferenceEquals(f.Dataset, d))).ToList())
            {
                await TryAsync(dataset, () => FindMisplacedAsync(dataset, options, dropped, leftovers, cancellationToken)).ConfigureAwait(false);
            }
        }

        if (leftovers.Count > 0)
        {
            Warning.Write(
                $"Graphs of shapes are in a dataset their package no longer belongs to: {string.Join("; ", leftovers.Select(l => $"<{l.Graph}> in {QueryFeatures.NameOf(l.Dataset)}"))}. " +
                "They stay, as another application may use them there; drop them if none does.");
        }

        return new() { Synced = synced, Dropped = dropped, Leftovers = leftovers, Failed = failed };

        async Task TryAsync(IDataset dataset, Func<Task> work)
        {
            try
            {
                await work().ConfigureAwait(false);
            }
            catch (Exception error) when (!cancellationToken.IsCancellationRequested)
            {
                failed.Add((dataset, error));
            }
        }
    }

    private async Task FindMisplacedAsync(
        IDataset dataset, ShapeGraphSyncOptions options, List<MisplacedGraph> dropped, List<MisplacedGraph> leftovers, CancellationToken cancellationToken)
    {
        foreach (var (graph, record) in await ShapeGraphSync.ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false))
        {
            if (record is not { Package: { } name, PackageHashes.Count: 0 }
                || !Packages.TryGetValue(name, out var places) || places.Contains(dataset)
                || graph != ShapesGraph.IriFor(name) || options.Packages?.Contains(name) == false)
            {
                continue;
            }

            // The default dataset is the first.
            if (ReferenceEquals(dataset, Datasets[0]))
            {
                await ShapeGraphSync.DropAsync(dataset, graph, cancellationToken).ConfigureAwait(false);
                dropped.Add(new(dataset, name, graph));
            }
            else
            {
                leftovers.Add(new(dataset, name, graph));
            }
        }
    }
}

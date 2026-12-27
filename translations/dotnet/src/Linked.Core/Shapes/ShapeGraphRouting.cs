namespace Linked;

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

    public Task<RoutedSyncResult<ShapeGraphSyncResult>> SyncAsync(ShapeGraphSyncOptions options, CancellationToken cancellationToken)
    {
        var texts = new ShapeTexts(options);
        return new RoutedSync<ShapesGraph, ShapeGraphSyncResult>(Datasets, Packages, cancellationToken).RunAsync(
            (dataset, packages) => App.Contains(dataset) is var hasApp && !hasApp && packages.Count == 0 ? null : ShapeGraphSync.RunAsync(
                dataset,
                options with
                {
                    // Without a list, a dataset with every package may drop the orphans.
                    Packages = options.Packages is { } only ? [.. packages.Intersect(only)] : packages.Count == Packages.Count ? null : packages,
                    AppGraph = hasApp ? options.AppGraph : null,
                },
                texts,
                cancellationToken),
            options is { DropMoved: true, Targets.Shapes: GraphTargets.Package },
            options.Packages,
            ShapesGraph.IriFor);
    }
}

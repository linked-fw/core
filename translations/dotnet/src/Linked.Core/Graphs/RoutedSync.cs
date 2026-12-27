namespace Linked;

/// <summary>What a sync with every dataset that something belongs to has done.</summary>
/// <typeparam name="TResult">The result for one dataset: <see cref="ShapeGraphSyncResult"/> or <see cref="OntologyGraphSyncResult"/>.</typeparam>
public sealed record RoutedSyncResult<TResult>
{
    /// <summary>The datasets that were synced, in order, with what was done there.</summary>
    public IReadOnlyList<(IDataset Dataset, TResult Result)> Synced { get; init; } = [];

    /// <summary>Graphs dropped from the default dataset, as the package belongs to another one now.</summary>
    public IReadOnlyList<MisplacedGraph> Dropped { get; init; } = [];

    /// <summary>The same in other datasets. They stay, as another application may use them there.</summary>
    public IReadOnlyList<MisplacedGraph> Leftovers { get; init; } = [];

    /// <summary>The datasets where something failed. The others were synced all the same.</summary>
    public IReadOnlyList<(IDataset Dataset, Exception Error)> Failed { get; init; } = [];

    /// <summary>Throws when something failed.</summary>
    /// <returns>The result itself.</returns>
    /// <exception cref="DatasetException">A dataset failed. The message has every one, and the cause is the first.</exception>
    public RoutedSyncResult<TResult> ThrowIfFailed() => Failed is [var first, ..]
        ? throw new DatasetException(
            $"The {(typeof(TResult) == typeof(OntologyGraphSyncResult) ? "ontologies" : "shapes")} were not synced with " +
            string.Join("; nor with ", Failed.Select(f => $"{QueryFeatures.NameOf(f.Dataset)}: {f.Error.Message}")), first.Error)
        : this;
}

/// <summary>A graph of a package in a dataset that the package no longer belongs to.</summary>
/// <param name="Dataset">The dataset.</param>
/// <param name="Package">The package.</param>
/// <param name="Graph">The name of the graph.</param>
public sealed record MisplacedGraph(IDataset Dataset, string Package, string Graph);

/// <summary>A sync with several datasets, one after the other (SPEC section 32).</summary>
/// <typeparam name="TGraph">The kind of graph it writes.</typeparam>
/// <typeparam name="TResult">What it says of one dataset.</typeparam>
/// <param name="datasets">Every dataset, in order.</param>
/// <param name="places">For each package its datasets.</param>
/// <param name="cancellationToken">Ends all of it.</param>
internal sealed class RoutedSync<TGraph, TResult>(
    IReadOnlyList<IDataset> datasets, IReadOnlyDictionary<string, IReadOnlySet<IDataset>> places, CancellationToken cancellationToken)
    where TGraph : NamedGraph
{
    private readonly List<(IDataset, TResult)> _synced = [];
    private readonly List<(IDataset Dataset, Exception)> _failed = [];

    /// <summary>Runs the sync with each dataset, and then looks for graphs a dataset should no longer have.</summary>
    /// <param name="run">Syncs one dataset with its packages; null when it is to have nothing.</param>
    /// <param name="findMisplaced">Whether to look for them.</param>
    /// <param name="only">The packages to look for; all unless given.</param>
    /// <param name="nameOf">The name of the graph of a package.</param>
    public async Task<RoutedSyncResult<TResult>> RunAsync(
        Func<IDataset, IReadOnlyList<string>, Task<TResult>?> run, bool findMisplaced, IReadOnlyCollection<string>? only, Func<string, string> nameOf)
    {
        foreach (var dataset in datasets)
        {
            await TryAsync(dataset, async () =>
            {
                if (run(dataset, [.. places.Where(p => p.Value.Contains(dataset)).Select(p => p.Key)]) is { } sync)
                {
                    _synced.Add((dataset, await sync.ConfigureAwait(false)));
                }
            }).ConfigureAwait(false);
        }

        var (dropped, leftovers) = (new List<MisplacedGraph>(), new List<MisplacedGraph>());
        foreach (var dataset in datasets.Where(d => findMisplaced && !_failed.Exists(f => ReferenceEquals(f.Dataset, d))).ToList())
        {
            await TryAsync(dataset, async () =>
            {
                foreach (var (graph, record) in await GraphSync<TGraph>.ReadRecordsAsync(dataset, cancellationToken).ConfigureAwait(false))
                {
                    if (record is not { Package: { } name, IsShared: false }
                        || !places.TryGetValue(name, out var right) || right.Contains(dataset)
                        || graph != nameOf(name) || only?.Contains(name) == false)
                    {
                        continue;
                    }

                    if (ReferenceEquals(dataset, LinkedStorage.DefaultDataset))
                    {
                        await GraphSync<TGraph>.DropAsync(dataset, graph, cancellationToken).ConfigureAwait(false);
                        dropped.Add(new(dataset, name, graph));
                    }
                    else
                    {
                        leftovers.Add(new(dataset, name, graph));
                    }
                }
            }).ConfigureAwait(false);
        }

        if (leftovers.Count > 0)
        {
            Warning.Write(
                $"Graphs are in a dataset their package no longer belongs to: {string.Join("; ", leftovers.Select(l => $"<{l.Graph}> in {QueryFeatures.NameOf(l.Dataset)}"))}. " +
                "They stay, as another application may use them there; drop them if none does.");
        }

        return new() { Synced = _synced, Dropped = dropped, Leftovers = leftovers, Failed = _failed };
    }

    private async Task TryAsync(IDataset dataset, Func<Task> work)
    {
        try
        {
            await work().ConfigureAwait(false);
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested)
        {
            _failed.Add((dataset, error));
        }
    }
}

using System.Collections.Immutable;

namespace Linked;

/// <summary>
/// Knows which dataset holds which shapes, so that a query needs no address: <c>await Person.Select(p =&gt; p.Name)</c>. Say it
/// once, when the program starts. For the whole process, and safe to use from several threads.
/// </summary>
public static class LinkedStorage
{
    private static readonly object Gate = new();
    private static volatile Routes _routes = new(null, []);

    /// <summary>
    /// Gets what the library warns of: a store without transactions, a rollback that failed, a user whose token cannot be had. Without
    /// one, warnings go to the standard error stream. Give your logger here: <c>LinkedStorage.OnWarning = text =&gt; logger.LogWarning(text)</c>.
    /// </summary>
    public static Action<string>? OnWarning { get; set; }

    /// <summary>Sets the dataset for every shape without one of its own; <c>null</c> for none.</summary>
    /// <remarks>Nothing is sent. To stop at once when a remote store is not there, await its <see cref="IDataset.InitAsync"/>.</remarks>
    public static void SetDefaultDataset(IDataset? dataset)
    {
        lock (Gate)
        {
            _routes = _routes with { Default = dataset };
        }
    }

    /// <summary>
    /// Sets the dataset of these shapes, and of those that derive from them:
    /// <c>SetDatasetForShapes(billing, typeof(Invoice), typeof(Payment))</c>.
    /// </summary>
    /// <exception cref="ShapeException">One of the types is no shape. None is set.</exception>
    public static void SetDatasetForShapes(IDataset dataset, params Type[] shapes)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        ArgumentNullException.ThrowIfNull(shapes);
        foreach (var shape in shapes)
        {
            Shapes.IriOf(shape);
        }

        lock (Gate)
        {
            var pins = _routes.Pins;
            foreach (var shape in shapes)
            {
                var place = pins.FindIndex(p => p.Shape == shape);
                pins = place < 0 ? pins.Add((shape, dataset)) : pins.SetItem(place, (shape, dataset));
            }

            _routes = _routes with { Pins = pins };
        }
    }

    /// <summary>Takes back what <see cref="SetDatasetForShapes"/> said of a shape. What it said of its base shape holds again.</summary>
    public static void UnsetDatasetForShape(Type shape)
    {
        var iri = Shapes.IriOf(shape);
        lock (Gate)
        {
            _routes = _routes with { Pins = _routes.Pins.RemoveAll(p => Shapes.IriOf(p.Shape) == iri) };
        }
    }

    /// <summary>All datasets: the default one first, then the others in the order their shapes were set, each once.</summary>
    public static IReadOnlyList<IDataset> GetDatasets()
    {
        var (first, pins) = _routes;
        return [.. pins.Select(p => p.Dataset).Prepend(first).OfType<IDataset>().Distinct(ReferenceEqualityComparer.Instance).Cast<IDataset>()];
    }

    /// <summary>
    /// The dataset of a shape: its own, else that of the nearest shape it derives from that has one, else the default; null when
    /// there is none.
    /// </summary>
    public static IDataset? GetDatasetForShapeClass(Type shape)
    {
        var iri = Shapes.IriOf(shape);
        var (otherwise, pins) = _routes;
        for (var type = shape; type is not null; type = type.BaseType)
        {
            if (pins.Find(p => p.Shape == type).Dataset is { } dataset)
            {
                return dataset;
            }
        }

        // Another class for the same shape: the IRI is what identifies it.
        return pins.Find(p => Shapes.IriOf(p.Shape) == iri).Dataset ?? otherwise;
    }

    /// <summary>
    /// Stores the shapes of the program as graphs, in every dataset that should have them: those of a package where its shapes belong,
    /// and in the dataset of <see cref="NodeShape"/>. Say first what goes where; without a default dataset nothing is synced. For one
    /// dataset, see <see cref="ShapeGraphSync.SyncShapeGraphsAsync"/>.
    /// </summary>
    /// <returns>
    /// What was done in each. A dataset that fails does not stop the others, so end with
    /// <see cref="RoutedSyncResult{TResult}.ThrowIfFailed"/> or read <see cref="RoutedSyncResult{TResult}.Failed"/>.
    /// </returns>
    /// <exception cref="ShapeException">A catalog is active, or all graphs of others are to be dropped and no shape is registered.</exception>
    /// <exception cref="DatasetException">A name of a graph cannot be used.</exception>
    public static async Task<RoutedSyncResult<ShapeGraphSyncResult>> SyncShapeGraphsAsync(
        ShapeGraphSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        options = ShapeGraphSync.Checked(options);
        return ShapeGraphRouting.Of(options.Registry!) is { } routing
            ? await routing.SyncAsync(options, cancellationToken).ConfigureAwait(false)
            : new();
    }

    /// <summary>
    /// Stores the ontologies of the program as graphs, in every dataset that should have them: the default one, and those where shapes
    /// of the package or for its classes belong. Say first what goes where; without a default dataset nothing is synced. For one
    /// dataset, see <see cref="OntologyGraphSync.SyncOntologiesAsync"/>.
    /// </summary>
    /// <returns>
    /// What was done in each. A dataset that fails does not stop the others, so end with
    /// <see cref="RoutedSyncResult{TResult}.ThrowIfFailed"/> or read <see cref="RoutedSyncResult{TResult}.Failed"/>.
    /// </returns>
    /// <exception cref="ShapeException">A catalog is active.</exception>
    /// <exception cref="ArgumentException">All graphs of others are to be dropped and no ontology is registered.</exception>
    /// <exception cref="DatasetException">A name of a graph cannot be used, or the ontologies are to go to the default graph.</exception>
    public static async Task<RoutedSyncResult<OntologyGraphSyncResult>> SyncOntologiesAsync(
        OntologyGraphSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        options = OntologyGraphSync.Checked(options);
        var (readable, unreadable) = OntologyPackage.Read(options.Ontologies!);
        return await new RoutedSync<OntologyGraph, OntologyGraphSyncResult>(GetDatasets(), OntologyRouting.Of(options.Ontologies!, options.Registry!), cancellationToken).RunAsync(
            (dataset, packages) => packages.Count == 0 ? null : OntologyGraphSync.RunAsync(
                dataset, options, [.. readable.Where(p => packages.Contains(p.Name))], [.. unreadable.Where(packages.Contains)], cancellationToken),
            options is { DropMoved: true, Targets.Ontologies: GraphTargets.Package },
            options.Packages,
            OntologyGraph.IriFor).ConfigureAwait(false);
    }

    /// <summary>
    /// Begins a transaction. Run queries in it with <see cref="LinkedQuery.ExecAsync(LinkedTransaction, CancellationToken)"/>. Nothing
    /// is sent before the first one. Leaving <c>await using</c> without a commit rolls back.
    /// </summary>
    public static LinkedTransaction Begin() => new();

    /// <summary>
    /// Runs a function in a transaction: committed when it returns, rolled back when it throws.
    /// <c>await LinkedStorage.TransactionAsync(async tx =&gt; { await a.ExecAsync(tx); await b.ExecAsync(tx); })</c>.
    /// </summary>
    /// <exception cref="TransactionEndedException">
    /// A query failed and the function returned all the same: everything is rolled back. Or the function failed, and a store gave no clear
    /// answer to a write that may last: the error of the function is the inner one, and <see cref="DatasetException.MayHaveRun"/> is set.
    /// </exception>
    public static async Task<TResult> TransactionAsync<TResult>(Func<LinkedTransaction, Task<TResult>> work, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(work);
        if (LinkedTransaction.Around is { State: TransactionState.Open })
        {
            Warning.Write("TransactionAsync was called inside another one. The two are independent: the inner one lasts when the outer one is rolled back. To make them one, pass the transaction on.");
        }

        var transaction = Begin();
        await using (transaction.ConfigureAwait(false))
        {
            LinkedTransaction.Around = transaction;
            try
            {
                var result = await work(transaction).ConfigureAwait(false);
                if (transaction.State == TransactionState.Open)
                {
                    await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
                }
                else if (transaction.Failure is { } failure)
                {
                    throw new TransactionEndedException($"The transaction {transaction.Result}, and the function returned as if it had not failed.", failure)
                    {
                        MayHaveRun = transaction.IsUnclear,
                    };
                }

                return result;
            }
            catch (Exception error) when (error is not (OperationCanceledException or DatasetException { MayHaveRun: true }))
            {
                await transaction.DisposeAsync().ConfigureAwait(false);
                if (!transaction.IsUnclear)
                {
                    throw;
                }

                // An error of the function says nothing of the write that may last.
                throw new TransactionEndedException($"The function failed: {error.Message} Its transaction {transaction.Result}.", error) { MayHaveRun = true };
            }
        }
    }

    /// <inheritdoc cref="TransactionAsync{TResult}(Func{LinkedTransaction, Task{TResult}}, CancellationToken)"/>
    public static Task TransactionAsync(Func<LinkedTransaction, Task> work, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(work);
        return TransactionAsync(
            async transaction =>
            {
                await work(transaction).ConfigureAwait(false);
                return true;
            },
            cancellationToken);
    }

    internal static IDataset? DefaultDataset => _routes.Default;

    /// <summary>The dataset of a shape, or the default one without a shape.</summary>
    internal static IDataset RequireDataset(ShapeMetadata? shape) =>
        (shape switch { null => _routes.Default, { Catalog: null } => GetDatasetForShapeClass(shape.Type), _ => ByIri(shape) }) ?? throw NoDataset(shape);

    /// <summary>Every dataset, for a read that no shape sends to one of them.</summary>
    internal static IReadOnlyList<IDataset> RequireDatasets() => GetDatasets() is { Count: > 0 } known ? known : throw NoDataset(null);

    /// <summary>The one dataset there is, for a query that must not go to several.</summary>
    internal static IDataset RequireOnlyDataset(string what) => RequireDatasets() is [var only]
        ? only
        : throw new DatasetException($"{what} names no shape, so nothing says which of the {GetDatasets().Count} datasets is meant. Name it: query.ExecAsync(dataset).");

    /// <summary>The dataset of a shape of a catalog. It has no class, so its IRI says it, or that of the nearest shape it extends.</summary>
    private static IDataset? ByIri(ShapeMetadata shape)
    {
        var (otherwise, pins) = _routes;
        for (var at = shape; at is not null; at = at.Parent)
        {
            foreach (var iri in new[] { at.Id, at.Extends })
            {
                if (iri is not null && pins.Find(p => Shapes.IriOf(p.Shape) == iri).Dataset is { } dataset)
                {
                    return dataset;
                }
            }
        }

        return otherwise;
    }

    private static DatasetException NoDataset(ShapeMetadata? shape) => new(
        $"No dataset is set{(shape is null ? "" : " for " + shape.Name)}: call LinkedStorage.SetDefaultDataset(…) when the program starts, or name one: query.ExecAsync(dataset).");

    private sealed record Routes(IDataset? Default, ImmutableList<(Type Shape, IDataset Dataset)> Pins);
}

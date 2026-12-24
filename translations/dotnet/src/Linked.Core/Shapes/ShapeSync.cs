using System.Text.Json;
using Linked.Ontologies;

namespace Linked;

/// <summary>Which shapes a store has that this process does not know, and a sync deletes.</summary>
public enum OrphanScope
{
    /// <summary>None. The only choice when another program may have stored shapes, or not every assembly is registered.</summary>
    None,

    /// <summary>
    /// Those in the namespaces of the shapes that are synced: the shapes this process should know, as it knows others of
    /// their package. Register every shape of each package first.
    /// </summary>
    OwnedNamespaces,

    /// <summary>All of them. Only when this process knows every shape the store should have.</summary>
    All,
}

/// <summary>How to sync shapes.</summary>
public sealed record ShapeSyncOptions
{
    /// <summary>Write every shape, also one that has not changed: for a store whose shapes were changed by others.</summary>
    public bool Force { get; init; }

    /// <summary>What to do with shapes that only the store has. A sync of one shape leaves them alone.</summary>
    public OrphanScope Orphans { get; init; }

    /// <summary>The shapes to sync; <see cref="Shapes.Registry"/> unless given.</summary>
    public ShapeRegistry? Registry { get; init; }
}

/// <summary>One step of a sync: a shape to write, or one to remove.</summary>
public sealed class ShapeSyncTask
{
    private readonly IDataset _dataset;
    private readonly ShapeMetadata? _shape;

    internal ShapeSyncTask(IDataset dataset, string iri, ShapeMetadata? shape) => (_dataset, Iri, _shape) = (dataset, iri, shape);

    /// <summary>The IRI of the shape.</summary>
    public string Iri { get; }

    /// <summary>Whether the shape is removed; otherwise it is written.</summary>
    public bool IsRemoval => _shape is null;

    /// <summary>Runs the step.</summary>
    /// <remarks>
    /// Writing deletes the stored shape and creates it again. Once it is deleted, cancelling no longer has an effect: a
    /// shape is not left half written. After a failure between the two, the next sync writes the shape again.
    /// </remarks>
    /// <exception cref="ShapeException">The path of a property has no form in SHACL. Nothing is sent.</exception>
    public Task RunAsync(CancellationToken cancellationToken = default) => _shape is null
        ? NodeShape.Delete(Node.Ref(Iri)).ExecAsync(_dataset, cancellationToken)
        : ShapeSync.WriteAsync(_dataset, _shape.ToNodeData(), cancellationToken);

    /// <inheritdoc/>
    public override string ToString() => (IsRemoval ? "remove " : "write ") + Iri;
}

/// <summary>
/// Stores the shapes of the program in a dataset, so that tools and validators find them there. A shape is written only when
/// it has changed since the last sync, in whichever language that was.
/// </summary>
/// <remarks>
/// To store the shapes as graphs, which works through a <see cref="RemoteDataset"/> as well, use <see cref="ShapeGraphSync"/>. This one
/// is for a dataset that talks to the store itself: a data server lets no client replace a stored shape. Nothing changes then, and the
/// error says so.
/// </remarks>
public static class ShapeSync
{
    /// <summary>
    /// Stores the shapes that have changed, one after the other: those of the library, and those of every registered
    /// assembly (<see cref="Shapes.Register"/>). It stops at the first failure; to go on, or to show progress, run the steps
    /// of <see cref="PlanShapeSyncAsync"/>.
    /// </summary>
    /// <returns>The steps that were taken; none when nothing had changed.</returns>
    /// <inheritdoc cref="PlanShapeSyncAsync"/>
    public static async Task<IReadOnlyList<ShapeSyncTask>> SyncShapesAsync(
        this IDataset dataset, ShapeSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        var tasks = await dataset.PlanShapeSyncAsync(options, cancellationToken).ConfigureAwait(false);
        foreach (var task in tasks)
        {
            await task.RunAsync(cancellationToken).ConfigureAwait(false);
        }

        return tasks;
    }

    /// <summary>Finds out which shapes have changed, without writing anything.</summary>
    /// <returns>The steps, to run in any order.</returns>
    /// <exception cref="ShapeException">
    /// A shape cannot be stored, or all other shapes are to be removed and no shape is registered. Nothing is written.
    /// </exception>
    public static async Task<IReadOnlyList<ShapeSyncTask>> PlanShapeSyncAsync(
        this IDataset dataset, ShapeSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        RefuseInCatalog();
        options ??= new ShapeSyncOptions();
        var registry = options.Registry ?? Shapes.Registry;
        if (options.Orphans == OrphanScope.All)
        {
            RequireOwnShapes(registry);
        }

        var shapes = registry.All.Where(s => ShapeRegistry.IsBuiltIn(s.Id) || s.Package != ShapeRegistry.CorePackage).ToList();
        var known = shapes.Select(s => s.Id).ToHashSet(StringComparer.Ordinal);
        foreach (var shape in shapes)
        {
            RefuseCollision(shape, known.Contains);
        }

        var stored = options.Force
            ? []
            : await ReadHashesAsync(dataset, shapes, cancellationToken).ConfigureAwait(false);
        var tasks = shapes
            .Where(s => options.Force || stored.GetValueOrDefault(s.Id) != ShapeHash.Of(s))
            .Select(s => new ShapeSyncTask(dataset, s.Id, s))
            .ToList();
        if (options.Orphans == OrphanScope.None)
        {
            return tasks;
        }

        known.UnionWith(shapes.SelectMany(ShapeData.SingleOwners).Select(s => s.Id!));
        var owned = shapes.Where(s => !ShapeRegistry.IsBuiltIn(s.Id)).Select(s => NamespaceOf(s.Id)).ToHashSet(StringComparer.Ordinal);
        var nodes = await NodeShape.Select().From(Graphs.Default).ExecAsync(new Empty(dataset), cancellationToken).ConfigureAwait(false);
        tasks.AddRange(nodes
            .Select(s => s.Id!)
            .Where(iri => !known.Contains(iri) && (options.Orphans == OrphanScope.All || owned.Contains(NamespaceOf(iri))))
            .Select(iri => new ShapeSyncTask(dataset, iri, null)));
        return tasks;
    }

    /// <summary>Stores one shape if it has changed.</summary>
    /// <returns>Whether it was written.</returns>
    /// <exception cref="ShapeException">The shape cannot be stored, or belongs to the library.</exception>
    public static Task<bool> SyncShapeAsync<T>(
        this IDataset dataset, ShapeSyncOptions? options = null, CancellationToken cancellationToken = default)
        where T : Shape => SyncAsync(dataset, Shapes.Get<T>(), options, cancellationToken);

    /// <summary>Stores one shape if it has changed.</summary>
    /// <param name="dataset">Where to.</param>
    /// <param name="iri">The IRI of a registered shape.</param>
    /// <param name="options">How to.</param>
    /// <param name="cancellationToken">Stops the sync.</param>
    /// <returns>Whether it was written.</returns>
    /// <exception cref="ShapeException">No registered shape has the IRI, or it cannot be stored, or belongs to the library.</exception>
    public static async Task<bool> SyncShapeAsync(
        this IDataset dataset, string iri, ShapeSyncOptions? options = null, CancellationToken cancellationToken = default)
    {
        var shape = (options?.Registry ?? Shapes.Registry).Find(iri)
            ?? throw new ShapeException($"No registered shape is <{iri}>. Register its assembly: Shapes.Register(typeof(MyShape).Assembly).");
        return await SyncAsync(dataset, shape, options, cancellationToken).ConfigureAwait(false);
    }

    internal static void RefuseInCatalog()
    {
        if (ShapeCatalog.Current is { } catalog)
        {
            throw new ShapeException($"A sync stores the registered shapes, and cannot run while {catalog} is active.");
        }
    }

    /// <summary>Refuses to remove whatever is not known when nothing is.</summary>
    internal static void RequireOwnShapes(ShapeRegistry registry)
    {
        if (registry.All.All(s => ShapeRegistry.IsBuiltIn(s.Id)))
        {
            throw new ShapeException(
                "No shapes are registered but those of the library, so this sync would remove every other shape from the store. Register yours first: Shapes.Register(typeof(MyShape).Assembly).");
        }
    }

    /// <summary>A data server deletes nothing for a client that asks for the links to stay.</summary>
    internal static bool IsKeepIncomingRefused(RemoteDatasetException error) =>
        error.Status == 400 && error.Message.Contains("keepIncoming", StringComparison.Ordinal);

    internal static async Task WriteAsync(IDataset dataset, NodeData shape, CancellationToken cancellationToken)
    {
        shape.Add("shapeHash", ShapeHash.Of(shape));

        // Made first: what cannot be written must not be deleted either.
        var create = NodeShape.Create(shape);
        create.ToJson();
        cancellationToken.ThrowIfCancellationRequested();
        try
        {
            await NodeShape.Delete(Node.Ref(shape.Id!)).KeepingIncoming().ExecAsync(dataset, cancellationToken).ConfigureAwait(false);
        }
        catch (RemoteDatasetException error) when (IsKeepIncomingRefused(error))
        {
            throw new DatasetException(
                $"The data server at {error.Url} does not let a client replace a stored shape: the links to it would have to stay. Nothing has changed. " +
                "Store the shapes as graphs with SyncShapeGraphsAsync or, when the store has none, use a dataset that talks to the store itself.", error);
        }

        await create.ExecAsync(dataset, CancellationToken.None).ConfigureAwait(false);
    }

    private static async Task<bool> SyncAsync(
        IDataset dataset, ShapeMetadata shape, ShapeSyncOptions? options, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(dataset);
        RefuseInCatalog();
        if (shape.Package == ShapeRegistry.CorePackage)
        {
            throw new ShapeException($"<{shape.Id}> belongs to the library. Its shapes are stored by SyncShapesAsync, with all others.");
        }

        var registry = options?.Registry ?? Shapes.Registry;
        RefuseCollision(shape, iri => registry.Find(iri) is not null);
        if (options is not { Force: true })
        {
            var stored = await ReadHashesAsync(dataset, [shape], cancellationToken).ConfigureAwait(false);
            if (stored.GetValueOrDefault(shape.Id) == ShapeHash.Of(shape))
            {
                return false;
            }
        }

        await WriteAsync(dataset, shape.ToNodeData(), cancellationToken).ConfigureAwait(false);
        return true;
    }

    internal static async Task<Dictionary<string, string?>> ReadHashesAsync(
        IDataset dataset, IReadOnlyList<ShapeMetadata> shapes, CancellationToken cancellationToken)
    {
        var rows = await NodeShape.Select(["shapeHash"])
            .ForAll(shapes.Select(s => (NodeId)Node.Ref(s.Id)))
            .From(Graphs.Default)
            .ExecAsync(new Empty(dataset), cancellationToken).ConfigureAwait(false);
        var hashes = new Dictionary<string, string?>(StringComparer.Ordinal);
        foreach (var row in rows)
        {
            hashes[row.Id] = row.Get<string?>("shapeHash") ?? hashes.GetValueOrDefault(row.Id);
        }

        return hashes;
    }

    /// <summary>A shape somebody declared would be deleted and written together with the shape it seems to be generated from.</summary>
    private static void RefuseCollision(ShapeMetadata shape, Func<string, bool> isKnown)
    {
        foreach (var generated in ShapeData.SingleOwners(shape))
        {
            if (isKnown(generated.Id!))
            {
                throw new ShapeException(
                    $"<{generated.Id}> is a shape you declare, and also the one a sync makes for <{shape.Id}>. Give yours another Name.");
            }
        }
    }

    private static string NamespaceOf(string iri) => iri[..(Math.Max(iri.LastIndexOf('/'), iri.LastIndexOf('#')) + 1)] is { Length: > 0 } ns ? ns : iri;

    /// <summary>A store that answers nothing has no shapes yet.</summary>
    internal sealed class Empty(IDataset dataset) : IDataset
    {
        public IReadOnlyCollection<string> Supports => dataset.Supports;

        public override string ToString() => QueryFeatures.NameOf(dataset);

        public async Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default) =>
            await dataset.ReadQueryAsync(query, cancellationToken).ConfigureAwait(false) is { ValueKind: not (JsonValueKind.Null or JsonValueKind.Undefined) } answer
                ? answer
                : JsonSerializer.SerializeToElement(Array.Empty<object>());

        public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => dataset.CreateQueryAsync(query, cancellationToken);

        public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) => dataset.UpdateQueryAsync(query, cancellationToken);

        public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => dataset.DeleteQueryAsync(query, cancellationToken);
    }
}

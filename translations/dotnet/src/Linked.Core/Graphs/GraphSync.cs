using System.Collections.Immutable;

namespace Linked;

/// <summary>What the registry of graphs has of a graph that a sync wrote.</summary>
/// <param name="Package">The package, or the application.</param>
/// <param name="Hash">The hash of the content.</param>
/// <param name="PackageHashes">For a graph of several packages: the name and the hash of each.</param>
internal sealed record GraphRecord(string? Package, string? Hash, IReadOnlyList<string> PackageHashes)
{
    /// <summary>Whether it holds several packages.</summary>
    public bool IsShared => PackageHashes.Count > 0;

    /// <summary>The packages of such a graph that are not among these.</summary>
    public IReadOnlyList<string> PackagesBeside(IEnumerable<string> names) =>
        [.. PackageHashes.Select(line => line.Split(' ')[0]).Except(names).Order(StringComparer.Ordinal)];
}

/// <summary>What the syncs of shapes and of ontologies as whole graphs have in common (SPEC sections 31 and 32).</summary>
/// <typeparam name="T">The kind of graph.</typeparam>
internal static class GraphSync<T>
    where T : NamedGraph
{
    /// <summary>The record of every graph of this kind, by its name.</summary>
    public static async Task<SortedDictionary<string, GraphRecord>> ReadRecordsAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        var rows = await Linked<T>.Select(["package", "contentHash", "packageHashes"])
            .ExecAsync(new ShapeSync.Empty(dataset), cancellationToken).ConfigureAwait(false);
        var records = new SortedDictionary<string, GraphRecord>(StringComparer.Ordinal);
        foreach (var row in rows)
        {
            records[row.Id] = new(
                row.Get<string?>("package"),
                row.Get<string?>("contentHash"),
                [.. row.Get<IReadOnlyList<string>>("packageHashes").Order(StringComparer.Ordinal)]);
        }

        return records;
    }

    public static Task DropAsync(IDataset dataset, string graph, CancellationToken cancellationToken) =>
        Graph.Drop<T>(Node.Ref(graph)).ExecAsync(dataset, cancellationToken);

    public static Task SendAsync(IDataset dataset, GraphWrite write, bool isNew, CancellationToken cancellationToken)
    {
        // Whose graph it is does not change.
        var shape = Shapes.Get<T>();
        return new GraphQuery(new GraphModel(isNew ? "graph_create" : "graph_replace", write.Graph, shape)
        {
            Record = new DescriptionTerm(shape, null, isNew && write.Package is { } package ? write.Fields.Insert(0, GraphWrite.Field("package", package)) : write.Fields),
            Content = write.Content,
            ContentHash = write.Hash,
        }).ExecAsync(dataset, cancellationToken);
    }

    /// <summary>Writes a graph that belongs to the sync, whatever it holds now, and whether or not the registry has it.</summary>
    /// <typeparam name="TFound">As what a graph is dropped that the registry does not have; it is part of the JSON.</typeparam>
    public static async Task WriteAsync<TFound>(IDataset dataset, GraphWrite write, bool hasRecord, CancellationToken cancellationToken)
        where TFound : NamedGraph
    {
        if (!hasRecord)
        {
            try
            {
                await SendAsync(dataset, write, isNew: true, cancellationToken).ConfigureAwait(false);
                return;
            }
            catch (GraphQueryException error) when (error.Code == "graph-exists")
            {
                // Another program was first, or the graph has no record.
            }
        }

        try
        {
            await SendAsync(dataset, write, isNew: false, cancellationToken).ConfigureAwait(false);
        }
        catch (GraphQueryException error) when (!hasRecord && error.Code == "graph-not-registered")
        {
            await GraphSync<TFound>.DropAsync(dataset, write.Graph, cancellationToken).ConfigureAwait(false);

            // Without it the content would be gone.
            await SendAsync(dataset, write, isNew: true, CancellationToken.None).ConfigureAwait(false);
        }
    }
}

/// <summary>A graph as a sync writes it.</summary>
/// <param name="Graph">Its name.</param>
/// <param name="Package">Whose it is; null for a graph of several packages.</param>
/// <param name="Fields">The rest of its record.</param>
/// <param name="Content">The triples.</param>
/// <param name="Hash">What the next sync compares.</param>
internal sealed record GraphWrite(string Graph, string? Package, ImmutableArray<KeyValuePair<string, Term>> Fields, GraphContent Content, string Hash)
{
    public static KeyValuePair<string, Term> Field(string label, string value) => new(label, new LiteralTerm(value));

    public static KeyValuePair<string, Term> Field(string label, IEnumerable<string> values) =>
        new(label, new ListTerm([.. values.Select(value => new LiteralTerm(value))]));
}

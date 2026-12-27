using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Linked.Ontologies;

namespace Linked;

/// <summary>
/// Tries whether a store finds the instances of a subclass when a graph of the registry says that it is one. Only then do the graphs
/// of ontologies do what they are for: <c>Animal.Select()</c> finds the birds. The outcome changes no write; it warns.
/// </summary>
internal static partial class InferenceTrial
{
    private const string Package = "@_linked/inference-probe";
    private const string Advice =
        "The ontologies are stored all the same. Until the store infers from the graphs of its registry, a query for a class misses the instances of its subclasses.";

    private static readonly ConditionalWeakTable<IDataset, State> Known = [];
    private static readonly TimeSpan Longest = TimeSpan.FromMinutes(5);

    /// <summary>Tries a store, once for each program, and warns when it does not infer.</summary>
    /// <exception cref="GraphQueryException">The store has no queries of whole graphs.</exception>
    public static async Task RunAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        var state = Known.GetOrCreateValue(dataset);
        if (state.IsTried)
        {
            return;
        }

        string? problem;
        try
        {
            problem = await TryAsync(dataset, cancellationToken).ConfigureAwait(false) ? null : "does not infer from the graphs of its registry which nodes are of which class";
            state.IsTried = true;
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested && error is not GraphQueryException { Code: GraphQueryException.Unsupported })
        {
            problem = $"could not be asked what it infers from ({error.Message})";
        }

        if (problem is not null && !state.HasWarned)
        {
            state.HasWarned = true;
            Warning.Write($"{QueryFeatures.NameOf(dataset)} {problem}. {Advice}");
        }
    }

    private static async Task<bool> TryAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        await RemoveLeftAsync(dataset, cancellationToken).ConfigureAwait(false);
        var token = RandomNumberGenerator.GetString("abcdefghijklmnopqrstuvwxyz0123456789", 20);
        var root = (dataset.DataRoot is { Length: > 0 } own ? own : Environment.GetEnvironmentVariable("DATA_ROOT") is { Length: > 0 } given ? given : "https://linked.cm").Trim().TrimEnd('/');
        var classes = $"{root}/graph/import/linked-inference-probe-{token}";
        var instances = classes + "-data";
        var name = NameOf(token);
        var isAxiomAdded = false;
        try
        {
            // The instances are in a graph that does not count for inference: they must be found through the other one.
            await CreateAsync(instances, [new("package", new LiteralTerm(Package)), new("feedsHierarchy", new LiteralTerm(false))],
                $"<{name}/named> <{Rdf.type}> <{name}/Named> .\n<{name}/default> <{Rdf.type}> <{name}/Default> .\n").ConfigureAwait(false);
            await CreateAsync(classes, [new("package", new LiteralTerm(Package))], $"<{name}/Named> <{Rdfs.subClassOf}> <{Sd.NamedGraph}> .\n").ConfigureAwait(false);
            if (await IsFoundAsync("named").ConfigureAwait(false))
            {
                return true;
            }

            // A store may infer from its default graph alone. That is not enough either, and core asks.
            try
            {
                isAxiomAdded = true;
                await ChangeAxiomAsync(dataset, token, "@add", cancellationToken).ConfigureAwait(false);
            }
            catch (Exception error) when (!DatasetException.MayBeStored(error))
            {
                // Refused, so there is nothing to take back, and what follows removes the graphs.
                isAxiomAdded = false;
                throw;
            }

            await IsFoundAsync("default").ConfigureAwait(false);
            return false;
        }
        finally
        {
            await CleanAsync().ConfigureAwait(false);
        }

        Task CreateAsync(string graph, IEnumerable<KeyValuePair<string, Term>> record, string content)
        {
            var shape = Shapes.Get<OntologyGraph>();
            return new GraphQuery(new GraphModel("graph_create", graph, shape) { Record = new DescriptionTerm(shape, null, [.. record]), Content = GraphContent.NTriples(content) })
                .ExecAsync(dataset, cancellationToken);
        }

        Task<bool> IsFoundAsync(string instance) => NamedGraph.Select().For($"{name}/{instance}").From(instances).Exists().ExecAsync(dataset, cancellationToken);

        async Task CleanAsync()
        {
            // While the axiom is there, the graphs stay too: by them the next trial finds it.
            if (!isAxiomAdded || await IsDoneAsync(() => ChangeAxiomAsync(dataset, token, "@remove", CancellationToken.None)).ConfigureAwait(false))
            {
                await IsDoneAsync(() => GraphSync<OntologyGraph>.DropAsync(dataset, classes, CancellationToken.None)).ConfigureAwait(false);
                await IsDoneAsync(() => GraphSync<OntologyGraph>.DropAsync(dataset, instances, CancellationToken.None)).ConfigureAwait(false);
            }
        }

        static async Task<bool> IsDoneAsync(Func<Task> work)
        {
            try
            {
                await work().ConfigureAwait(false);
                return true;
            }
            catch (Exception)
            {
                // What the trial found counts, or why it failed.
                return false;
            }
        }
    }

    /// <summary>Removes what trials left that were ended half-way.</summary>
    private static async Task RemoveLeftAsync(IDataset dataset, CancellationToken cancellationToken)
    {
        try
        {
            foreach (var row in await OntologyGraph.Select(["package", "modified"]).ExecAsync(new ShapeSync.Empty(dataset), cancellationToken).ConfigureAwait(false))
            {
                if (row.Get<string?>("package") == Package && TrialGraph().Match(row.Id) is { Success: true } graph
                    && (row.Get<DateTimeOffset?>("modified") is not { } modified || DateTimeOffset.UtcNow - modified >= Longest))
                {
                    await ChangeAxiomAsync(dataset, graph.Groups[1].Value, "@remove", cancellationToken).ConfigureAwait(false);
                    await GraphSync<OntologyGraph>.DropAsync(dataset, row.Id, cancellationToken).ConfigureAwait(false);
                }
            }
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            // The next one tries again.
        }
    }

    /// <summary>Says in the default graph that a class is a subclass, or no longer. It has no type, so a store answers nothing of use.</summary>
    private static Task<JsonElement> ChangeAxiomAsync(IDataset dataset, string token, string change, CancellationToken cancellationToken)
    {
        var node = change == "@add" ? $$"""{"@id":"{{Sd.NamedGraph}}"}""" : $"\"{Sd.NamedGraph}\"";
        return dataset.UpdateQueryAsync(
            $$$"""{"v":"{{{Wire.Version}}}","op":"update","shape":"https://linked.cm/shape/core/ClassAxioms","mode":"for","data":{"subClassOf":{"{{{change}}}":[{{{node}}}]}},"targetId":"{{{NameOf(token)}}}/Default"}""",
            cancellationToken);
    }

    private static string NameOf(string token) => $"{LinkedCore.Namespace}inferenceProbe/{token}";

    [GeneratedRegex(@"/graph/import/linked-inference-probe-([a-z0-9]+)(?:-data)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex TrialGraph();

    private sealed class State
    {
        public bool IsTried { get; set; }

        public bool HasWarned { get; set; }
    }
}

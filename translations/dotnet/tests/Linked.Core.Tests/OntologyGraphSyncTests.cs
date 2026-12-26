using System.Text.Json;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;
using People.Ontologies;

namespace Linked.Tests;

/// <summary>What the cases of the contract leave open about the sync of ontologies, and about reading Turtle.</summary>
[Collection(ProcessCollection.Name)]
public sealed class OntologyGraphSyncTests : IDisposable
{
    private const string Birds = "<urn:Finch> <http://www.w3.org/2000/01/rdf-schema#subClassOf> <urn:Bird> .\n";

    private readonly Warnings _warnings = new();
    private readonly Recorder _store = new();

    public void Dispose() => _warnings.Dispose();

    [Fact]
    public async Task The_data_of_a_class_is_read_from_its_assembly()
    {
        Ontology.Register(typeof(Billing).Assembly);
        var result = await _store.SyncOntologiesAsync(new() { Ontologies = [.. Ontology.All.Where(o => o.Package is "@_linked/core" or "people")] });
        Assert.Equal(["@_linked/core", "people"], result.Written);
        Assert.Empty(_warnings.Texts);

        var written = _store.Sent.Where(q => q.Contains("/graph/ontology\"", StringComparison.Ordinal)).Select(q => JsonSerializer.Deserialize<JsonElement>(q)).ToList();
        Assert.Contains("<https://example.org/billing#CreditNote> <http://www.w3.org/2000/01/rdf-schema#subClassOf> <https://example.org/billing#Invoice> .\n", Text(written[1]), StringComparison.Ordinal);
        Assert.Equal("data/billing.ttl", Assert.Single(written[1].GetProperty("record").GetProperty("sources").EnumerateArray()).GetString());
        var core = await File.ReadAllTextAsync(Path.Combine(ContractFiles.Root, "data", "core.ttl"));
        Assert.Equal(new OntologyPackage("@_linked/core", [("core.ttl", core)]).Hash, written[0].GetProperty("contentHash").GetString());

        static string Text(JsonElement query) => query.GetProperty("content").GetProperty("text").GetString()!;
    }

    [Fact]
    public async Task A_file_that_is_not_there_is_named_with_what_to_do()
    {
        var result = await _store.SyncOntologiesAsync(new() { Ontologies = [new("lost", "urn:lost:") { Package = "lost", Data = ["data/lost.ttl"], Assembly = typeof(Billing).Assembly }] });
        Assert.Equal(["lost"], result.Unreadable);
        Assert.Contains("""<EmbeddedResource Include="data/lost.ttl" />""", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        Assert.DoesNotContain(_store.Sent, q => q.Contains("graph_", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_file_beside_the_program_does_too()
    {
        var file = Path.Combine(AppContext.BaseDirectory, "beside.ttl");
        await File.WriteAllTextAsync(file, Birds);
        try
        {
            Assert.Equal(["birds"], (await _store.SyncOntologiesAsync(Options(null))).Written);
        }
        finally
        {
            File.Delete(file);
        }

        // Bytes that are no text are not guessed at: the store would get other words.
        await File.WriteAllBytesAsync(file, [.. "<urn:a> <urn:b> \""u8, 0xE9, .. "\" ."u8]);
        try
        {
            Assert.Equal(["birds"], (await _store.SyncOntologiesAsync(Options(null))).Unreadable);
        }
        finally
        {
            File.Delete(file);
        }
    }

    [Fact]
    public async Task What_cannot_be_meant_is_refused_before_anything_is_sent()
    {
        var error = await Assert.ThrowsAsync<DatasetException>(() => _store.SyncOntologiesAsync(Options(Birds) with { Targets = new(ontologies: GraphTargets.Default) }));
        Assert.Contains("LINKED_ONTOLOGY_GRAPH=package", error.Message, StringComparison.Ordinal);

        // Nothing is known, so every graph of another program would be an orphan.
        await Assert.ThrowsAsync<ArgumentException>(() => _store.SyncOntologiesAsync(new() { Ontologies = [], DropOrphans = true }));
        await Assert.ThrowsAsync<ArgumentException>(() => LinkedStorage.SyncOntologiesAsync(new() { Ontologies = [], DropOrphans = true }));
        Assert.Empty(_store.Sent);
    }

    [Fact]
    public async Task A_trial_that_fails_is_tried_again_and_warned_of_once()
    {
        _store.FailsOn = "/named";
        await _store.SyncOntologiesAsync(Options(Birds));
        await _store.SyncOntologiesAsync(Options(Birds));
        Assert.Equal(2, _store.Sent.Count(q => q.Contains("feedsHierarchy", StringComparison.Ordinal)));
        Assert.Equal(4, _store.Sent.Count(q => q.Contains("graph_drop", StringComparison.Ordinal)));
        Assert.Contains("out of order", Assert.Single(_warnings.Texts), StringComparison.Ordinal);

        _store.FailsOn = null;
        await _store.SyncOntologiesAsync(Options(Birds));
        await _store.SyncOntologiesAsync(Options(Birds));
        Assert.Equal(3, _store.Sent.Count(q => q.Contains("feedsHierarchy", StringComparison.Ordinal)));
    }

    [Fact]
    public async Task A_trial_whose_axiom_stays_leaves_its_graphs_so_that_it_is_found()
    {
        _store.Infers = false;
        _store.FailsOn = "@remove";
        Assert.Equal(["birds"], (await _store.SyncOntologiesAsync(Options(Birds))).Written);
        Assert.DoesNotContain(_store.Sent, q => q.Contains("graph_drop", StringComparison.Ordinal));
        Assert.Contains("does not infer", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(false, 2)]
    [InlineData(true, 0)]
    public async Task A_trial_whose_axiom_is_refused_removes_its_graphs(bool mayHaveRun, int removed)
    {
        // Only with an unknown outcome is there something to take back, which fails here as well.
        _store.Infers = false;
        _store.FailsOn = "ClassAxioms";
        _store.Failure = new DatasetException("out of order") { MayHaveRun = mayHaveRun };
        Assert.Equal(["birds"], (await _store.SyncOntologiesAsync(Options(Birds))).Written);
        Assert.Equal(removed, _store.Sent.Count(q => q.Contains("graph_drop", StringComparison.Ordinal)));
        Assert.Equal(mayHaveRun, _store.Sent.Any(q => q.Contains("ClassAxioms", StringComparison.Ordinal) && q.Contains("@remove", StringComparison.Ordinal)));
        Assert.Contains("could not be asked", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_sync_that_is_cancelled_removes_its_trial_and_writes_nothing()
    {
        using var stop = new CancellationTokenSource();
        _store.OnQuery = query =>
        {
            if (query.Contains("/named\"", StringComparison.Ordinal))
            {
                stop.Cancel();
            }
        };
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => _store.SyncOntologiesAsync(Options(Birds), stop.Token));
        Assert.Equal(2, _store.Sent.Count(q => q.Contains("graph_drop", StringComparison.Ordinal)));
        Assert.DoesNotContain(_store.Sent, q => q.Contains("/pkg/birds/", StringComparison.Ordinal));
        Assert.Empty(_warnings.Texts);
    }

    [Theory]
    [InlineData("<https://example.org> <http://É.example:80/%7e/../é> \"x\" .")]
    [InlineData("<urn:a> <urn:b> \"\\u0001 é 😀\"@en-gb .")]
    public void An_IRI_and_a_text_are_kept_as_they_are_written(string line) => Assert.Equal(line + "\n", Read(line));

    [Theory]
    [InlineData("<Bird> a <urn:x> .", "has no @base")]
    [InlineData("@base <urn:a> . <Bird> a <urn:x> .", "has no folders")]
    [InlineData("<urn:a> a <urn:b>", "line 1: \".\" is expected, and not the end of the text")]
    [InlineData("\n\n<urn:a> a ex:b .", "line 3: the prefix \"ex:\" is not declared")]
    [InlineData("<< <urn:a> a <urn:b> >> a <urn:c> .", "an IRI")]
    public void What_it_does_not_know_is_refused(string text, string message) =>
        Assert.Contains(message, Assert.Throws<FormatException>(() => Read(text)).Message, StringComparison.Ordinal);

    [Theory]
    [InlineData("[ a ")]
    [InlineData("( ")]
    public void Brackets_without_an_end_do_not_end_the_program(string bracket) =>
        Assert.Contains("nested", Assert.Throws<FormatException>(() => Read("<urn:a> a " + string.Concat(Enumerable.Repeat(bracket, 200_000)))).Message, StringComparison.Ordinal);

    [Fact]
    public void A_large_file_is_read_in_a_time_that_grows_with_it()
    {
        var text = "@prefix ex: <https://example.org/> .\n" + string.Concat(Enumerable.Range(0, 100_000).Select(i => $"ex:c{i} a ex:Class ; ex:label \"Class {i}\"@en, 'x' ; ex:p [ ex:n {i} ] .\n"));
        var watch = System.Diagnostics.Stopwatch.StartNew();
        Assert.Equal(500_000, Read(text).Count(c => c == '\n'));
        Assert.True(watch.Elapsed < TimeSpan.FromSeconds(20), watch.Elapsed.ToString());
    }

    private static string Read(string text) => TurtleReader.ToNTriples([("birds.ttl", text)]);

    private static OntologyGraphSyncOptions Options(string? text) => new()
    {
        Targets = new(),
        Ontologies = [new("birds", "urn:birds:") { Package = "birds", Data = ["beside.ttl"], ReadData = text is null ? null : _ => text }],
    };

    private sealed class Recorder : TestDataset
    {
        public List<string> Sent { get; } = [];

        public string? FailsOn { get; set; }

        public Exception Failure { get; set; } = new IOException("out of order");

        public bool Infers { get; set; } = true;

        public Action<string>? OnQuery { get; set; }

        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
        {
            Sent.Add(query);
            OnQuery?.Invoke(query);
            cancellationToken.ThrowIfCancellationRequested();
            return FailsOn is { } text && query.Contains(text, StringComparison.Ordinal) && !query.Contains("graph_", StringComparison.Ordinal)
                ? Task.FromException<JsonElement>(Failure)
                : Task.FromResult(Json(query.Contains("\"ask\"", StringComparison.Ordinal) ? Infers ? "true" : "false" : method == "graphQuery" ? """{"graph":"urn:g","changed":true}""" : "[]"));
        }
    }
}

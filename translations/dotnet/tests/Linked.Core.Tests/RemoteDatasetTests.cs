using System.Globalization;
using System.Text.Json;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What the cases of the contract do not say about a data server, and the file of datasets.</summary>
[Collection(ProcessCollection.Name)]
public sealed class RemoteDatasetTests : IDisposable
{
    private const string Secret = "secret-1";
    private const string Moa = """[{"id":"urn:moa","name":"Moa"}]""";

    private static readonly Dictionary<string, string> Text = new() { ["content-type"] = "text/plain" };

    static RemoteDatasetTests() => ContractTests.Prepare();

    public void Dispose()
    {
        LinkedStorage.SetDefaultDataset(null);
        LinkedStorage.UnsetDatasetForShape(typeof(Metric));
    }

    [Theory]
    [InlineData("graph-not-registered")]
    [InlineData("graph-name-read-only")]
    [InlineData("graph-exists")]
    [InlineData("graph-not-routed")]
    [InlineData("unsupported-query-kind")]
    public async Task What_a_server_refuses_of_a_graph_is_a_graph_refusal(string code)
    {
        await using var server = new TestServer(new Reply(501, $$"""{"error": "not here", "code": "{{code}}"}"""));
        var error = await Assert.ThrowsAsync<GraphQueryException>(() =>
            Graph.Drop<DraftGraph>("urn:graph:d").ExecAsync(new RemoteDataset(server.Url)));
        Assert.Equal(code, error.Code);
        Assert.Contains("not here", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_grouped_query_the_store_cannot_run_shows_what_the_server_says()
    {
        await using var server = new TestServer(new Reply(501, """{"error": "the store has no groupBy", "code": "unsupported-query-feature"}"""));
        var error = await Assert.ThrowsAsync<RemoteDatasetException>(() =>
            Person.Select().GroupBy(p => p.Hobby).Select(g => new { g.Key, Count = g.Count() }).ExecAsync(new RemoteDataset(server.Url)));
        Assert.Equal(("unsupported-query-feature", 501), (error.Code, error.Status));
        Assert.Contains("the store has no groupBy", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Two_servers_get_their_own_shapes_only()
    {
        await using var people = new TestServer(Moa, """{"id":"urn:jinx","name":"Jinx"}""");
        await using var metrics = new TestServer("""[{"id":"urn:m","score":4.5}]""");
        var config = DatasetsConfig.Parse(
            """
            {
              "_note": "comments may use ${ANYTHING}",
              "datasets": {
                "people": {"store": "@_linked/server/shapes/quadstores/RemoteDataset", "config": {"url": "${PEOPLE_URL}", "token": "${TOKEN:-secret-1}"}},
                "metrics": {"store": "@_linked/server/shapes/quadstores/RemoteDataset", "config": {"url": "${METRICS_URL}/", "_token": "none"}}
              }
            }
            """,
            new Dictionary<string, string> { ["PEOPLE_URL"] = people.Url, ["METRICS_URL"] = metrics.Url, ["TOKEN"] = "" });
        var stores = config.LoadStores();
        LinkedStorage.SetDefaultDataset(stores["people"]);
        LinkedStorage.SetDatasetForShapes(stores["metrics"], typeof(Metric));

        var names = await Person.Select(p => new { p.Name });
        var scores = await Metric.Select(m => m.Score);
        var jinx = await Person.Create(() => new Person { Name = "Jinx" });

        Assert.Equal("Moa", Assert.Single(names).Name);
        Assert.Equal(4.5m, Assert.Single(scores));
        Assert.Equal(("urn:jinx", "Jinx"), (jinx.Id, jinx.Name));
        Assert.Equal(["readQuery", "createQuery"], people.Received.Select(r => r.Line.Split(' ')[1].Split('/')[^1]));
        Assert.All(people.Received, r => Assert.Contains("core/Person", r.Body, StringComparison.Ordinal));
        Assert.All(people.Received, r => Assert.Equal("Bearer " + Secret, r.Headers["authorization"]));
        Assert.Contains("core/Metric", Assert.Single(metrics.Received).Body, StringComparison.Ordinal);
        Assert.False(metrics.Received.Single().Headers.ContainsKey("authorization"));
    }

    [Fact]
    public async Task A_request_is_sent_once_also_when_the_connection_was_used_before()
    {
        await using var server = new TestServer("""{"id":"urn:a"}""", Reply.Closed);
        var dataset = new RemoteDataset(server.Url);
        await Person.Create(() => new Person { Name = "Moa" }).ExecAsync(dataset);
        await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(() => Person.Create(() => new Person { Name = "Moa" }).ExecAsync(dataset));
        Assert.Equal(2, server.Received.Count);
    }

    [Fact]
    public async Task A_write_without_an_answer_may_have_been_done()
    {
        await using var server = new TestServer(Reply.Closed, Reply.Closed);
        var dataset = new RemoteDataset(server.Url);
        var write = await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(() => Person.Delete("urn:a").ExecAsync(dataset));
        Assert.True(write.MayHaveRun);
        Assert.Contains("not known whether the server did it", write.Message, StringComparison.Ordinal);

        var read = await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(() => Person.Select().ExecAsync(dataset));
        Assert.DoesNotContain("not known", read.Message, StringComparison.Ordinal);

        var nobody = await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(
            () => Person.Delete("urn:a").ExecAsync(new RemoteDataset(TestServer.ClosedUrl())));
        Assert.False(nobody.MayHaveRun);
    }

    [Fact]
    public async Task A_commit_without_an_answer_is_not_called_rolled_back()
    {
        await using var server = new TestServer(
            """{"ok":true,"supports":["transactions"]}""", "\"t-1\"", """{"id":"urn:a"}""", Reply.Closed, new(409, """{"error":"no such transaction"}"""));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await Person.Create(() => new Person { Name = "Moa" }).ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(() => transaction.CommitAsync());
        Assert.Equal(TransactionState.Unknown, transaction.State);
        var ended = await Assert.ThrowsAsync<TransactionEndedException>(() => transaction.CommitAsync());
        Assert.Contains("may be committed or not", ended.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_answer_that_hides_a_failure_is_refused()
    {
        const string other = """{"id":"https://example.org/b","name":"Moa"}""";
        await using var server = new TestServer("{}", "null", "", "", other, other, "null", "", "{}", "[{}]", Deep(300), "{\"id\":\"\\ud800\"}");
        var dataset = new RemoteDataset(server.Url);
        foreach (var expected in new[] { "an object", "null" })
        {
            var list = await Assert.ThrowsAsync<AnswerException>(() => Person.Select(p => p.Name).ExecAsync(dataset));
            Assert.Contains($"it is {expected}, not a list", list.Message, StringComparison.Ordinal);
        }

        // Only the text `null` says that nothing was found.
        var one = Person.Select(p => p.Name).For("https://example.org/a");
        for (var i = 0; i < 2; i++)
        {
            Assert.Contains("an empty body", (await Assert.ThrowsAsync<RemoteDatasetException>(() => one.ExecAsync(dataset))).Message, StringComparison.Ordinal);
        }

        Assert.Equal("id", (await Assert.ThrowsAsync<AnswerException>(() => one.ExecAsync(dataset))).Field);
        var update = Person.Update(p => new Person { Name = "Moa" }).For("https://example.org/a");
        Assert.Contains("about <https://example.org/a>", (await Assert.ThrowsAsync<AnswerException>(() => update.ExecAsync(dataset))).Message, StringComparison.Ordinal);
        var delete = Person.Delete("https://example.org/a");
        await Assert.ThrowsAsync<AnswerException>(() => delete.ExecAsync(dataset));
        Assert.True((await Assert.ThrowsAsync<RemoteDatasetException>(() => delete.ExecAsync(dataset))).MayHaveRun);
        await Assert.ThrowsAsync<AnswerException>(() => delete.ExecAsync(dataset));

        var groups = await Assert.ThrowsAsync<AnswerException>(
            () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, Total = g.Count() }).ExecAsync(dataset));
        Assert.Equal("total", groups.Field);
        Assert.Contains("nested too deep", (await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(dataset))).Message, StringComparison.Ordinal);
        Assert.Contains("no valid text", (await Assert.ThrowsAsync<AnswerException>(() => one.ExecAsync(dataset))).Message, StringComparison.Ordinal);

        static string Deep(int levels) => new string('[', levels) + new string(']', levels);
    }

    [Fact]
    public async Task A_server_that_is_slow_and_a_caller_that_stops()
    {
        var hold = new TaskCompletionSource<Reply>();
        await using var server = new TestServer(_ => hold.Task);
        var slow = await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(
            () => Person.Select().ExecAsync(new RemoteDataset(server.Url) { Timeout = TimeSpan.FromMilliseconds(100) }));
        Assert.Contains("no answer in time", slow.Message, StringComparison.Ordinal);

        using var stop = new CancellationTokenSource(100);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Person.Select().ExecAsync(new RemoteDataset(server.Url), stop.Token));
        hold.SetResult(Reply.Closed);
        Assert.Equal(2, server.Received.Count);
    }

    [Fact]
    public async Task A_redirect_is_not_followed_and_a_handler_that_would_is_refused()
    {
        await using var elsewhere = new TestServer(_ => Task.FromResult<Reply>("[]"));
        Reply redirect = new(307, "", new Dictionary<string, string> { ["location"] = elsewhere.Url + "/call/x" });
        await using var server = new TestServer(redirect, redirect);

        await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(new RemoteDataset(server.Url, Secret)));
        Assert.Empty(elsewhere.Received);

        foreach (var follows in new HttpMessageHandler[] { new HttpClientHandler(), new SocketsHttpHandler(), new Passing(new HttpClientHandler()) })
        {
            using (follows)
            {
                Assert.Contains("AllowAutoRedirect", Assert.Throws<ArgumentException>(() => new RemoteDataset(server.Url) { Handler = follows }).Message, StringComparison.Ordinal);
            }
        }

        // One that follows by itself cannot be known before, and is noticed after.
        using var strange = new Passing(new HttpClientHandler { AllowAutoRedirect = false }) { Elsewhere = new Uri(elsewhere.Url + "/call/x") };
        var error = await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.DeleteAll().ExecAsync(new RemoteDataset(server.Url) { Handler = strange }));
        Assert.Contains("went to another address", error.Message, StringComparison.Ordinal);
        Assert.True(error.MayHaveRun);
    }

    [Fact]
    public async Task The_token_is_in_no_text()
    {
        await using var server = new TestServer(
            new(500, $$"""{"error":"bad token {{Secret}} user-secret proof-secret","code":"{{Secret}}"}"""), new(500, "Bearer " + Secret, Text), new(401, $"\"{Secret}\""), new(200, Secret, Text));
        var dataset = new RemoteDataset(server.Url, Secret)
        {
            UserToken = (_, _) => Task.FromResult<UserToken?>(new("user-secret", "proof-secret")),
        };
        for (var i = 0; i < 5; i++)
        {
            var error = await Assert.ThrowsAnyAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(dataset));
            Assert.DoesNotContain("secret", error + error.Code, StringComparison.Ordinal);
        }

        Assert.DoesNotContain("secret", $"{dataset} {new UserToken("user-secret", "proof-secret")}", StringComparison.Ordinal);
        Assert.DoesNotContain("se\ncret", Assert.Throws<ArgumentException>(() => new RemoteDataset(server.Url, "se\ncret")).Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("ftp://data.example.org")]
    [InlineData("data.example.org")]
    [InlineData("https://user:pass-word@data.example.org")]
    [InlineData("https://data.example.org?a=b")]
    public void Another_address_is_refused_without_repeating_it(string url) =>
        Assert.DoesNotContain("pass-word", Assert.Throws<ArgumentException>(() => new RemoteDataset(url)).Message, StringComparison.Ordinal);

    [Fact]
    public async Task What_no_server_should_answer_is_an_error_and_no_crash()
    {
        string[] answers =
        [
            new string('[', 100_000), new string('[', 200) + new string(']', 200), "3", "true", "{}", "[null]", "[[]]", "[{\"id\":3}]", "[{\"id\":\"urn:a\",\"name\":{}}]",
            "[{\"id\":\"urn:a\",\"name\":\"\\ud800\"}]", "[{\"id\":\"urn:a\",\"name\":\"a\"}", "\u0001", "{\"$type\":\"System.IO.FileInfo\"}", "NaN",
        ];
        foreach (var answer in answers)
        {
            await using var server = new TestServer(answer);
            await Assert.ThrowsAnyAsync<DatasetException>(() => Person.Select(p => new { p.Name }).ExecAsync(new RemoteDataset(server.Url)));
        }
    }

    [Fact]
    public async Task Numbers_and_dates_that_do_not_fit_are_refused()
    {
        foreach (var (field, value) in new[]
        {
            ("count", "2147483648"), ("count", "1e400"), ("joinedOn", "\"2024-02-30\""), ("views", "1e30"), ("score", "\"4.5\""),
            ("score", "1e-40"), ("joinedOn", "\"5/6\""), ("joinedOn", "\"12:30\""), ("joinedOn", "\"1.5\""), ("joinedOn", "\"2024-02-29T10:00:00 PM\""),
        })
        {
            await using var server = new TestServer($$"""[{"id":"urn:m","{{field}}":{{value}}}]""");
            var query = Metric.Select(m => new { m.Count, m.JoinedOn, m.Views, m.Score });
            Assert.Equal(field, (await Assert.ThrowsAsync<AnswerException>(() => query.ExecAsync(new RemoteDataset(server.Url)))).Field);
        }
    }

    [Fact]
    public async Task A_node_is_no_text()
    {
        const string friend = """[{"id":"urn:a","name":{"id":"urn:zz"},"bestFriend":{"id":"urn:b"}}]""";
        await using var server = new TestServer(friend, friend);
        var dataset = new RemoteDataset(server.Url);
        Assert.Equal("urn:b", Assert.Single(await Person.Select(p => p.BestFriend!.Id).ExecAsync(dataset)));
        Assert.Equal("name", (await Assert.ThrowsAsync<AnswerException>(() => Person.Select(p => p.Name).ExecAsync(dataset))).Field);
    }

    [Theory]
    [InlineData("2024-02-29", 0)]
    [InlineData("2024-02-29T00:00Z", 0)]
    [InlineData("2024-02-29T12:00:00.123456789+02:00", 10)]
    [InlineData("2024-02-29T23:59:59", 23)]
    public async Task A_date_is_read_as_XSD_writes_it(string text, int hour)
    {
        await using var server = new TestServer($$"""[{"id":"urn:a","birthDate":"{{text}}"}]""");
        var date = Assert.Single(await Person.Select(p => p.BirthDate).ExecAsync(new RemoteDataset(server.Url)));
        Assert.Equal((new DateTime(2024, 2, 29), hour), (date!.Value.Date, date.Value.Hour));
    }

    [Fact]
    public async Task Answers_do_not_depend_on_the_language_of_the_machine()
    {
        var culture = CultureInfo.CurrentCulture;
        try
        {
            var comma = (CultureInfo)CultureInfo.InvariantCulture.Clone();
            (comma.NumberFormat.NumberDecimalSeparator, comma.NumberFormat.NumberGroupSeparator) = (",", ".");
            CultureInfo.CurrentCulture = comma;
            await using var server = new TestServer("""[{"id":"urn:m","score":4.5,"joinedOn":"2024-02-29"}]""");
            var row = Assert.Single(await Metric.Select(m => new { m.Score, m.JoinedOn }).ExecAsync(new RemoteDataset(server.Url)));
            Assert.Equal((4.5m, new DateOnly(2024, 2, 29)), (row.Score, row.JoinedOn));
        }
        finally
        {
            CultureInfo.CurrentCulture = culture;
        }
    }

    [Theory]
    [InlineData("nope", "no JSON")]
    [InlineData("[]", "must be an object")]
    [InlineData("null", "must be an object")]
    [InlineData("{}", "\"datasets\"")]
    [InlineData("""{"datasets": []}""", "\"datasets\"")]
    [InlineData("""{"datasets": {"a": null}}""", "\"a\" must be an object")]
    [InlineData("""{"datasets": {"a": {}}}""", "\"store\"")]
    [InlineData("""{"datasets": {"a": {"store": ""}}}""", "\"store\"")]
    [InlineData("""{"datasets": {"a": {"store": 1}}}""", "\"store\"")]
    [InlineData("""{"datasets": {"a": {"store": "x", "config": []}}}""", "\"config\"")]
    [InlineData("""{"datasets": {}, "other": ["${MISSING}"]}""", "\"MISSING\"")]
    [InlineData("""{"datasets": {"a": {"store": "x", "config": {"b": "${EMPTY}"}}}}""", "\"EMPTY\"")]
    public void A_file_that_is_not_right(string json, string reason) => Assert.Contains(
        reason, Assert.Throws<DatasetException>(() => DatasetsConfig.Parse(json, new Dictionary<string, string> { ["EMPTY"] = "" })).Message, StringComparison.Ordinal);

    [Fact]
    public void Variables_and_comments_in_a_file()
    {
        var config = DatasetsConfig.Parse(
            """{"datasets": {"_old": 1, "a": {"store": "x", "config": {"b": "${A}-${B:-${C}-${d}", "_c": "${NOT_SET}", "n": 1.50, "list": ["${E:-}", null, true]}}}}""",
            new Dictionary<string, string> { ["A"] = "1${B}", ["C"] = "3" });
        Assert.Equal("""{"b":"1${B}-${C-${d}","n":1.50,"list":["",null,true]}""", Assert.Single(config.Datasets).Value.Config.GetRawText());
    }

    [Fact]
    public void A_store_of_your_own_and_one_nobody_knows()
    {
        var config = DatasetsConfig.Parse("""{"datasets": {"a": {"store": "@acme/Store", "config": {"path": "x"}}, "b": {"store": "@acme/Store"}}}""");
        var stores = config.LoadStores(new Dictionary<string, Func<JsonElement, IDataset>> { ["@acme/Store"] = _ => new RecordingDataset() });
        Assert.Equal(["a", "b"], stores.Keys);
        Assert.Contains("\"@acme/Store\"", Assert.Throws<DatasetException>(() => config.LoadStores()).Message, StringComparison.Ordinal);

        // A name is a name: what it could load as code does not matter.
        Assert.Throws<DatasetException>(() => DatasetsConfig.Parse("""{"datasets": {"a": {"store": "Linked.RemoteDataset, Linked.Core"}}}""").LoadStores());
        Assert.Contains("\"a\"", Assert.Throws<DatasetException>(
            () => DatasetsConfig.Parse("""{"datasets": {"a": {"store": "@_linked/server/shapes/quadstores/RemoteDataset", "config": {"url": 1}}}}""").LoadStores()).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_file_can_keep_the_token_of_the_user_here()
    {
        const string file = """{"datasets": {"a": {"store": "@_linked/server/shapes/quadstores/RemoteDataset", "config": {"url": "http://a", "forwardUserToken": ?}}}}""";
        static Task<UserToken?> Ask(Uri uri, CancellationToken token) => Task.FromResult<UserToken?>(null);
        foreach (var (value, forwards) in new[] { ("false", false), ("\"false\"", false), ("true", true), ("null", true) })
        {
            var store = DatasetsConfig.Parse(file.Replace("?", value, StringComparison.Ordinal)).LoadStores(userToken: Ask)["a"];
            Assert.Equal(forwards, Assert.IsType<RemoteDataset>(store).UserToken is not null);
        }
    }

    private sealed class Passing(HttpMessageHandler inner) : DelegatingHandler(inner)
    {
        public Uri? Elsewhere { get; init; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            request.RequestUri = Elsewhere ?? request.RequestUri;
            return base.SendAsync(request, cancellationToken);
        }
    }
}

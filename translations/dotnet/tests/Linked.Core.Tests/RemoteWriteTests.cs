using System.Text;
using System.Text.Json;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What a data server may have done, what it is told of contexts and users, and what it says that nobody should repeat.</summary>
[Collection(ProcessCollection.Name)]
public sealed class RemoteWriteTests : IDisposable
{
    private const string Ping = """{"ok":true,"supports":["transactions"]}""";
    private const string Begun = "\"t-1\"";
    private const string Node = """{"id":"urn:a"}""";

    private readonly Warnings _warnings = new();

    static RemoteWriteTests() => ContractTests.Prepare();

    private static CreateQuery<Person> CreateMoa => Person.Create(() => new Person { Name = "Moa" });

    public void Dispose()
    {
        LinkedStorage.SetDefaultDataset(null);
        LinkedStorage.UnsetDatasetForShape(typeof(Metric));
        _warnings.Dispose();
    }

    [Theory]
    [InlineData(408, true)]
    [InlineData(502, true)]
    [InlineData(504, true)]
    [InlineData(524, true)]
    [InlineData(500, false)]
    [InlineData(503, false)]
    [InlineData(409, false)]
    public async Task A_gateway_that_gives_up_does_not_know_what_was_done(int status, bool isUnknown)
    {
        Reply failure = new(status, """{"error":"no"}""");
        await using var server = new TestServer(failure, failure, Ping, Begun, Node, failure, "null");
        var dataset = new RemoteDataset(server.Url);
        var write = await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.DeleteAll().ExecAsync(dataset));
        Assert.Equal((isUnknown, "no"), (write.MayHaveRun, write.Detail));
        Assert.Equal(isUnknown, write.Message.Contains("not known whether the server did it", StringComparison.Ordinal));
        Assert.False((await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(dataset))).MayHaveRun);

        LinkedStorage.SetDefaultDataset(dataset);
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetException>(() => transaction.CommitAsync());
        Assert.Equal(isUnknown ? TransactionState.Unknown : TransactionState.RolledBack, transaction.State);
    }

    [Theory]
    [InlineData(500, "<html>Internal Server Error</html>")]
    [InlineData(503, "<html>Service Unavailable</html>")]
    [InlineData(503, "")]
    [InlineData(500, "null")]
    [InlineData(530, "{\"message\":\"from something else\"}")]
    public async Task An_error_that_is_not_the_servers_does_not_know_what_was_done(int status, string body)
    {
        Reply failure = new(status, body);
        await using var server = new TestServer(failure, Ping, Begun, Node, failure, "null");
        var dataset = new RemoteDataset(server.Url);
        Assert.True((await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.DeleteAll().ExecAsync(dataset))).MayHaveRun);

        LinkedStorage.SetDefaultDataset(dataset);
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetException>(() => transaction.CommitAsync());
        Assert.Equal(TransactionState.Unknown, transaction.State);
    }

    [Fact]
    public async Task An_error_that_wraps_one_with_an_unknown_outcome_says_so_too()
    {
        // The first store has committed, and the second may have.
        Reply page = new(503, "<html>Service Unavailable</html>");
        await using var first = new TestServer(Ping, Begun, Node, "null");
        await using var second = new TestServer(Ping, Begun, """{"id":"urn:m"}""", page, "null");
        LinkedStorage.SetDefaultDataset(new RemoteDataset(first.Url));
        LinkedStorage.SetDatasetForShapes(new RemoteDataset(second.Url), typeof(Metric));
        var commit = await Assert.ThrowsAsync<DatasetException>(() => LinkedStorage.TransactionAsync(async tx =>
        {
            await CreateMoa.ExecAsync(tx);
            await Metric.Create(() => new Metric { Count = 1 }).ExecAsync(tx);
        }));
        Assert.True(commit.MayHaveRun);
        LinkedStorage.UnsetDatasetForShape(typeof(Metric));

        // Without transactions the write stays, if it was made. With them it is taken back.
        foreach (var (hasTransactions, answers) in new[] { (false, new Reply[] { """{"supports":[]}""", page }), (true, [Ping, Begun, page, "null"]) })
        {
            await using var server = new TestServer(answers);
            LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
            var ended = await Assert.ThrowsAsync<TransactionEndedException>(() => LinkedStorage.TransactionAsync(
                async tx => Assert.Equal(!hasTransactions, (await Assert.ThrowsAsync<RemoteDatasetException>(() => CreateMoa.ExecAsync(tx))).MayHaveRun)));
            Assert.Equal(!hasTransactions, ended.MayHaveRun);
        }
    }

    [Fact]
    public async Task A_write_that_the_shape_refuses_ends_the_transaction_also_when_it_is_caught()
    {
        await using var server = new TestServer(Ping, Begun, Node, "null");
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Assert.ThrowsAsync<ShapeValidationException>(() => Article.Create(() => new Article { Title = "" }).ExecAsync(transaction));
        Assert.Equal(TransactionState.RolledBack, transaction.State);
        var refused = await Assert.ThrowsAsync<TransactionEndedException>(() => transaction.CommitAsync());
        Assert.IsType<ShapeValidationException>(refused.InnerException);
        Assert.Contains("rollback", server.Received.Last().Line, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("")]
    [InlineData("{}")]
    [InlineData("\"ok\"")]
    [InlineData("[]")]
    public async Task Only_the_answer_of_the_server_is_a_commit(string body)
    {
        await using var server = new TestServer(Ping, Begun, Node, body, "null");
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetException>(() => transaction.CommitAsync());
        Assert.Equal(TransactionState.Unknown, transaction.State);
    }

    [Fact]
    public async Task The_token_belongs_to_the_caller_of_the_query()
    {
        var caller = new AsyncLocal<string?>();
        await using var server = new TestServer(async request =>
        {
            // Answers late, so that the two run at the same time.
            await Task.Delay(5);
            return MethodOf(request) switch
            {
                "ping" => Ping,
                "beginTransaction" => $"\"{request.Headers["x-linked-user-token"]}\"",
                "commit" => "null",
                "readQuery" => request.Body.Contains("\"op\"", StringComparison.Ordinal) ? request.Body.Contains("ask", StringComparison.Ordinal) ? "true" : "1" : "[]",
                "deleteQuery" => """{"deleted":[],"count":0}""",
                "graphQuery" => """{"graph":"urn:g"}""",
                _ => Node,
            };
        });
        var dataset = new RemoteDataset(server.Url) { UserToken = (_, _) => Task.FromResult(caller.Value is { } name ? new UserToken(name, "proof-" + name) : null) };
        LinkedStorage.SetDefaultDataset(dataset);

        // The queries are built where nobody is signed in, and shared by both.
        var user = QueryContext.Get<Person>("caller");
        var mine = Person.Select().Where(p => p.BestFriend == user);
        LinkedQuery[] shared = [mine, mine.Count(), mine.Exists(), Person.Create(() => new Person { Name = "Moa", BestFriend = user }), Person.DeleteWhere(p => p.BestFriend == user)];
        await Task.WhenAll(Enumerable.Range(0, 20).Select(i => RunAsync(i % 2 == 0 ? "anna" : "bert")));

        Assert.True(server.Received.Count > 300);
        foreach (var request in server.Received)
        {
            var name = request.Headers["x-linked-user-token"];
            Assert.Equal("proof-" + name, request.Headers["dpop"]);
            Assert.DoesNotContain(name == "anna" ? "bert" : "anna", request.Body, StringComparison.Ordinal);
        }

        async Task RunAsync(string name)
        {
            caller.Value = name;
            using var scope = QueryContext.Set("caller", "urn:" + name);
            await Task.Yield();
            await Task.WhenAll(shared.Select(q => q.ExecAsync()));
            await Task.Run(() => mine.ExecAsync(dataset));
            await mine;
            await Graph.Drop<DraftGraph>("urn:g:" + name);
            await LinkedStorage.TransactionAsync(async tx =>
            {
                foreach (var query in shared.Where(q => q is ITransactional))
                {
                    await query.ExecAsync(tx);
                }
            });
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task What_a_store_without_transactions_keeps_is_no_rollback(bool isByHand)
    {
        await using var server = new TestServer("""{"ok":true}""", "[]", Node, new(500, """{"error":"no"}"""));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await Person.Select().ExecAsync(transaction);
        await CreateMoa.ExecAsync(transaction);
        if (isByHand)
        {
            await transaction.RollbackAsync();
        }
        else
        {
            await Assert.ThrowsAsync<RemoteDatasetException>(() => CreateMoa.ExecAsync(transaction));
        }

        Assert.Equal(TransactionState.Failed, transaction.State);
        await transaction.RollbackAsync();
        Assert.Contains("rolled back", (await Assert.ThrowsAsync<TransactionEndedException>(() => transaction.CommitAsync())).Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Without_a_write_a_rollback_is_one()
    {
        await using var server = new TestServer("""{"ok":true}""", "[]", new(500, """{"error":"no"}"""));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await Person.Select().ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetException>(() => CreateMoa.ExecAsync(transaction));
        Assert.Equal(TransactionState.RolledBack, transaction.State);
    }

    [Fact]
    public async Task A_transaction_inside_another_is_said()
    {
        await using var server = new TestServer(Ping, Begun, Node, "\"t-2\"", Node, "null", "null");
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await LinkedStorage.TransactionAsync(async outer =>
        {
            await CreateMoa.ExecAsync(outer);
            await LinkedStorage.TransactionAsync(async inner => await CreateMoa.ExecAsync(inner));
        });
        Assert.Contains("independent", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        Assert.Equal(["\"t-2\"", "\"t-1\""], server.Received.Where(r => MethodOf(r) == "commit").Select(r => r.Body[9..^2]));
    }

    [Fact]
    public async Task Another_store_that_may_be_committed_is_named_so()
    {
        await using var first = new TestServer(Ping, Begun, Node, "null");
        await using var second = new TestServer(Ping, Begun, Node, Reply.ClosedInHeaders);
        LinkedStorage.SetDefaultDataset(new RemoteDataset(first.Url));
        LinkedStorage.SetDatasetForShapes(new RemoteDataset(second.Url), typeof(Metric));
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Metric.Create(() => new Metric { Count = 1 }).ExecAsync(transaction);
        var error = await Assert.ThrowsAsync<DatasetException>(() => transaction.CommitAsync());
        Assert.Contains($"committed in RemoteDataset({first.Url}), and may be committed or not in RemoteDataset({second.Url})", error.Message, StringComparison.Ordinal);
        Assert.Equal(TransactionState.Failed, transaction.State);
    }

    [Fact]
    public async Task A_query_that_is_stopped_ends_its_transaction()
    {
        var never = new TaskCompletionSource<Reply>();
        await using var server = new TestServer(request =>
            request.Body.Contains("Slow", StringComparison.Ordinal) ? never.Task : Task.FromResult<Reply>(MethodOf(request) switch
            {
                "ping" => Ping,
                "beginTransaction" => Begun,
                "rollback" => "null",
                _ => Node,
            }));
        var slow = Person.Create(() => new Person { Name = "Slow" });

        // Stopped by the timeout, and by the caller; the function goes on as if nothing had happened.
        foreach (var timeout in new[] { TimeSpan.FromMilliseconds(500), TimeSpan.FromSeconds(100) })
        {
            server.Received.Clear();
            LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url) { Timeout = timeout });
            await Assert.ThrowsAsync<TransactionEndedException>(() => LinkedStorage.TransactionAsync(async tx =>
            {
                await CreateMoa.ExecAsync(tx);
                using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(timeout.TotalSeconds > 1 ? 0.1 : 50));
                Assert.NotNull(await Record.ExceptionAsync(() => slow.ExecAsync(tx, stop.Token)));
            }));
            Assert.Equal(["ping", "beginTransaction", "createQuery", "createQuery", "rollback"], server.Received.Select(MethodOf));
        }

        // A query nobody waited for, and a block that is stopped itself.
        foreach (var isForgotten in new[] { true, false })
        {
            server.Received.Clear();
            LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url) { Timeout = TimeSpan.FromMilliseconds(500) });
            using var stop = new CancellationTokenSource();
            Assert.NotNull(await Record.ExceptionAsync(() => LinkedStorage.TransactionAsync(
                async tx =>
                {
                    await CreateMoa.ExecAsync(tx);
                    if (isForgotten)
                    {
                        _ = slow.ExecAsync(tx);
                    }
                    else
                    {
                        await stop.CancelAsync();
                    }
                },
                stop.Token)));
            Assert.Equal("rollback", MethodOf(server.Received.Last()));
            Assert.DoesNotContain("commit", server.Received.Select(MethodOf));
        }

        never.SetResult(Reply.Closed);
    }

    [Fact]
    public async Task Nothing_is_called_undone_that_is_not()
    {
        await using var server = new TestServer("""{"ok":true}""", Node, new(500, """{"error":"no"}"""));
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        await using var transaction = LinkedStorage.Begin();
        await CreateMoa.ExecAsync(transaction);
        await Assert.ThrowsAsync<RemoteDatasetException>(() => CreateMoa.ExecAsync(transaction));
        Assert.Equal(TransactionState.Failed, transaction.State);
        Assert.Contains("no transactions", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        var ended = await Assert.ThrowsAsync<TransactionEndedException>(() => transaction.CommitAsync());
        Assert.Contains($"except in RemoteDataset({server.Url}), which has no transactions and keeps what was written", ended.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_error_of_the_function_does_not_hide_a_write_that_may_last()
    {
        // A plain 501 is a refusal: nobody does it.
        foreach (var (page, isUnknown) in new[] { (new Reply(503, "<html>"), true), (new Reply(501, "<html>"), false) })
        {
            await using var server = new TestServer("""{"ok":true}""", page);
            LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
            LinkedTransaction? transaction = null;
            var error = await Record.ExceptionAsync(() => LinkedStorage.TransactionAsync(async tx =>
            {
                transaction = tx;
                await Assert.ThrowsAsync<RemoteDatasetException>(() => CreateMoa.ExecAsync(tx));
                throw new IOException("Mine.");
            }));
            Assert.Equal(isUnknown ? TransactionState.Unknown : TransactionState.RolledBack, transaction!.State);
            if (isUnknown)
            {
                var ended = Assert.IsType<TransactionEndedException>(error);
                Assert.True(ended.MayHaveRun);
                Assert.Contains("The function failed: Mine.", ended.Message, StringComparison.Ordinal);
                Assert.Contains("gave no clear answer to a write and may keep it", ended.Message, StringComparison.Ordinal);
                error = ended.InnerException;
            }

            Assert.IsType<IOException>(error);
        }
    }

    [Fact]
    public async Task A_query_that_goes_past_the_transaction_is_noticed()
    {
        await using var server = new TestServer(request => Task.FromResult<Reply>(MethodOf(request) switch
        {
            "ping" => Ping,
            "beginTransaction" => Begun,
            "commit" => "null",
            _ => Node,
        }));
        var dataset = new RemoteDataset(server.Url);
        LinkedStorage.SetDefaultDataset(dataset);
        await LinkedStorage.TransactionAsync(async tx =>
        {
            await CreateMoa.ExecAsync(tx);
            await CreateMoa.ExecAsync(dataset);
            Assert.Empty(_warnings.Texts);
            await CreateMoa;
            await CreateMoa;
        });
        Assert.Contains("ExecAsync(tx)", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        await CreateMoa;
        Assert.Single(_warnings.Texts);
    }

    [Fact]
    public async Task Contexts_are_filled_in_when_a_query_is_sent()
    {
        const string id = "\"urn:u\\\"1\"";
        await using var server = new TestServer("[]", Node, "null", $$"""{"id":{{id}}}""", """{"deleted":[],"count":0}""");
        var dataset = new RemoteDataset(server.Url);
        var user = QueryContext.Get<Person>("filled");
        var friends = Person.Select(p => p.Name).Where(p => p.Friends.Contains(user) || p.BestFriend == user);
        var create = Person.Create(() => new Person { Name = "@ctx é\u0001", BestFriend = user });
        var one = Person.Select(p => p.Name).For(user);
        var update = Person.Update(p => new Person { Name = "Moa" }).For(user);
        var delete = Person.Delete(user);
        var before = new[] { friends.ToJson(), create.ToJson(), one.ToJson(), update.ToJson(), delete.ToJson() };
        Assert.All(before, json => Assert.Contains("""{"@ctx":"filled"}""", json, StringComparison.Ordinal));
        using (QueryContext.Set("filled", "urn:u\"1"))
        {
            await friends.ExecAsync(dataset);
            await create.ExecAsync(dataset);
            await one.ExecAsync(dataset);
            await update.ExecAsync(dataset);
            await delete.ExecAsync(dataset);
        }

        Assert.Equal(
            before.Select((json, i) => $$"""{"args":[{{json.Replace("""{"@ctx":"filled"}""", i < 2 ? $$"""{"@id":{{id}}}""" : id, StringComparison.Ordinal)}}]}"""),
            server.Received.Select(r => r.Body));
    }

    [Fact]
    public async Task Without_a_value_nothing_is_sent()
    {
        await using var server = new TestServer();
        var dataset = new RemoteDataset(server.Url);
        var user = QueryContext.Get<Person>("nobody");
        var friends = Person.Select(p => p.Name).Where(p => p.BestFriend == user);
        Assert.Null(await Person.Select(p => p.Name).For(user).ExecAsync(dataset));
        Assert.Equal(0, await Person.Select().For(user).Count().ExecAsync(dataset));
        Assert.False(await Person.Exists(user).ExecAsync(dataset));

        // A list has no null, so "not ready" is an empty one. HasValue tells it from "no match".
        Assert.False(QueryContext.HasValue("nobody"));
        Assert.Empty(await friends.ExecAsync(dataset));
        Assert.Empty(await Person.Select(p => p.Name).ForAll(user, Linked.Node.Ref<Person>("urn:a")).ExecAsync(dataset));
        Assert.Null(await Person.Select(p => p.Name).ForAll(user).One().ExecAsync(dataset));
        Assert.Throws<UnresolvedContextException>(() => Person.Select().ForAll(user).ToJson());
        Assert.Empty(await Person.Select().Where(p => p.BestFriend == user).GroupBy(p => p.Hobby).Select(g => new { g.Key, N = g.Count() }).ExecAsync(dataset));
        Assert.Empty(await Person.Select().ForAll(user).GroupBy(p => p.Hobby).Select(g => new { g.Key }).ExecAsync(dataset));

        // What the dataset itself answers.
        Assert.Equal(JsonValueKind.Null, (await dataset.ReadQueryAsync(friends.ToJson())).ValueKind);
        Assert.Equal(JsonValueKind.Null, (await dataset.ReadQueryAsync(Person.Select().For(user).ToJson())).ValueKind);
        Assert.Equal(0, (await dataset.ReadQueryAsync(Person.Select().For(user).Count().ToJson())).GetInt32());
        Assert.False((await dataset.ReadQueryAsync(Person.Exists(user).ToJson())).GetBoolean());
        Assert.Null(await friends.One().ExecAsync(dataset));
        Assert.Equal(JsonValueKind.Null, (await dataset.ReadQueryAsync("""{"v":"1.11","shape":"urn:s","subjects":["urn:a",null]}""")).ValueKind);
        foreach (var query in new LinkedQuery[]
        {
            friends.Count(), friends.Exists(), Person.Select().ForAll(user).Count(),
            Person.Update(p => new Person { Name = "Moa" }).For(user), Person.Delete(user), Person.DeleteWhere(p => p.BestFriend == user),
            Person.Create(() => new Person { BestFriend = user }), Person.Update(p => new Person { Friends = p.Friends.Add(user) }).ForAll(),
        })
        {
            Assert.Equal("nobody", (await Assert.ThrowsAsync<UnresolvedContextException>(() => query.ExecAsync(dataset))).Name);
        }

        await Assert.ThrowsAsync<UnresolvedContextException>(() => dataset.UpdateQueryAsync("""{"v":"1.11","op":"update","shape":"urn:s","data":{"friends":{"@remove":[null]}}}"""));
        using (QueryContext.Set("nobody", "urn:u"))
        {
            Assert.True(QueryContext.HasValue("nobody"));
            var byName = Person.Select().Where(p => p.Name == user.Name);
            Assert.Contains("Read the value first", (await Assert.ThrowsAsync<DatasetException>(() => byName.ExecAsync(dataset))).Message, StringComparison.Ordinal);
        }

        Assert.Empty(server.Received);
    }

    [Fact]
    public async Task A_context_without_a_value_leaves_a_transaction_open()
    {
        await using var server = new TestServer(Ping, Begun, Node, "null");
        LinkedStorage.SetDefaultDataset(new RemoteDataset(server.Url));
        var user = QueryContext.Get<Person>("nobody");
        await LinkedStorage.TransactionAsync(async tx =>
        {
            await Assert.ThrowsAsync<UnresolvedContextException>(() => Person.Delete(user).ExecAsync(tx));
            Assert.Empty(await Person.Select().ForAll(user).ExecAsync(tx));
            await CreateMoa.ExecAsync(tx);
        });
        Assert.Equal(["ping", "beginTransaction", "createQuery", "commit"], server.Received.Select(MethodOf));
    }

    [Fact]
    public async Task The_token_of_the_user_is_asked_for_within_the_time()
    {
        await using var server = new TestServer("[]");
        RemoteDataset With(Func<Uri, CancellationToken, Task<UserToken?>> ask) => new(server.Url) { UserToken = ask, Timeout = TimeSpan.FromMilliseconds(300) };
        var slow = await Assert.ThrowsAsync<RemoteDatasetUnreachableException>(
            () => Person.DeleteAll().ExecAsync(With((_, _) => new TaskCompletionSource<UserToken?>().Task)));
        Assert.Contains("nothing was sent", slow.Message, StringComparison.Ordinal);
        Assert.False(slow.MayHaveRun);
        foreach (var wrong in new Func<Uri, CancellationToken, Task<UserToken?>>[]
        {
            (_, _) => null!,
            (_, _) => Task.FromResult<UserToken?>(new("a\r\nHost: b", "proof")),
            (_, _) => Task.FromResult<UserToken?>(new("token", "é")),
        })
        {
            Assert.Contains("UserToken", (await Assert.ThrowsAsync<DatasetException>(() => Person.Select().ExecAsync(With(wrong)))).Message, StringComparison.Ordinal);
        }

        Assert.Empty(_warnings.Texts);
        Assert.Empty(server.Received);
        await Person.Select().ExecAsync(With((_, _) => throw new IOException("secret")));
        Assert.Contains("goes without", Assert.Single(_warnings.Texts), StringComparison.Ordinal);
        Assert.DoesNotContain("secret", _warnings.Texts[0], StringComparison.Ordinal);
    }

    [Fact]
    public async Task What_a_server_says_is_cleaned()
    {
        const string token = "s3cr3t/+=abc";
        foreach (var text in new[] { token, "s3cr3t%2F%2B%3Dabc", "s3cr3t%2f%2b%3dabc", @"s3cr3t\/+=abc", Convert.ToBase64String(Encoding.UTF8.GetBytes(token)) })
        {
            await using var server = new TestServer(
                new(500, JsonSerializer.Serialize(new { error = $"bad\u001b[2J\r\nline \u202e {text}" })), new(500, new string('x', 990) + text));
            for (var i = 0; i < 2; i++)
            {
                var error = await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(new RemoteDataset(server.Url, token)));
                Assert.Contains("***", error.Detail, StringComparison.Ordinal);
                Assert.DoesNotContain(text[..5], error.Message + error.Detail, StringComparison.OrdinalIgnoreCase);
                Assert.DoesNotContain(error.Message + error.Detail, c => char.IsControl(c) || c == '\u202e');
            }
        }

        // Hiding a short token would only make the message unreadable.
        await using var readable = new TestServer(new Reply(500, """{"error":"a store is away"}"""));
        Assert.Equal("a store is away", (await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(new RemoteDataset(readable.Url, "a")))).Detail);
    }

    [Fact]
    public async Task An_answer_has_a_largest_size()
    {
        var many = $"[{string.Join(",", Enumerable.Repeat(Node, 5000))}]";
        await using var server = new TestServer(many, many);
        Assert.Equal(5000, (await Person.Select().ExecAsync(new RemoteDataset(server.Url))).Count);
        var error = await Assert.ThrowsAsync<RemoteDatasetException>(() => Person.Select().ExecAsync(new RemoteDataset(server.Url) { MaxAnswerSize = 1000 }));
        Assert.Contains("MaxAnswerSize", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_answer_to_a_write_is_checked()
    {
        const string a = "https://example.org/a";
        await using var server = new TestServer(
            Node, "true", "[1]", "null", """{"deleted":[{"id":"https://example.org/b"}],"count":1}""", """{"deleted":[],"count":-3}""",
            """{"deleted":[{"id":"https://example.org/a"}],"count":1}""", Node, Node);
        var dataset = new RemoteDataset(server.Url);
        Assert.Equal("id", (await Assert.ThrowsAsync<AnswerException>(() => Person.Update(p => new Person { Name = "Moa" }).For(a).ExecAsync(dataset))).Field);
        await Assert.ThrowsAsync<AnswerException>(() => Person.DeleteAll().ExecAsync(dataset));
        await Assert.ThrowsAsync<AnswerException>(() => Person.Update(p => new Person { Name = "Moa" }).ForAll().ExecAsync(dataset));
        await Person.DeleteAll().ExecAsync(dataset);
        Assert.Equal("deleted", (await Assert.ThrowsAsync<AnswerException>(() => Person.Delete(a).ExecAsync(dataset))).Field);
        Assert.Equal("count", (await Assert.ThrowsAsync<AnswerException>(() => Person.Delete(a).ExecAsync(dataset))).Field);
        Assert.Equal(1, (await Person.Delete(a).ExecAsync(dataset)).Count);
        var create = Person.Create(() => new Person { Name = "Moa" });
        Assert.Equal("id", (await Assert.ThrowsAsync<AnswerException>(() => create.WithId(a).ExecAsync(dataset))).Field);
        Assert.Equal("urn:a", (await create.WithId("urn:a").ExecAsync(dataset)).Id);
    }

    private static string MethodOf(Received request) => request.Line.Split(' ')[1].Split('/')[^1];
}

using System.Collections.Frozen;
using System.Collections.Immutable;
using System.Globalization;
using System.Linq.Expressions;
using System.Text.RegularExpressions;
using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests;

/// <summary>What C# developers expect of a query library, where the contract has no say.</summary>
public class QueryTests
{
    private const string Head = """{"v":"1.11","shape":"https://linked.cm/shape/core/Person",""";

    [Fact]
    public async Task An_empty_list_is_nobody_and_nothing_is_sent()
    {
        var dataset = new RecordingDataset();
        var nobody = Person.Select(p => p.Name).ForAll(new List<string>());

        Assert.Empty(await nobody.ExecAsync(dataset));
        Assert.Null(await nobody.One().ExecAsync(dataset));
        Assert.Equal(0, await nobody.Count().ExecAsync(dataset));
        Assert.False(await nobody.Exists().ExecAsync(dataset));
        Assert.Empty(await Person.Select().ForAll(Array.Empty<NodeId>()).GroupBy(p => p.Hobby).Select(g => new { g.Key, Count = g.Count() }).ExecAsync(dataset));
        Assert.Empty(dataset.Envelopes);

        Assert.Empty(await nobody.ForAll().ExecAsync(dataset));
        Assert.Single(dataset.Envelopes);
        Assert.Contains("\"limit\":5,\"subjects\":[],\"one\":true,\"nullSubject\":true", nobody.One().Take(5).ToJson(), StringComparison.Ordinal);
        Assert.Contains("\"shape\":\"https://linked.cm/shape/core/Shape\"", Shape.Select().ForAll(new List<string>()).Exists().ToJson(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Europe/Amsterdam", false)]
    [InlineData("America/Los_Angeles", true)]
    [InlineData("UTC", true)]
    public void A_day_does_not_move_with_the_time_zone(string zone, bool isTheSameDay)
    {
        var offset = TimeZoneInfo.FindSystemTimeZoneById(zone).GetUtcOffset(new DateTime(2024, 3, 1));
        var given = new DateTimeOffset(2024, 3, 1, 0, 0, 0, offset);
        var queries = new Func<LinkedQuery>[]
        {
            () => Calendar.Create(() => new Calendar { Day = given }),
            () => Calendar.Create(new Calendar { Day = given }),
            () => Calendar.Select().Where(c => c.Day >= given),
            () => Calendar.Select().Where(c => c.Day >= given && c.Moment != null),
            () => Calendar.Select().Where(c => new DateTimeOffset?[] { given }.Contains(c.Day)),
        };
        foreach (var query in queries)
        {
            if (isTheSameDay)
            {
                Assert.Contains("\"@date\":\"2024-03-01T0", query().ToJson(), StringComparison.Ordinal);
            }
            else
            {
                Assert.Contains("Give a DateOnly", Assert.Throws<QueryException>(() => query().ToJson()).Message, StringComparison.Ordinal);
            }
        }

        // A moment stays the moment it is, and a DateOnly the day it is.
        Assert.Contains(given.UtcDateTime.ToString("yyyy-MM-dd'T'HH:mm:ss", System.Globalization.CultureInfo.InvariantCulture),
            Calendar.Select().Where(c => c.Moment >= given).ToJson(), StringComparison.Ordinal);
        Assert.Contains("""{"date":{"@date":"2024-03-01T00:00:00.000Z"}}""", Calendar.Create(() => new Calendar { Date = new DateOnly(2024, 3, 1) }).ToJson(), StringComparison.Ordinal);
    }

    [Shape("https://example.org/Calendar", Package = Packages.Core)]
    internal sealed class Calendar : Shape
    {
        [Property("https://example.org/day", Datatype = Xsd.date)]
        public DateTimeOffset? Day { get; set; }

        [Property("https://example.org/date")]
        public DateOnly? Date { get; set; }

        [Property("https://example.org/moment")]
        public DateTimeOffset? Moment { get; set; }
    }

    [Fact]
    public void A_query_that_nobody_awaits_is_a_warning_of_the_compiler()
    {
        const string source = """
            using System.Threading.Tasks;
            using Linked;
            using People.Shapes;
            public static class Forgets
            {
                public static async Task Run()
                {
                    await Task.Yield();
                    Person.Delete("https://example.org/a");
                }
            }
            """;
        Assert.Equal("CS4014", Assert.Single(Compiler.Compile(source, "Forgets").Errors).Id);
    }

    [Fact]
    public void Query_syntax_and_method_syntax_give_the_same_query()
    {
        var syntax = from p in Person.Select()
                     where p.Hobby == "Chess"
                     orderby p.Name, p.BirthDate descending
                     select new { p.Name, Friends = p.Friends.Count };
        var methods = Person
            .Select()
            .Where(p => p.Hobby == "Chess")
            .OrderBy(p => p.Name)
            .ThenByDescending(p => p.BirthDate)
            .Select(p => new { p.Name, Friends = p.Friends.Count });

        Assert.Equal(methods.ToJson(), syntax.ToJson());
    }

    [Fact]
    public void Queries_never_change()
    {
        var all = Person.Select(p => p.Name);
        var before = all.ToJson();
        _ = all.Where(p => p.Hobby == "Chess").Take(3).From("urn:graph:a");
        Assert.Equal(before, all.ToJson());
    }

    [Fact]
    public void Variables_of_the_program_are_evaluated()
    {
        var search = new { Hobby = "Chess", Names = new List<string> { "Moa", "Jinx" } };
        var year = 2000;
        Expect(p => p.Hobby == search.Hobby, """{"hobby":"Chess"}""");
        Expect(p => search.Names.Contains(p.Name!), """{"name":{"oneOf":["Moa","Jinx"]}}""");
        Expect(p => p.BirthDate > new DateTime(year, 1, 1, 0, 0, 0, DateTimeKind.Utc), """{"birthDate":{">":{"@date":"2000-01-01T00:00:00.000Z"}}}""");
        Expect(p => p.Name == Suffixed("Mo"), """{"name":"Moa"}""");
    }

    [Fact]
    public void The_collection_Contains_of_every_language_version_is_understood()
    {
        string[] names = ["Moa"];
        ISet<string> set = new HashSet<string>(names);
        IEnumerable<string> sequence = names;
        const string Expected = """{"name":{"oneOf":["Moa"]}}""";
        Expect(p => names.Contains(p.Name), Expected);
        Expect(p => set.Contains(p.Name!), Expected);
        Expect(p => sequence.Contains(p.Name), Expected);
        Expect(p => Enumerable.Contains(names, p.Name), Expected);
    }

    [Fact]
    public void A_comparison_can_be_written_from_either_side()
    {
        Expect(p => "Moa" == p.Name, """{"name":"Moa"}""");
        Expect(p => 3 < p.Name!.Length, """[">",["STRLEN",{"@path":"name"}],3]""");
        Expect(p => string.Equals(p.Name, "Moa"), """{"name":"Moa"}""");
        Expect(p => p.Name!.CompareTo("Moa") > 0, """{"name":{">":"Moa"}}""");
    }

    [Fact]
    public void The_condition_on_a_relation_can_come_first_or_last()
    {
        const string Quantifier = """{"friends.some":{"name":"Jinx"}}""";
        Expect(p => p.Friends.Any(f => f.Name == "Jinx") && p.Name == "Moa", $$"""{"and":[{{Quantifier}},{"name":"Moa"}]}""");
        Expect(p => p.Name == "Moa" && p.Friends.Any(f => f.Name == "Jinx"), $$"""{"and":[{{Quantifier}},{"name":"Moa"}]}""");
        Expect(p => p.Name == "Moa" || p.Friends.Any(f => f.Name == "Jinx"), $$"""{"or":[{{Quantifier}},{"name":"Moa"}]}""");
    }

    [Fact]
    public void Several_conditions_must_all_hold()
    {
        Assert.Equal(
            Person.Select().Where(p => p.Name == "Moa" && p.Hobby == "Chess").ToJson(),
            Person.Select().Where(p => p.Name == "Moa").Where(p => p.Hobby == "Chess").ToJson());
    }

    [Fact]
    public void A_boolean_property_is_a_condition()
    {
        Expect(p => p.IsRealPerson == true, """{"isRealPerson":true}""");
        Expect(p => p.Name == "Moa" && !p.IsRealPerson!.Value, """{"and":[{"name":"Moa"},["not",{"@path":"isRealPerson"}]]}""");
        Expect(p => p.Friends.Any(f => !f.IsRealPerson!.Value), """{"friends.some":["not",{"@path":"isRealPerson"}]}""");
        Expect(p => p.Friends.Where(f => f.IsRealPerson!.Value && f.Name == "a").Any(f => f.Hobby == "x"),
            """{"friends.some":{"and":[["and",{"@path":"isRealPerson"},["=",{"@path":"name"},"a"]],{"hobby":"x"}]}}""");
        Expect(p => p.IsRealPerson!.Value && p.BestFriend!.IsRealPerson!.Value, """["and",{"@path":"isRealPerson"},{"@path":"bestFriend.isRealPerson"}]""");
        Expect(p => p.IsRealPerson!.Value, """["and",{"@path":"isRealPerson"}]""");
        Expect(p => p.Name == "Moa" && p.IsRealPerson!.Value, """["and",["=",{"@path":"name"},"Moa"],{"@path":"isRealPerson"}]""");
        Expect(p => p.IsRealPerson!.Value && p.Friends.Any(f => f.Name == "Moa"), """{"and":[{"friends.some":{"name":"Moa"}},["and",{"@path":"isRealPerson"}]]}""");
        Expect(p => p.Friends.All(f => !f.IsRealPerson!.Value), """{"friends.every":["not",{"@path":"isRealPerson"}]}""");
        Expect(p => !p.Friends.Any(f => f.IsRealPerson!.Value), """{"friends.none":["and",{"@path":"isRealPerson"}]}""");
        ExpectFields(Person.Select(p => p.Friends.Where(f => f.IsRealPerson!.Value)), """[{"friends":{"where":["and",{"@path":"isRealPerson"}],"whereIndex":0}}]""");
        ExpectFields(Person.Select(p => new { N = p.IsRealPerson!.Value ? 1 : 2 }), """[{"value":["IF",{"@path":"isRealPerson"},1,2],"customKey":"n"}]""");
        Assert.Contains("""{"where":["and",{"@path":"isRealPerson"}]}""", Person.Select().Minus(p => p.IsRealPerson!.Value).ToJson(), StringComparison.Ordinal);
        Assert.Contains("""{"propertyPaths":""", Person.Select().MinusHaving(p => p.IsRealPerson).ToJson(), StringComparison.Ordinal);
        Refuses(() => Person.Select(p => new { N = p.Get<bool>("bestFriend") ? 1 : 2 }), "is no condition");
        Refuses(() => Person.Select().Where(p => (bool)(object)p), "A node is no condition");
    }

    [Fact]
    public void Whether_a_relation_has_members_is_a_condition_and_a_value()
    {
        const string Size = """[">",["count",{"@path":"friends"}],0]""";
        Expect(p => p.Friends.Any() && p.Name == "Moa", """{"and":[{"friends.some":["BOUND",{"@path":""}]},{"name":"Moa"}]}""");
        Expect(p => p.Friends.Count > 0, Size);
        ExpectFields(Person.Select(p => new { Has = p.Friends.Any() }), $$"""[{"value":{{Size}},"customKey":"has"}]""");
        ExpectFields(Person.Select(p => new { Has = !p.Friends.Any() ? "no" : "yes" }), $$"""[{"value":["IF",["not",{{Size}}],"no","yes"],"customKey":"has"}]""");
        Expect(p => p.NickNames.Any(), """[">",["count",{"@path":"nickNames"}],0]""");
        Refuses(() => Person.Select(p => new { Has = p.Friends.Where(f => f.Name == "Moa").Any() }), "cannot be a field");
    }

    [Fact]
    public void Text_made_of_members_is_computed_by_the_store()
    {
        const string Head = """{"v":"1.11","shape":"https://linked.cm/shape/core/Person","fields":[{"value":""";
        const string Tail = ",\"customKey\":\"x\"}]}";
        Assert.Equal(Head + """["CONCAT",{"@path":"name"}," (",{"@path":"hobby"},")"]""" + Tail, Person.Select(p => new { X = $"{p.Name} ({p.Hobby})" }).ToJson());
        Assert.Equal(Head + """["CONCAT","born ",["STR",{"@path":"birthDate"}]]""" + Tail, Person.Select(p => new { X = $"born {p.BirthDate}" }).ToJson());
        Assert.Equal(Head + """["STR",{"@path":""}]""" + Tail, Person.Select(p => new { X = p.ToString() }).ToJson());
        Refuses(() => Person.Select(p => new { X = $"{p.Friends}" }), "no text");
        Refuses(() => Person.Select(p => new { X = "of " + p.NickNames }), "no text");
        Refuses(() => Person.Select(p => new { X = $"{p.BirthDate:yyyy}" }), "cannot format");
    }

    [Fact]
    public void What_is_built_on_a_query_in_a_transaction_stays_in_it()
    {
        Assert.All(
            new LinkedQuery[]
            {
                Person.Select().InTransaction("t1").InTransaction("t1"),
                Person.Select().InTransaction("t1").Where(p => p.Name == "Moa"),
                Person.Select().InTransaction("t1").Select(p => p.Name).OrderBy(p => p.Name).Take(1),
                Person.Select().InTransaction("t1").Count(),
                Person.Select().InTransaction("t1").Exists(),
                Person.Select().InTransaction("t1").For("urn:moa").Exists(),
                Person.Update(_ => new Person { Name = "Moa" }).InTransaction("t1").ForAll(),
                Person.Update(_ => new Person { Name = "Moa" }).InTransaction("t1").For("urn:moa"),
                Person.Create(() => new Person { Name = "Moa" }).InTransaction("t1").WithId("urn:a"),
                Person.DeleteAll().InTransaction("t1").Where(p => p.Name == "Moa"),
                Person.Select().InTransaction("t1").GroupBy(p => p.Hobby).Select(g => new { g.Key }),
                Person.Select().GroupBy(p => p.Hobby).Select(g => new { g.Key }).InTransaction("t1").Skip(1),
            },
            query => Assert.EndsWith(",\"txId\":\"t1\"}", query.ToJson(), StringComparison.Ordinal));
    }

    [Fact]
    public void A_patch_keeps_the_order_it_is_given_in()
    {
        var (add, remove) = (GraphContent.Turtle("a"), GraphContent.Turtle("b"));
        Assert.EndsWith(
            """patch":{"delete":{"mediaType":"text/turtle","text":"b"},"insert":{"mediaType":"text/turtle","text":"a"}}}""",
            Graph.PatchContent<DraftGraph>("urn:graph:d").Delete(remove).Insert(add).ToJson(), StringComparison.Ordinal);
        Refuses(() => Graph.PatchContent<DraftGraph>("urn:graph:d"), "needs triples");
        Refuses(() => Graph.PatchContent<DraftGraph>("urn:graph:d").Insert(add).Insert(add), "one text to insert");
        Refuses(() => Graph.Update<DraftGraph>("urn:graph:d", _ => new DraftGraph { AttributedTo = null }).ReplaceContent(add).Insert(add), "replaced already");
    }

    [Fact]
    public void Sets_without_an_order_are_sorted()
    {
        var names = new[] { "c", "a", "b" };
        const string Sorted = """{"name":{"oneOf":["a","b","c"]}}""";
        var (frozen, immutable, once) = (names.ToFrozenSet(), names.ToImmutableHashSet(), names.Where(n => n != ""));
        Expect(p => frozen.Contains(p.Name!), Sorted);
        Expect(p => immutable.Contains(p.Name!), Sorted);
        Expect(p => once.Contains(p.Name!), """{"name":{"oneOf":["c","a","b"]}}""");
    }

    [Fact]
    public void A_field_needs_a_name() =>
        Refuses(() => Person.Select(p => new Dictionary<string, object?> { { "", p.Name } }), "not empty");

    [Fact]
    public void Queries_too_deep_for_the_stack_are_refused()
    {
        var names = Enumerable.Range(0, 100_000).Select(i => $"n{i}").ToArray();
        Assert.Contains("n99999", Person.Select().Where(p => names.Contains(p.Name)).ToJson(), StringComparison.Ordinal);

        // On a stack of its own, as test runners differ.
        Exception? conditions = null, data = null;
        var thread = new Thread(
            () =>
            {
                conditions = Record.Exception(() => names.Take(5000).Aggregate(Person.Select(), (query, name) => query.Where(p => p.Name != name)).ToJson());
                data = Record.Exception(() => Person.Create(names.Aggregate(new Person(), (friend, name) => new Person { Name = name, BestFriend = friend })));
            },
            maxStackSize: 512 * 1024);
        thread.Start();
        thread.Join();
        Assert.Contains("nested too deeply", Assert.IsType<QueryException>(conditions).Message, StringComparison.Ordinal);
        Assert.Contains("nested too deeply", Assert.IsType<QueryException>(data).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Flags_of_the_program_leave_out_a_condition()
    {
        var name = (string?)null;
        Expect(p => (name == null || p.Name == name) && p.Hobby == "Chess", """{"hobby":"Chess"}""");
        Assert.Equal(Person.Select().ToJson(), Person.Select().Where(p => name == null || p.Name == name).ToJson());
    }

    [Fact]
    public void Only_the_id_a_query_is_about_can_use_a_prefix()
    {
        Prefix.Add("ex", "https://data.example.org/");
        Expect(Person.Select().For("ex:moa"), "\"subject\":\"https://data.example.org/moa\",\"one\":true}");
        Expect(Person.Select().For(Node.Ref("ex:moa")), "\"subject\":\"ex:moa\",\"one\":true}");
        Expect(p => p.BestFriend!.Id == "ex:moa", """{"bestFriend":{"@id":"ex:moa"}}""");
        Expect(p => p.BestFriend == Node.Ref("ex:moa"), """{"bestFriend":{"@id":"ex:moa"}}""");
    }

    [Fact]
    public void Paging_follows_LINQ()
    {
        Expect(Person.Select().Skip(10).Take(5), "\"limit\":5,\"offset\":10}");
        Expect(Person.Select().Take(15).Skip(10), "\"limit\":5,\"offset\":10}");
        Expect(Person.Select().Take(5).Take(20), "\"limit\":5}");
    }

    [Fact]
    public void Numbers_do_not_depend_on_the_culture()
    {
        var before = CultureInfo.CurrentCulture;
        var comma = (CultureInfo)CultureInfo.InvariantCulture.Clone();
        comma.NumberFormat.NumberDecimalSeparator = ",";
        comma.NumberFormat.NegativeSign = "~";
        try
        {
            CultureInfo.CurrentCulture = comma;
            Assert.EndsWith("""{"score":{">":-1.5}}}""", Metric.Select().Where(m => m.Score > -1.5m).ToJson(), StringComparison.Ordinal);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    [Theory]
    [InlineData(1e21, "1e+21")]
    [InlineData(123456789012345680000d, "123456789012345680000")]
    [InlineData(0.000001, "0.000001")]
    [InlineData(1e-7, "1e-7")]
    [InlineData(-0.0, "0")]
    [InlineData(5e-324, "5e-324")]
    [InlineData(1.7976931348623157e308, "1.7976931348623157e+308")]
    [InlineData(9007199254740991, "9007199254740991")]
    public void Numbers_are_written_as_JavaScript_writes_them(double number, string text) =>
        Assert.Equal(text, new JsonWriter().Number(number).ToString());

    [Fact]
    public void The_dynamic_form_reads_like_the_typed_one()
    {
        var people = Shapes.Open("https://linked.cm/shape/core/Person");
        Assert.Equal(
            Person.Select(p => new { p.Name, Friends = p.Friends.Each().Name }).Where(p => p.Hobby == "Chess").ToJson(),
            people
                .Select(p => new { Name = p.Get<string>("name"), Friends = p.GetAll<Person>("friends").Each().Name })
                .Where(p => p.Get<string>("hobby") == "Chess")
                .ToJson());
        Assert.Equal(
            Person.Update(p => new Person { Hobby = "Go" }).For("https://data.example.org/moa").ToJson(),
            people.Update(new NodeData { { "hobby", "Go" } }).For("https://data.example.org/moa").ToJson());
    }

    [Fact]
    public async Task Contexts_belong_to_the_flow_that_set_them()
    {
        var query = Person.Select(p => p.Name);
        var both = await Task.WhenAll(Task.Run(() => Mine("a")), Task.Run(() => Mine("b")));
        Assert.Contains("urn:user:a", both[0], StringComparison.Ordinal);
        Assert.Contains("urn:user:b", both[1], StringComparison.Ordinal);
        Assert.Contains("""{"@ctx":"user"}""", query.For(QueryContext.Get("user")).ToJson(), StringComparison.Ordinal);

        async Task<string> Mine(string name)
        {
            using (QueryContext.Set("user", $"urn:user:{name}"))
            {
                await Task.Delay(20);
                return query.For(QueryContext.Get("user")).ToJson();
            }
        }
    }

    [Fact]
    public void A_target_reads_a_context_at_the_call_and_a_removal_when_it_is_written()
    {
        var user = QueryContext.Get<Person>("reader");
        var query = Person.Select().For(user);
        var update = Person.Update(p => new Person { Hobby = "Go" }).For(user);
        var upsert = Person.Upsert(p => new Person { Hobby = "Go" }).For(user);
        UpdateOneQuery removal;
        using (QueryContext.Set("reader", "urn:moa"))
        {
            var later = Person.Select().For(user);
            var several = Person.Select().ForAll(user);
            removal = Person.Update(p => new Person { Friends = p.Friends.Remove(user) }).For(user);
            using (QueryContext.Set("reader", "urn:jinx"))
            {
                Assert.All([query.ToJson(), update.ToJson(), upsert.ToJson()], json => Assert.Contains("""{"@ctx":"reader"}""", json, StringComparison.Ordinal));
                Assert.All([later.ToJson(), several.ToJson()], json => Assert.Contains("urn:moa", json, StringComparison.Ordinal));
                Assert.EndsWith("""{"@remove":["urn:jinx"]}},"targetId":"urn:moa"}""", removal.ToJson(), StringComparison.Ordinal);
            }

            // As a value, and to delete, it stays the name, as in core.
            Expect(p => p.BestFriend == user, """{"bestFriend":{"@ctx":"reader"}}""");
            Assert.Contains("""[{"@ctx":"reader"}]""", Person.Delete(user).ToJson(), StringComparison.Ordinal);
        }

        Assert.Throws<UnresolvedContextException>(() => Person.Select().ForAll(user).ToJson());
        Assert.Contains("QueryContext.Set", Assert.Throws<UnresolvedContextException>(removal.ToJson).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_built_query_does_not_change_with_the_lists_it_was_given()
    {
        var names = new List<string> { "Moa" };
        var nodes = new List<string> { "urn:moa" };
        var friend = new Person { Name = "Jinx" };
        var data = new NodeData { { "nickNames", names }, { "friends", new[] { friend } } };
        LinkedQuery[] queries =
        [
            Person.Select().Where(p => names.Contains(p.Name!)), Person.Select().ForAll(nodes), Person.Create(data),
            Person.Create(() => new Person { NickNames = names, BestFriend = friend }),
        ];
        var before = queries.Select(q => q.ToJson()).ToArray();
        names.Add("Quinn");
        nodes.Add("urn:quinn");
        friend.Name = "Quinn";
        data["name"] = "Quinn";
        Assert.Equal(before, queries.Select(q => q.ToJson()));
    }

    [Fact]
    public void A_set_as_the_key_of_groups_is_refused()
    {
        var error = Assert.Throws<QueryException>(() => Article.Select().GroupBy(a => new { a.Title, a.Topics }));
        Assert.Contains("write `a.Topics.Each()`", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void The_key_of_a_group_is_one_value()
    {
        var byFriend = Person.Select().GroupBy(p => p.Friends.Each()).Where(g => g.Key == Entity("p2")).Select(g => new { Friend = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"friends":{"@id":"linked://tmp/entities/p2"}}""", byFriend.ToJson(), StringComparison.Ordinal);
        var otherFriend = Person.Select().GroupBy(p => p.Friends.Each()).Select(g => new { Friend = g.Key, Count = g.Count() }).Where(r => r.Friend != Entity("p2"));
        Assert.Contains("""having":{"not":{"friends":{"@id":"linked://tmp/entities/p2"}}}""", otherFriend.ToJson(), StringComparison.Ordinal);
        var byType = Article.Select().GroupBy(a => a.Types().Each()).Where(g => g.Key == Entity("t")).Select(g => new { Type = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"$type":{"@id":"linked://tmp/entities/t"}}""", byType.ToJson(), StringComparison.Ordinal);
        var byTopic = Article.Select().GroupBy(a => a.Topics.Each()).Where(g => g.Key == Entity("t")).Select(g => new { Topic = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"topics":{"@id":"linked://tmp/entities/t"}}""", byTopic.ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Names_that_are_whole_numbers_come_first_as_in_a_JavaScript_object()
    {
        var json = Person.Select(p => new Dictionary<string, object?> { { "b", p.Name }, { "10", p.Hobby }, { "01", p.Name }, { "2", p.BirthDate } }).ToJson();
        Assert.EndsWith(
            """fields":[{"birthDate":{"customKey":"2"}},{"hobby":{"customKey":"10"}},{"name":{"customKey":"b"}},{"name":{"customKey":"01"}}]}""",
            json, StringComparison.Ordinal);
    }

    [Fact]
    public void A_property_for_nodes_and_literals_is_compared_with_either()
    {
        const string Head = """{"v":"1.11","shape":"https://linked.cm/shape/field-notes/Article","where":""";
        Assert.Equal(Head + """{"sources":"Archive"}}""", Article.Select().Where(a => a.Sources.Contains("Archive")).ToJson());
        Assert.Equal(
            Head + """{"sources.as(Shape).some":{"":{"@id":"https://example.org/field/Archive"}}}}""",
            Article.Select().Where(a => a.Sources.Contains(Node.Ref(Field("Archive")))).ToJson());
        Assert.Equal(
            Head + """{"sources.as(Person).some":{"name":"Moa"}}}""",
            Article.Select().Where(a => a.Sources.OfType<Person>().Any(p => p.Name == "Moa")).ToJson());
    }

    [Fact]
    public void A_query_can_choose_between_nodes()
    {
        ExpectFields(Person.Select(p => new { X = p.FirstPet ?? (Shape?)p.BestFriend }), """[{"value":["COALESCE",{"@path":"firstPet"},{"@path":"bestFriend"}],"customKey":"x"}]""");
        ExpectFields(
            Person.Select(p => new { X = p.Name == "Moa" ? p.BestFriend : p }),
            """[{"value":["IF",["=",{"@path":"name"},"Moa"],{"@path":"bestFriend"},{"@path":""}],"customKey":"x"}]""");
        Refuses(() => Person.Select(p => new { Friend = p.Name == "Moa" ? p.BestFriend : null }), "cannot give null");
    }

    [Fact]
    public void A_size_can_stand_wherever_a_number_can()
    {
        // Core has no text for most of these, and reads the JSON as it was meant.
        ExpectFields(Person.Select(p => new { N = p.Friends.Count + 1 }), """[{"value":["+",["count",{"@path":"friends"}],1],"customKey":"n"}]""");
        ExpectFields(Person.Select(p => new { N = "n=" + p.Friends.Count }), """[{"value":["CONCAT","n=",["STR",["count",{"@path":"friends"}]]],"customKey":"n"}]""");
        ExpectFields(Person.Select(p => new { N = p.Friends.Count + " friends" }), """[{"value":["CONCAT",["STR",["count",{"@path":"friends"}]]," friends"],"customKey":"n"}]""");
        ExpectFields(Person.Select(p => new { N = p.Name + p.Friends.Count }), """[{"value":["CONCAT",{"@path":"name"},["STR",["count",{"@path":"friends"}]]],"customKey":"n"}]""");
        ExpectFields(Person.Select(p => new { N = p.Hobby == null ? 0 : p.Friends.Count }),
            """[{"value":["IF",["not",["BOUND",{"@path":"hobby"}]],0,["count",{"@path":"friends"}]],"customKey":"n"}]""");
        ExpectFields(Person.Select(p => p.NickNames.Where(n => n.Contains("a")).Count()),
            """[{"nickNames":{"aggregation":"count","where":["CONTAINS",{"@path":""},"a"],"whereIndex":0}}]""");
        Expect(p => p.Name!.Length > p.Friends.Count, """[">",["STRLEN",{"@path":"name"}],["count",{"@path":"friends"}]]""");
        Expect(p => p.Name == p.Friends.Count.ToString(), """{"name":["STR",["count",{"@path":"friends"}]]}""");

        Expect(p => new[] { p.NickNames.Count }.Contains(p.Friends.Count), """["in",["count",{"@path":"friends"}],["count",{"@path":"nickNames"}]]""");
        Expect(p => p.Friends.Any(f => new[] { f.Friends.Count.ToString(), "x" }.Contains(f.Name)), """{"friends.some":{"name":{"oneOf":[["STR",["count",{"@path":"friends"}]],"x"]}}}""");

        // But nothing that is computed is looked for in a list with one.
        Refuses(() => Person.Select().Where(p => new[] { p.Friends.Count, 2 }.Contains(p.Name!.Length)), "Compare the two");
    }

    /// <summary>C# takes the two for the same, and so do its tools, which write one as the other.</summary>
    [Fact]
    public void Not_equal_is_the_negation_of_equal()
    {
        Same(p => p.IsRealPerson != true, p => !(p.IsRealPerson == true), """{"not":{"isRealPerson":true}}""");
        Same(p => p.Name != "Moa", p => !(p.Name == "Moa"), """{"not":{"name":"Moa"}}""");
        Same(p => "Moa" != p.Name, p => !("Moa" == p.Name), """{"not":{"name":"Moa"}}""");
        Same(p => p.BestFriend!.Name != p.Name, p => !(p.BestFriend!.Name == p.Name), """{"not":{"bestFriend.name":{"@path":"name"}}}""");
        Same(p => p.NickNames.Each() != "S", p => !(p.NickNames.Each() == "S"), """{"not":{"nickNames":"S"}}""");
        Same(p => p.BestFriend != Entity("p2"), p => !(p.BestFriend == Entity("p2")), """{"not":{"bestFriend":{"@id":"linked://tmp/entities/p2"}}}""");
        Same(p => p.Friends.Each() != Entity("p2"), p => !(p.Friends.Each() == Entity("p2")), """{"friends.none":{"":{"@id":"linked://tmp/entities/p2"}}}""");
        Same(p => p.Friends.Any() != true, p => !(p.Friends.Any() == true), """{"friends.none":["BOUND",{"@path":""}]}""");
        Where(p => p.Hobby != null, """["BOUND",{"@path":"hobby"}]""");

        static void Same(Expression<Func<Person, bool>> one, Expression<Func<Person, bool>> other, string condition)
        {
            Where(one, condition);
            Where(other, condition);
        }
    }

    /// <summary>Core's <c>neq</c>: there is a value, and it is another.</summary>
    [Fact]
    public void Another_value_is_asked_for_by_name()
    {
        Where(p => Expr.HasOther(p.Name, "Moa"), """{"name":{"!=":"Moa"}}""");
        Where(p => Expr.HasOther(p.NickNames.Each(), "S"), """{"nickNames":{"!=":"S"}}""");
        Where(p => !Expr.HasOther(p.Name, p.Hobby), """{"not":{"name":{"!=":{"@path":"hobby"}}}}""");
        Assert.Contains(
            "p.BestFriend != null &&", Assert.Throws<QueryException>(() => Person.Select().Where(p => Expr.HasOther(p.BestFriend, Entity("p2")))).Message,
            StringComparison.Ordinal);
        string? nothing = null;
        Assert.Contains(
            "!= null", Assert.Throws<QueryException>(() => Person.Select().Where(p => Expr.HasOther(p.Name, nothing))).Message, StringComparison.Ordinal);
    }

    /// <summary>One <c>^</c> for each scope of the JSON, also for those the C# does not show.</summary>
    [Fact]
    public void A_path_can_start_at_a_node_around()
    {
        Where(p => p.Friends.Any(f => f.Id == p.Id), """{"friends.some":{"":{"@path":"^"}}}""");
        Where(p => p.Friends.All(f => f.BestFriend != p.BestFriend), """{"friends.every":{"not":{"bestFriend":{"@path":"^.bestFriend"}}}}""");
        Where(p => p.Friends.Contains(p), """{"friends.some":{"":{"@path":"^"}}}""");
        Where(p => p.Friends.Any(f => f.Friends.Contains(p)), """{"friends.some":{"friends.some":{"":{"@path":"^.^"}}}}""");
        Where(p => p.Friends.Any(f => p.Friends.Contains(f)), """{"friends.some":{"^.friends.some":{"":{"@path":"^"}}}}""");
        Where(p => p.Friends.Any(f => new[] { p.Name, "Moa" }.Contains(f.Name)), """{"friends.some":{"name":{"oneOf":[{"@path":"^.name"},"Moa"]}}}""");
        Where(p => p.Friends.Any(f => (p.Name == "a" ? f.Name : "b") == "x"), """{"friends.some":["=",["IF",["=",{"@path":"^.name"},"a"],{"@path":"name"},"b"],"x"]}""");
        Where(p => p.NickNames.Any(n => n == p.Name), """{"nickNames":{"@path":"name"}}""");
        Where(
            p => p.Friends.Where(f => f.Name != p.Name).Where(f => f.Hobby == p.Hobby).Each().Pets.OfType<Dog>().Any(d => d.BestFriend != p.FirstPet),
            """{"friends.some":{"and":[{"pets.as(Dog).some":{"not":{"bestFriend":{"@path":"^.^.firstPet"}}}},{"and":[{"not":{"name":{"@path":"^.name"}}},{"hobby":{"@path":"^.hobby"}}]}]}}""");
        ExpectFields(
            Person.Select(p => p.NickNames.Where(n => n != p.Name)),
            """[{"nickNames":{"where":{"not":{"":{"@path":"^.name"}}},"whereIndex":0}}]""");
        ExpectFields(
            Person.Select(p => p.Friends.Select(f => new { Pets = f.Pets.Where(x => x.BestFriend == p.FirstPet).Select(x => new { Of = p.Name, By = f.Name }), All = Expr.Count() })),
            """[{"friends":[{"pets":{"customKey":"pets","where":{"bestFriend":{"@path":"^.^.firstPet"}},"whereIndex":0,"fields":[{"value":{"@path":"^.^.name"},"customKey":"of"},{"value":{"@path":"^.name"},"customKey":"by"}]}},{"value":["count",{"@path":""}],"customKey":"all"}]}]""");
        Assert.EndsWith(
            ""","where":{"friends.every":{"^.hobby":"Chess"}}}""", Person.DeleteWhere(p => p.Friends.All(f => p.Hobby == "Chess")).ToJson(), StringComparison.Ordinal);
    }

    private static void Where(Expression<Func<Person, bool>> condition, string json) =>
        Assert.EndsWith($",\"where\":{json}}}", Person.Select().Where(condition).ToJson(), StringComparison.Ordinal);

    [Fact]
    public void A_component_and_a_merged_set_keep_the_nodes_their_paths_start_at()
    {
        var mates = Person.Select(p => p.Friends.Where(f => f.Hobby == p.Hobby).Select(f => new { f.Name, Of = p.Name }));
        ExpectFields(
            Person.Select(p => p.Friends.Select(f => f.Friends.PreloadFor(mates))),
            """[{"friends":[{"friends":[{"friends":{"where":{"hobby":{"@path":"^.hobby"}},"whereIndex":0,"fields":[{"name":{"customKey":"name"}},{"value":{"@path":"^.name"},"customKey":"of"}]}}]}]}]""");
        Assert.EndsWith(
            """[{"friends":["name",{"value":{"@path":"^.name"},"customKey":"of"},{"value":{"@path":"^.hobby"},"customKey":"with"}]}]}""",
            FieldSet.Merge(
                FieldSet.For<Person>(p => p.Friends.Select(f => new object?[] { f.Name })),
                FieldSet.For<Person>(p => p.Friends.Select(f => new { Of = p.Name })),
                FieldSet.For<Person>(p => p.Friends.Select(f => new { Of = p.Name, With = p.Hobby }))).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_sub_select_has_no_nodes_and_sets_of_the_nodes_around()
    {
        const string Reason = "single values of the nodes around it";
        Refuses(() => Person.Select(p => p.Friends.Select(f => new { f.Name, p.Id })), Reason);
        Refuses(() => Person.Select(p => p.Friends.Select(f => p.Friends.Select(g => g.Name))), Reason);
        Refuses(() => Person.Select(p => p.Friends.Select(f => p.Friends.Each().Name)), Reason);
        Refuses(() => Person.Select(p => p.Friends.OrderBy(f => p.Name).Select(f => f.Name)), "a property of its own members");

        // The JSON has a form for it, but the answer has one place for the two.
        var clash = Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, p.Name }));
        Assert.EndsWith("""["name",{"value":{"@path":"^.name"}}]}]}""", clash.ToJson(), StringComparison.Ordinal);
        Assert.Contains("'name' in the answer", (await Assert.ThrowsAsync<QueryException>(() => clash.ExecAsync(new RecordingDataset()))).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Match_is_a_relation_nobody_declares()
    {
        Assert.EndsWith(
            """{"friends.some":{"":{"@path":"^.match(Article).author"}}}}""",
            Person.Select().Where(p => p.Friends.Contains(Article.Match().Each().Author!)).ToJson(), StringComparison.Ordinal);
        ExpectFields(Person.Select(p => Pet.Match().OfType<Dog>().Each().GuardDogLevel), """["match(Pet).as(Dog).guardDogLevel"]""");
        ExpectFields(
            Person.Select(p => p.Friends.Select(f => Linked<Article>.Match(a => a.Author == p).Each().Title)),
            """[{"friends":[{"match(Article).title":{"where":{"author":{"@path":"^.^"}},"whereIndex":0}}]}]""");
        ExpectFields(Person.Select(p => new { N = Shape.Match().Count }), """[{"match(Shape)":{"aggregation":"count","customKey":"n"}}]""");
        Assert.EndsWith(
            """[{"propertyPaths":[["https://linked.cm/shape/core/Shape.$match/https://linked.cm/shape/field-notes/Article","https://linked.cm/shape/field-notes/Article.title"]]}]}""",
            Person.Select().MinusHaving(p => Article.Match().Each().Title).ToJson(), StringComparison.Ordinal);

        Refuses(() => Person.Update(p => new Person { Name = Article.Match().Each().Title }).For("urn:p"), "belongs in a select or a condition");
        Refuses(() => Person.Update(p => new Person { Friends = Person.Match().Add(Node.Ref<Person>("urn:p")) }).For("urn:p"), "Match()");
        Refuses(() => Person.Select().GroupBy(p => Article.Match(a => a.Author == p).Each().Title).Select(g => new { g.Key, N = g.Count() }), "filter");
        Refuses(() => Person.Select().Where(p => p.Name == Article.Match(a => a.Author == p).Each().Title), "filtered set");
    }

    /// <summary>Wherever a value can be given, a path of the node around is it as well, also one through a relation.</summary>
    [Fact]
    public void Every_function_takes_a_path_of_the_node_around()
    {
        Expression<Func<Person, bool>>[] conditions =
        [
            p => p.Friends.Any(f => f.Name == p.BestFriend!.Name),
            p => p.Friends.Any(f => f.Name != p.BestFriend!.Name),
            p => p.Friends.Any(f => f.Name!.Contains(p.BestFriend!.Name!)),
            p => p.Friends.Any(f => f.Name!.StartsWith(p.BestFriend!.Name!)),
            p => p.Friends.Any(f => f.Name!.EndsWith(p.BestFriend!.Name!)),
            p => p.Friends.Any(f => f.NickNames.Contains(p.BestFriend!.Name)),
            p => p.Friends.Any(f => f.Name!.CompareTo(p.BestFriend!.Name) > 0),
            p => p.Friends.Any(f => f.Name + p.BestFriend!.Name == "x"),
            p => p.Friends.Any(f => $"{f.Name} {p.BestFriend!.Name}" == "x"),
            p => p.Friends.Any(f => (f.Name ?? p.BestFriend!.Name) == "x"),
            p => p.Friends.Any(f => (f.Name == "a" ? p.BestFriend!.Name : f.Name) == "x"),
            p => p.Friends.Any(f => new[] { "a", p.BestFriend!.Name }.Contains(f.Name)),
            p => p.Friends.Any(f => Expr.NotOneOf(f.Name, "a", p.BestFriend!.Name)),
            p => p.Friends.Any(f => Expr.Concat(f.Name, p.BestFriend!.Name) == "x"),
            p => p.Friends.Any(f => Expr.FirstDefined(f.Name, p.BestFriend!.Name) == "x"),
            p => p.Friends.Any(f => Expr.Before(f.Name!, p.BestFriend!.Name!) == "x"),
            p => p.Friends.Any(f => Expr.After(f.Name!, p.BestFriend!.Name!) == "x"),
            p => p.Friends.Any(f => p.BestFriend!.Name!.ToUpper() == f.Name),
            p => p.Friends.Any(f => p.BestFriend!.Name!.Length > f.Name!.Length),
            p => p.Friends.Any(f => p.BestFriend!.Name == null),
            p => Article.Match().Any(a => a.Title == p.BestFriend!.Name),
            p => p.Friends.Where(f => f.Name == p.BestFriend!.Name).Any(),
        ];
        Assert.All(conditions, c =>
        {
            var json = Person.Select().Where(c).ToJson();
            Assert.Contains("\"^.bestFriend.name\"", json, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void Paths_that_share_a_name_end_at_one_node()
    {
        const string Requires = "\"requires\":[\"sharedNodes\"]";
        Shared(
            Person.Select(p => new object[] { p.Friends.SharedAs("m").Where(f => f.Name == "x").Select(f => f.Name).Take(2), Article.Match().SharedAs("m") }),
            """[{"friends":{"sharedAs":"m","where":{"name":"x"},"whereIndex":0,"limit":2,"fields":["name"]}},{"match(Article)":{"sharedAs":"m"}}]""");
        Shared(Person.Select(p => p.Friends.Select(f => f.Name).SharedAs("m")), """[{"friends":{"sharedAs":"m","fields":["name"]}}]""");
        Shared(Person.Select(p => p.Pets.OfType<Dog>().SharedAs("m")), """[{"pets":{"sharedAs":"m"}}]""");
        Assert.Contains(Requires, Person.Select(p => p.Friends.PreloadFor(Person.Select(f => f.Hobby.SharedAs("h")))).ToJson(), StringComparison.Ordinal);
        Assert.Contains(
            "\"requires\":[\"sharedNodes\",\"groupBy\",\"min\"]",
            Person.Select().GroupBy(p => p.Hobby.SharedAs("h")).Select(g => new { g.Key, F = g.Min(p => p.Name) }).ToJson(), StringComparison.Ordinal);

        static void Shared(LinkedQuery query, string fields) => Expect(query, $"\"op\":\"select\",{Requires},\"fields\":{fields}}}");

        // Where nothing is selected, the name says nothing.
        Assert.DoesNotContain("shared", Person.Select().OrderBy(p => p.Hobby.SharedAs("h")).MinusHaving(p => p.Hobby.SharedAs("h")).ToJson(), StringComparison.Ordinal);
        Assert.DoesNotContain("shared", Person.Select(p => p.Hobby.SharedAs("h")!.Length).Where(p => p.Friends.SharedAs("h").Any()).ToJson(), StringComparison.Ordinal);

        Refuses(() => Person.Select(p => p.Friends.SharedAs("m").Count), "is counted has no name");
        Refuses(() => Person.Select(p => p.Friends.Select(f => p.Hobby.SharedAs("h"))), "next to the sub-select");
        Refuses(() => Person.Select(p => p.Name!.ToUpper().SharedAs("h")), "the end of a path");
        Assert.Throws<QueryException>(() => FieldSet.For<Person>().Under("bestFriend", FieldSet.For<Person>().AddShared("h", "hobby")));
    }

    [Fact]
    public void Two_fields_with_one_name_are_refused()
    {
        Refuses(() => Person.Select(p => new { p.Name, name = p.Hobby }), "p.Name and p.Hobby", "'name'");
        Refuses(() => Person.Select(p => new Dictionary<string, object?> { { "a", p.Name }, { "a", p.Hobby } }), "p.Name and p.Hobby");
        Refuses(() => Person.Select(p => p.Friends.Select(f => new { f.Name, name = f.Hobby })), "f.Name and f.Hobby");
        Refuses(() => Person.Select().GroupBy(p => p.Hobby).Select(g => new { N = g.Count(), n = g.Key }), "'n'");
    }

    [Fact]
    public void What_only_CSharp_knows_about_a_value_is_refused()
    {
        Refuses(() => Article.Select().Where(a => a.Status > ArticleStatus.Draft), "enum is stored as its text");
        Refuses(() => Article.Select().Where(a => (int)a.Status! + 1 == 2), "enum is stored as its text");
        Refuses(() => Article.Select().OrderBy(a => a.Status), "enum is stored as its text");
        Refuses(() => Article.Select().GroupBy(a => a.Code).Select(g => new { g.Key, S = g.Max(a => a.Status) }), "enum is stored as its text");
        Assert.EndsWith("""sortBy":[{"status":"ASC"}]}""", Article.Select().OrderBy(a => a.Get<string>("status")).ToJson(), StringComparison.Ordinal);

        string[] names = ["Moa"];
        object[] sets =
        [
            new HashSet<string?>(names, StringComparer.OrdinalIgnoreCase), new SortedSet<string?>(names, StringComparer.OrdinalIgnoreCase),
            names.ToFrozenSet(StringComparer.OrdinalIgnoreCase), ImmutableHashSet.Create<string?>(StringComparer.OrdinalIgnoreCase, names),
        ];
        Assert.All(sets.Cast<IEnumerable<string?>>(), set => Refuses(() => Person.Select().Where(p => set.Contains(p.Name)), "comparer of its own"));

        object[] plain =
        [
            new HashSet<string?>(names), new HashSet<string?>(names, StringComparer.Ordinal), names.ToFrozenSet(), new SortedSet<string?>(names),
            ImmutableHashSet.Create<string?>(names), ImmutableSortedSet.Create<string?>(names), names.ToList(),
        ];
        Assert.All(plain.Cast<IEnumerable<string?>>(), set => Expect(p => set.Contains(p.Name), """{"name":{"oneOf":["Moa"]}}"""));
    }

    [Fact]
    public void Text_functions_read_the_IRI_of_a_node_as_text()
    {
        ExpectFields(Person.Select(p => new { A = Expr.After(p.BestFriend!.Id, "#") }), """[{"value":["STRAFTER",["STR",{"@path":"bestFriend"}],"#"],"customKey":"a"}]""");
        ExpectFields(Person.Select(p => new { A = Expr.Before(p.Id, "#") }), """[{"value":["STRBEFORE",["STR",{"@path":""}],"#"],"customKey":"a"}]""");
        ExpectFields(Person.Select(p => new { A = Expr.Sha256(p.Id) }), """[{"value":["SHA256",["STR",{"@path":""}]],"customKey":"a"}]""");
        ExpectFields(Person.Select(p => new { A = Expr.Md5(p.Name) }), """[{"value":["MD5",{"@path":"name"}],"customKey":"a"}]""");
    }

    [Fact]
    public void A_method_of_the_program_runs_once()
    {
        var calls = 0;
        Func<string> next = () => $"n{++calls}";
        Expect(p => p.Name == next(), """{"name":"n1"}""");
        Expect(p => new[] { next() }.Contains(p.Name), """{"name":{"oneOf":["n2"]}}""");
        Assert.Contains("""{"name":"n3"}""", Person.Update(p => new Person { Name = next() }).ForAll().ToJson(), StringComparison.Ordinal);
        Assert.Contains("\"urn:n4\"", Person.Update(p => new Person { BestFriend = Node.Ref<Person>("urn:" + next()) }).ForAll().ToJson(), StringComparison.Ordinal);
        Assert.Equal(4, calls);
    }

    [Fact]
    public void Refusals_come_when_the_query_is_built()
    {
        Func<LinkedQuery>[] mistakes =
        [
            () => Person.Select().Where(p => p.Name == "Moa" || p.Get<bool>("bestFriend")),
            () => Metric.Select().Where(m => m.Views == long.MaxValue),
            () => Metric.Select(m => new { X = m.Rating * double.NaN }),
            () => Person.Select(p => new { X = p.Friends.Any(f => f.Name == "Moa") ? 1 : 2 }),
            () => Person.DeleteWhere(p => p.Friends.Any(f => f.Name == "Moa") == p.IsRealPerson),
        ];
        Assert.All(mistakes, mistake => Assert.Throws<QueryException>(mistake));
    }

    [Fact]
    public void An_IRI_cannot_depend_on_the_node()
    {
        Refuses(() => Person.Select().Where(p => p.BestFriend == Node.Ref<Person>("urn:" + p.Name)), "Ref(");
        Refuses(() => Person.Select().Where(p => p.Id == Node.Ref("urn:" + p.Name).Id), "Ref(");
        Refuses(() => Person.Update(p => new Person { BestFriend = new Person { Id = "urn:" + p.Name } }).ForAll(), "Id");
    }

    [Fact]
    public void Contexts_can_end_in_any_order()
    {
        var first = QueryContext.Set("order", "urn:1");
        var second = QueryContext.Set("order", "urn:2");
        first.Dispose();
        Assert.Equal("urn:2", QueryContext.Find("order"));
        second.Dispose();
        Assert.Null(QueryContext.Find("order"));
        using var third = QueryContext.Set("order", "urn:3");
        second.Dispose();
        Assert.Equal("urn:3", QueryContext.Find("order"));
    }

    [Fact]
    public void A_property_of_a_context_needs_no_value_yet()
    {

        // The class says which properties there are, so no value is needed yet.
        Expect(p => p.Name == QueryContext.Get<Person>("nobody").Name, """{"name":{"@ctx":"nobody","@path":"name"}}""");
        using var scope = QueryContext.Set("somebody", Node.Ref<Person>("urn:moa"));
        Expect(p => p.Name == QueryContext.Get<Person>("somebody").Name, """{"name":{"@ctx":"somebody","@path":"name"}}""");
    }

    [Fact]
    public void The_size_of_a_set_of_a_context_is_a_value()
    {
        const string Size = """["count",{"@ctx":"counted","@path":"friends"}]""";
        var user = QueryContext.Get<Person>("counted");
        Expect(p => user.Friends.Count > 1, $"""[">",{Size},1]""");
        Expect(p => p.Friends.Count > user.Friends.Count, $$"""[">",["count",{"@path":"friends"}],{{Size}}]""");
        Expect(p => user.NickNames.Any(), """[">",["count",{"@ctx":"counted","@path":"nickNames"}],0]""");
        Expect(p => user.Name == "Moa", """["=",{"@ctx":"counted","@path":"name"},"Moa"]""");
        ExpectFields(Person.Select(p => new { N = user.Friends.Count }), $$"""[{"value":{{Size}},"customKey":"n"}]""");
        Assert.Contains($"\"where\":[\">\",{Size},1]", Person.DeleteWhere(p => user.Friends.Count > 1).ToJson(), StringComparison.Ordinal);
        Assert.Contains(
            """{"count":["count",{"@ctx":"counted","@path":"as(Person).friends"}]}""",
            Metric.Update(m => new Metric { Count = user.Friends.Count }).For("urn:m").ToJson(), StringComparison.Ordinal);

        // A single value keeps its context as well.
        ExpectFields(Person.Select(p => new { N = user.Name!.ToUpper() }), """[{"value":["UCASE",{"@ctx":"counted","@path":"name"}],"customKey":"n"}]""");
        Expect(p => new[] { user.Friends.Count, 2 }.Contains(p.Friends.Count), $$"""["in",["count",{"@path":"friends"}],{{Size}},2]""");
        Refuses(() => Person.Select().Where(p => new[] { user.Friends.Count, 2 }.Contains(p.Name!.Length)), "Compare the two");
        Refuses(() => Person.Select().OrderBy(p => user.Friends.Count), "cannot be sorted by");
        Refuses(() => Person.Select().OrderBy(p => user.Name), "cannot be sorted by");
        Refuses(() => Person.Select().Where(p => user.BestFriend!.Friends.Count > 1), "own properties only");
    }

    [Fact]
    public void The_highest_of_a_context_is_refused_everywhere()
    {
        const string Reason = "reads values and sizes";
        var metric = QueryContext.Get<Metric>("measured");
        var user = QueryContext.Get<Person>("counted");
        Refuses(() => Person.Select().Where(p => metric.Scores.Max() > 1), Reason);
        Refuses(() => Person.Select().Where(p => Expr.Min(metric.Scores) != null), Reason);
        Refuses(() => Person.Select().Where(p => user.Friends.Max(f => f.BirthDate) > DateTime.UnixEpoch), "of a context");
        Refuses(() => Person.Select(p => new { N = metric.Scores.Max() }), Reason);
        Refuses(() => Metric.Update(m => new Metric { Score = metric.Scores.Min() }), Reason);
    }

    [Fact]
    public void A_group_reads_nothing_of_a_context()
    {
        var user = QueryContext.Get<Person>("counted");
        var groups = Person.Select().GroupBy(p => p.Hobby);
        Refuses(() => groups.Select(g => new { g.Key, N = user.Friends.Count }), "neither a key nor an aggregate");
        Refuses(() => groups.Select(g => new { g.Key }).OrderBy(r => user.Friends.Count), "sorted by a field");
        Refuses(() => groups.Where(g => g.Count() > user.Friends.Count).Select(g => new { g.Key, N = g.Count() }), "fields of their row only");
    }

    [Fact]
    public void After_One_there_is_nothing_to_skip()
    {
        Refuses(() => Person.Select().One().Skip(1), "Skip first");
        Refuses(() => Person.Select().Take(2).Skip(2), "Skip first");
        Refuses(() => Person.Select(p => p.Friends.Take(2).Skip(3).Select(f => f.Name)), "Skip first");
        Assert.EndsWith("""limit":1,"offset":1,"one":true}""", Person.Select().Skip(1).One().ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Deep_queries_are_refused_from_every_entry()
    {
        var p = Expression.Parameter(typeof(Person), "p");
        Expression<Func<Person, bool>> any = x => x.Friends.Any(f => f.Name == "Moa");
        Expression name = Expression.Property(p, nameof(Person.Name));
        Expression text = name;
        Expression test = new Swap(any.Parameters[0], p).Visit(any.Body)!;
        for (var i = 0; i < 20_000; i++)
        {
            text = Expression.Call(text, typeof(string).GetMethod("ToUpper", [])!);
            test = Expression.OrElse(test, Expression.Equal(name, Expression.Constant("x")));
        }

        Func<LinkedQuery>[] queries =
        [
            () => Person.Select().Where(Expression.Lambda<Func<Person, bool>>(test, p)),
            () => Person.DeleteWhere(Expression.Lambda<Func<Person, bool>>(Expression.Not(test), p)),
            () => Person.Select(Expression.Lambda<Func<Person, object?>>(text, p)),
            () => Person.Select().OrderBy(Expression.Lambda<Func<Person, string?>>(text, p)),
            () => Person.Select().GroupBy(Expression.Lambda<Func<Person, string?>>(text, p)).Select(g => new { g.Key }),
        ];
        Exception? failure = null;
        var guarded = new Thread(
            () =>
            {
                try
                {
                    Assert.All(queries, query => Assert.Contains("deep", Assert.Throws<QueryException>(query).Message, StringComparison.Ordinal));
                }
                catch (Exception error)
                {
                    failure = error;
                }
            },
            256 * 1024);
        guarded.Start();
        guarded.Join();
        Assert.Null(failure);
    }

    [Fact]
    public void Field_sets_refuse_what_core_would_garble()
    {
        var name = FieldSet.For<Person>("name");
        var upper = FieldSet.For<Person>(p => p.Name!.ToUpper());
        var chess = FieldSet.For<Person>(p => p.Friends.Where(f => f.Hobby == "Chess"));
        Assert.EndsWith("""["name",{"value":["UCASE",{"@path":"name"}]}]}""", FieldSet.Merge(name, upper, upper).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(
            """[{"value":["UCASE",{"@path":"name"}]},{"value":["LCASE",{"@path":"name"}]}]}""",
            upper.Add(FieldSet.For<Person>(p => p.Name!.ToLower())).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith("""["friends",{"friends":{"where":{"hobby":"Chess"},"whereIndex":0}}]}""", FieldSet.Merge(FieldSet.For<Person>("friends"), chess).ToJson(), StringComparison.Ordinal);
        Assert.Throws<QueryException>(() => FieldSet.Merge(
            FieldSet.For<Person>(p => p.Friends.Take(1).Select(f => f.Name)), FieldSet.For<Person>(p => p.Friends.Take(2).Select(f => f.Hobby))));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", upper));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", chess));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", FieldSet.For<Person>(p => new { Called = p.Name })));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", FieldSet.For<Person>(p => p.Friends.Count)));
    }

    [Fact]
    public async Task A_dataset_receives_the_envelope()
    {
        var dataset = new RecordingDataset();
        var query = Person.Select(p => p.Name).Take(1);

        Assert.Empty(await query.ExecAsync(dataset));
        Assert.Equal([query.ToJson()], dataset.Envelopes);
        await Assert.ThrowsAsync<QueryException>(() => Person.Update(p => new Person { Name = "x" }).ExecAsync(dataset));
        Assert.Single(dataset.Envelopes);
    }

    [Fact]
    public void Mistakes_name_the_part_that_cannot_be_translated()
    {
        Refuses(() => Person.Select().Where(p => p.Name!.Trim() == "Moa"), "`p.Name.Trim()`", "ToLower");
        Refuses(() => Metric.Select().Where(m => m.Count / 2 == 1), "m.Count / ", "(decimal)");
        Refuses(() => Person.Select().Where(p => p.FirstPet is Dog), "p.Types()");
        Refuses(() => Person.Select().Where(p => string.IsNullOrEmpty(p.Name)), "p.Name == null");
        Refuses(() => Person.Select().Where(p => p.Name!.Contains("moa", StringComparison.OrdinalIgnoreCase)), "ToLower()");
        Refuses(() => Person.Select().Where(p => Regex.IsMatch(p.Name!, "a", RegexOptions.ECMAScript)), "IgnoreCase");
        Refuses(() => Metric.Select().Where(m => m.Views == long.MaxValue), "9223372036854775807");
        Refuses(() => Metric.Select().Where(m => m.Rating > double.NaN), "NaN");
        Refuses(() => Person.Select().OrderBy(p => p.Friends.Count), "Group first");
        Refuses(() => Person.Select().GroupBy(p => p.Hobby).Select(g => new { g.Key, Names = g.Select(p => p.Name) }), "keys and aggregates only");

        string?[] some = ["Moa", null];
        Refuses(() => Person.Select().Where(p => some.Contains(p.Name)), "the list holds a null");
        Refuses(() => Person.Select(p => new { X = p.Name == "Moa" ? p.Hobby : null }), "cannot give null");
        Refuses(() => Person.Select(p => new { X = p.Name ?? null }), "cannot give null");
        Refuses(() => Person.Delete((string?)null!), "null in the place of a node");
        Assert.DoesNotContain("Convert", Assert.Throws<QueryException>(() => Metric.Select().Where(m => m.Count / 2d % 2 == 1)).Message, StringComparison.Ordinal);

        // Names the compiler makes up do not appear.
        var name = "Moa";
        var error = Assert.Throws<QueryException>(() => Person.Select().Where(p => p.Name!.PadLeft(3) == name).ToJson());
        Assert.DoesNotContain("<>", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Functions_of_a_query_do_not_run_outside_one() => Assert.Throws<NotSupportedException>(() => Expr.Now());

    private static string Suffixed(string text) => text + "a";

    private static void Expect(Expression<Func<Person, bool>> condition, string where) =>
        Assert.Equal($"{Head}\"where\":{where}}}", Person.Select().Where(condition).ToJson());

    private static void Expect(LinkedQuery query, string end) => Assert.Equal(Head + end, query.ToJson());

    private static void ExpectFields(LinkedQuery query, string fields) => Expect(query, $"\"fields\":{fields}}}");

    private static void Refuses(Func<LinkedQuery> query, params string[] parts)
    {
        var error = Assert.Throws<QueryException>(() => query().ToJson());
        Assert.All(parts, part => Assert.Contains(part, error.Message, StringComparison.Ordinal));
    }

    private sealed class Swap(Expression from, Expression to) : ExpressionVisitor
    {
        public override Expression? Visit(Expression? node) => node == from ? to : base.Visit(node);
    }
}

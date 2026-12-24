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
    private const string Head = """{"v":"1.10","shape":"https://linked.cm/shape/core/Person",""";

    [Fact]
    public void Query_syntax_and_method_syntax_give_the_same_query()
    {
        var syntax = from p in Linked<Person>.All
                     where p.Hobby == "Chess"
                     orderby p.Name, p.BirthDate descending
                     select new { p.Name, Friends = p.Friends.Count };
        var methods = Linked<Person>
            .Where(p => p.Hobby == "Chess")
            .OrderBy(p => p.Name)
            .ThenByDescending(p => p.BirthDate)
            .Select(p => new { p.Name, Friends = p.Friends.Count });

        Assert.Equal(methods.ToJson(), syntax.ToJson());
    }

    [Fact]
    public void Queries_never_change()
    {
        var all = Linked<Person>.Select(p => p.Name);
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
            Linked<Person>.Where(p => p.Name == "Moa" && p.Hobby == "Chess").ToJson(),
            Linked<Person>.Where(p => p.Name == "Moa").Where(p => p.Hobby == "Chess").ToJson());
    }

    [Fact]
    public void A_boolean_property_alone_is_a_condition_only_where_core_writes_one()
    {
        Expect(p => p.IsRealPerson == true, """{"isRealPerson":true}""");
        Expect(p => p.Name == "Moa" && !p.IsRealPerson!.Value, """{"and":[{"name":"Moa"},{"not":{"@path":"isRealPerson"}}]}""");
        Expect(p => p.Friends.Any(f => !f.IsRealPerson!.Value), """{"friends.some":{"not":{"@path":"isRealPerson"}}}""");
        Refuses(() => Linked<Person>.Where(p => p.IsRealPerson!.Value), "== true");
        Refuses(() => Linked<Person>.Where(p => p.Name == "Moa" && p.IsRealPerson!.Value), "== true");
        Refuses(() => Linked<Person>.Where(p => p.IsRealPerson!.Value && p.Friends.Any(f => f.Name == "Moa")), "== true");
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f.IsRealPerson!.Value)), "== true");
        Refuses(() => Linked<Person>.Where(p => p.Friends.All(f => f.IsRealPerson!.Value)), "== true");
        Refuses(() => Linked<Person>.Select(p => p.Friends.Where(f => f.IsRealPerson!.Value)), "== true");
        Refuses(() => Linked<Person>.Select(p => new { Both = p.Name == "Moa" && p.IsRealPerson!.Value }), "== true");
        Refuses(() => Linked<Person>.Select(p => new { N = p.IsRealPerson!.Value ? 1 : 2 }), "== true");
    }

    [Fact]
    public void Text_made_of_members_is_computed_by_the_store()
    {
        const string Head = """{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":""";
        const string Tail = ",\"customKey\":\"x\"}]}";
        Assert.Equal(Head + """["CONCAT",{"@path":"name"}," (",{"@path":"hobby"},")"]""" + Tail, Linked<Person>.Select(p => new { X = $"{p.Name} ({p.Hobby})" }).ToJson());
        Assert.Equal(Head + """["CONCAT","born ",["STR",{"@path":"birthDate"}]]""" + Tail, Linked<Person>.Select(p => new { X = $"born {p.BirthDate}" }).ToJson());
        Assert.Equal(Head + """["STR",{"@path":""}]""" + Tail, Linked<Person>.Select(p => new { X = p.ToString() }).ToJson());
        Refuses(() => Linked<Person>.Select(p => new { X = $"{p.Friends}" }), "no text");
        Refuses(() => Linked<Person>.Select(p => new { X = "of " + p.NickNames }), "no text");
        Refuses(() => Linked<Person>.Select(p => new { X = $"{p.BirthDate:yyyy}" }), "cannot format");
    }

    [Fact]
    public void Nothing_follows_a_transaction()
    {
        Assert.EndsWith(",\"txId\":\"t1\"}", Linked<Person>.All.InTransaction("t1").InTransaction("t1").ToJson(), StringComparison.Ordinal);
        Refuses(() => Linked<Person>.All.InTransaction("t1").Where(p => p.Name == "Moa"), "comes last");
        Refuses(() => Linked<Person>.All.InTransaction("t1").Take(1), "comes last");
        Refuses(() => Linked<Person>.All.InTransaction("t1").Count(), "comes last");
        Refuses(() => Linked<Person>.All.InTransaction("t1").Exists(), "comes last");
        Refuses(() => Linked<Person>.Update(_ => new Person { Name = "Moa" }).InTransaction("t1").ForAll(), "comes last");
        Refuses(() => Linked<Person>.Create(() => new Person { Name = "Moa" }).InTransaction("t1").WithId("urn:a"), "comes last");
        Refuses(() => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { g.Key }).InTransaction("t1").Skip(1), "comes last");
    }

    [Fact]
    public void A_patch_keeps_the_order_it_is_given_in()
    {
        var (add, remove) = (GraphContent.Turtle("a"), GraphContent.Turtle("b"));
        Assert.EndsWith(
            """patch":{"delete":{"mediaType":"text/turtle","text":"b"},"insert":{"mediaType":"text/turtle","text":"a"}}}""",
            Graph.Patch<DraftGraph>("urn:graph:d").Delete(remove).Insert(add).ToJson(), StringComparison.Ordinal);
        Refuses(() => Graph.Patch<DraftGraph>("urn:graph:d"), "needs triples");
        Refuses(() => Graph.Patch<DraftGraph>("urn:graph:d").Insert(add).Insert(add), "one text to insert");
        Refuses(() => Graph.Update<DraftGraph>("urn:graph:d", _ => new DraftGraph { AttributedTo = null }).Replace(add).Insert(add), "replaced already");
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
        Refuses(() => Linked<Person>.Select(p => new Dictionary<string, object?> { { "", p.Name } }), "not empty");

    [Fact]
    public void Queries_too_deep_for_the_stack_are_refused()
    {
        var names = Enumerable.Range(0, 100_000).Select(i => $"n{i}").ToArray();
        Assert.Contains("n99999", Linked<Person>.Where(p => names.Contains(p.Name)).ToJson(), StringComparison.Ordinal);

        // On a stack of its own, as test runners differ.
        Exception? conditions = null, data = null;
        var thread = new Thread(
            () =>
            {
                conditions = Record.Exception(() => names.Take(5000).Aggregate(Linked<Person>.All, (query, name) => query.Where(p => p.Name != name)).ToJson());
                data = Record.Exception(() => Linked<Person>.Create(names.Aggregate(new Person(), (friend, name) => new Person { Name = name, BestFriend = friend })));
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
        Assert.Equal(Linked<Person>.All.ToJson(), Linked<Person>.Where(p => name == null || p.Name == name).ToJson());
    }

    [Fact]
    public void Only_the_id_a_query_is_about_can_use_a_prefix()
    {
        Prefixes.Add("ex", "https://data.example.org/");
        Expect(Linked<Person>.All.For("ex:moa"), "\"subject\":\"https://data.example.org/moa\",\"one\":true}");
        Expect(Linked<Person>.All.For(Node.Ref("ex:moa")), "\"subject\":\"ex:moa\",\"one\":true}");
        Expect(p => p.BestFriend!.Id == "ex:moa", """{"bestFriend":{"@id":"ex:moa"}}""");
        Expect(p => p.BestFriend == Node.Ref("ex:moa"), """{"bestFriend":{"@id":"ex:moa"}}""");
    }

    [Fact]
    public void Paging_follows_LINQ()
    {
        Expect(Linked<Person>.All.Skip(10).Take(5), "\"limit\":5,\"offset\":10}");
        Expect(Linked<Person>.All.Take(15).Skip(10), "\"limit\":5,\"offset\":10}");
        Expect(Linked<Person>.All.Take(5).Take(20), "\"limit\":5}");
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
            Assert.EndsWith("""{"score":{">":-1.5}}}""", Linked<Metric>.Where(m => m.Score > -1.5m).ToJson(), StringComparison.Ordinal);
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
            Linked<Person>.Select(p => new { p.Name, Friends = p.Friends.Each().Name }).Where(p => p.Hobby == "Chess").ToJson(),
            people
                .Select(p => new { Name = p.Get<string>("name"), Friends = p.GetAll<Person>("friends").Each().Name })
                .Where(p => p.Get<string>("hobby") == "Chess")
                .ToJson());
        Assert.Equal(
            Linked<Person>.Update(p => new Person { Hobby = "Go" }).For("https://data.example.org/moa").ToJson(),
            people.Update(new NodeData { { "hobby", "Go" } }).For("https://data.example.org/moa").ToJson());
    }

    [Fact]
    public async Task Contexts_belong_to_the_flow_that_set_them()
    {
        var query = Linked<Person>.Select(p => p.Name);
        var both = await Task.WhenAll(Task.Run(() => Mine("a")), Task.Run(() => Mine("b")));
        Assert.Contains("urn:user:a", both[0], StringComparison.Ordinal);
        Assert.Contains("urn:user:b", both[1], StringComparison.Ordinal);
        Assert.Contains("""{"@ctx":"user"}""", query.For(Node.Context("user")).ToJson(), StringComparison.Ordinal);

        async Task<string> Mine(string name)
        {
            using (LinkedContext.Set("user", $"urn:user:{name}"))
            {
                await Task.Delay(20);
                return query.For(Node.Context("user")).ToJson();
            }
        }
    }

    [Fact]
    public void A_target_reads_a_context_at_the_call_and_a_removal_when_it_is_written()
    {
        var user = Node.Context<Person>("reader");
        var query = Linked<Person>.All.For(user);
        var update = Linked<Person>.Update(p => new Person { Hobby = "Go" }).For(user);
        var upsert = Linked<Person>.Upsert(p => new Person { Hobby = "Go" }).For(user);
        UpdateQuery<Person> removal;
        using (LinkedContext.Set("reader", "urn:moa"))
        {
            var later = Linked<Person>.All.For(user);
            var several = Linked<Person>.All.ForAll(user);
            removal = Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(user) }).For(user);
            using (LinkedContext.Set("reader", "urn:jinx"))
            {
                Assert.All([query.ToJson(), update.ToJson(), upsert.ToJson()], json => Assert.Contains("""{"@ctx":"reader"}""", json, StringComparison.Ordinal));
                Assert.All([later.ToJson(), several.ToJson()], json => Assert.Contains("urn:moa", json, StringComparison.Ordinal));
                Assert.EndsWith("""{"@remove":["urn:jinx"]}},"targetId":"urn:moa"}""", removal.ToJson(), StringComparison.Ordinal);
            }

            // As a value, and to delete, it stays the name, as in core.
            Expect(p => p.BestFriend == user, """{"bestFriend":{"@ctx":"reader"}}""");
            Assert.Contains("""[{"@ctx":"reader"}]""", Linked<Person>.Delete(user).ToJson(), StringComparison.Ordinal);
        }

        Assert.Throws<QueryException>(() => Linked<Person>.All.ForAll(user));
        Assert.Contains("LinkedContext.Set", Assert.Throws<QueryException>(removal.ToJson).Message, StringComparison.Ordinal);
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
            Linked<Person>.Where(p => names.Contains(p.Name!)), Linked<Person>.All.ForAll(nodes), Linked<Person>.Create(data),
            Linked<Person>.Create(() => new Person { NickNames = names, BestFriend = friend }),
        ];
        var before = queries.Select(q => q.ToJson()).ToArray();
        names.Add("Quinn");
        nodes.Add("urn:quinn");
        friend.Name = "Quinn";
        data["name"] = "Quinn";
        Assert.Equal(before, queries.Select(q => q.ToJson()));
    }

    [Fact]
    public void The_key_of_a_group_is_one_value()
    {
        var byFriend = Linked<Person>.All.GroupBy(p => p.Friends.Each()).Where(g => g.Key == Entity("p2")).Select(g => new { Friend = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"friends":{"@id":"linked://tmp/entities/p2"}}""", byFriend.ToJson(), StringComparison.Ordinal);
        var otherFriend = Linked<Person>.All.GroupBy(p => p.Friends.Each()).Select(g => new { Friend = g.Key, Count = g.Count() }).Where(r => r.Friend != Entity("p2"));
        Assert.Contains("""having":{"friends":{"!=":{"@id":"linked://tmp/entities/p2"}}}""", otherFriend.ToJson(), StringComparison.Ordinal);
        var byType = Linked<Article>.All.GroupBy(a => a.Types().Each()).Where(g => g.Key == Entity("t")).Select(g => new { Type = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"$type":{"@id":"linked://tmp/entities/t"}}""", byType.ToJson(), StringComparison.Ordinal);
        var byTopic = Linked<Article>.All.GroupBy(a => a.Topics).Where(g => g.Key.Contains(Entity("t"))).Select(g => new { Topic = g.Key, Count = g.Count() });
        Assert.Contains("""having":{"topics":{"@id":"linked://tmp/entities/t"}}""", byTopic.ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Names_that_are_whole_numbers_come_first_as_in_a_JavaScript_object()
    {
        var json = Linked<Person>.Select(p => new Dictionary<string, object?> { { "b", p.Name }, { "10", p.Hobby }, { "01", p.Name }, { "2", p.BirthDate } }).ToJson();
        Assert.EndsWith(
            """fields":[{"birthDate":{"customKey":"2"}},{"hobby":{"customKey":"10"}},{"name":{"customKey":"b"}},{"name":{"customKey":"01"}}]}""",
            json, StringComparison.Ordinal);
    }

    [Fact]
    public void A_property_for_nodes_and_literals_is_compared_with_either()
    {
        const string Head = """{"v":"1.10","shape":"https://linked.cm/shape/field-notes/Article","where":""";
        Assert.Equal(Head + """{"sources":"Archive"}}""", Linked<Article>.Where(a => a.Sources.Contains("Archive")).ToJson());
        Assert.Equal(
            Head + """{"sources.as(Shape).some":{"":{"@id":"https://example.org/field/Archive"}}}}""",
            Linked<Article>.Where(a => a.Sources.Contains(Node.Ref(Field("Archive")))).ToJson());
        Assert.Equal(
            Head + """{"sources.as(Person).some":{"name":"Moa"}}}""",
            Linked<Article>.Where(a => a.Sources.OfType<Person>().Any(p => p.Name == "Moa")).ToJson());
    }

    [Fact]
    public void What_core_would_garble_is_refused()
    {
        Refuses(() => Linked<Article>.Where(a => a.WordCount > a.Sections.Count), "can only come first");
        Refuses(() => Linked<Article>.Select(a => new { Sum = a.WordCount + a.Sections.Count }), "can only come first");
        Refuses(() => Linked<Article>.Update(a => new Article { WordCount = a.WordCount + a.Sections.Count }).ForAll(), "can only come first");
        Refuses(() => Linked<Article>.Select(a => new { Any = a.WordCount ?? a.Sections.Count }), "can only come first");
        Refuses(() => Linked<Person>.Where(p => p.Friends.Count > p.Pets.Count), "can only come first");
        Refuses(() => Linked<Person>.Select(p => new { N = p.Hobby == null ? 0 : p.Friends.Count }), "can only come first");
        Refuses(() => Linked<Person>.Select(p => p.NickNames.Where(n => n.Contains("a")).Count()), "without the filter");
        Refuses(() => Linked<Person>.Select(p => p.Friends.Where(f => f.Name == "Moa").Each().Pets.Count), "without the filter");
        Refuses(() => Linked<Person>.Select(p => new { X = p.Pets.OfType<Dog>().Each().GuardDogLevel + 1 }), "sub-select");
        Refuses(() => Linked<Person>.Where(p => new[] { 1, 2 }.Contains(p.Friends.Count)), "each value");
        Refuses(() => Linked<Person>.Where(p => Expr.NotOneOf(p.Friends.Count, 1, 2)), "each value");
        Refuses(() => Linked<Person>.Select(p => new { Friend = p.Name == "Moa" ? p.BestFriend : null }), "between nodes");
        Refuses(() => Linked<Person>.Select(p => new { Any = p.FirstPet ?? (Shape?)p.BestFriend }), "between nodes");
        Refuses(() => Linked<Person>.Select(p => new { Any = Expr.FirstDefined<Shape>(p.FirstPet, p.BestFriend) }), "between nodes");
    }

    [Fact]
    public void A_size_after_another_value_is_refused_in_texts_too()
    {
        Refuses(() => Linked<Person>.Select(p => new { T = p.Name + p.Friends.Count }), "can only come first");
        Refuses(() => Linked<Person>.Select(p => new { T = $"{p.Name}: {p.Friends.Count}" }), "can only come first");
        Refuses(() => Linked<Person>.Where(p => p.Name!.StartsWith(p.Friends.Count.ToString())), "can only come first");
        Refuses(() => Linked<Person>.Where(p => p.Name!.Contains(p.Friends.Count.ToString())), "can only come first");
        Refuses(() => Linked<Person>.Where(p => p.Name == p.Friends.Count.ToString()), "can only come first");
        Refuses(() => Linked<Person>.Select(p => new { T = Expr.Before(p.Name, p.Friends.Count.ToString()) }), "can only come first");
        Refuses(() => Linked<Person>.Update(p => new Person { Name = p.Hobby + p.Friends.Count }), "can only come first");
        Refuses(() => Linked<Person>.All.OrderBy(p => p.Name + p.Friends.Count), "can only come first");

        // First, or after a constant, core has no form of its own, and reads the JSON as it was meant.
        ExpectFields(Linked<Person>.Select(p => new { N = p.Friends.Count + 1 }), """[{"value":["+",["count",{"@path":"friends"}],1],"customKey":"n"}]""");
        ExpectFields(Linked<Person>.Select(p => new { N = "n=" + p.Friends.Count }), """[{"value":["CONCAT","n=",["STR",["count",{"@path":"friends"}]]],"customKey":"n"}]""");
        ExpectFields(Linked<Person>.Select(p => new { N = p.Friends.Count + " friends" }), """[{"value":["CONCAT",["STR",["count",{"@path":"friends"}]]," friends"],"customKey":"n"}]""");
    }

    [Fact]
    public void The_node_outside_a_condition_on_members_cannot_be_named()
    {
        const string Reason = "reads the node outside";
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f == p)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f.Id == p.Id)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f == p.BestFriend)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.All(f => f.BestFriend != p.BestFriend)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Contains(p)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Contains(p.BestFriend!)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f.Friends.Contains(p))), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => new[] { p.Name, "Moa" }.Contains(f.Name))), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => f.Name!.ToLower() == p.Name)), Reason);
        Refuses(() => Linked<Person>.Where(p => p.Friends.Any(f => (p.Name == "a" ? f.Name : "b") == "x")), Reason);
        Refuses(() => Linked<Person>.Select(p => p.Friends.Where(f => f == p)), Reason);
        Refuses(() => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, Of = p })), "beside the sub-select");
    }

    [Fact]
    public void Its_values_are_written_as_core_writes_them()
    {
        // Core reads them as the member's (contract, where.quantifiers/outer-path). The README warns.
        Expect(p => p.Friends.Any(f => f.Name == p.Name), """{"friends.some":{"name":{"@path":"name"}}}""");
        Expect(p => p.Friends.Any(f => p.Name == "Moa"), """{"friends.some":{"name":"Moa"}}""");
    }

    [Fact]
    public void A_write_never_reads_the_node_outside()
    {
        const string Reason = "reads the node outside";
        Refuses(() => Linked<Person>.DeleteWhere(p => p.Friends.Contains(p)), Reason);
        Refuses(() => Linked<Person>.DeleteWhere(p => p.Friends.Any(f => f.Name == p.Name)), Reason);
        Refuses(() => Linked<Person>.DeleteWhere(p => p.Friends.All(f => p.Hobby == "Chess")), Reason);
        Refuses(() => Linked<Person>.Update(p => new Person { Hobby = "Go" }).Where(p => p.Friends.Any(f => f.Name == p.Name)), Reason);
        Assert.Contains("friends.some", Linked<Person>.DeleteWhere(p => p.Friends.Any(f => f.Name == "Moa")).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Two_fields_with_one_name_are_refused()
    {
        Refuses(() => Linked<Person>.Select(p => new { p.Name, name = p.Hobby }), "p.Name and p.Hobby", "'name'");
        Refuses(() => Linked<Person>.Select(p => new Dictionary<string, object?> { { "a", p.Name }, { "a", p.Hobby } }), "p.Name and p.Hobby");
        Refuses(() => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, name = f.Hobby })), "f.Name and f.Hobby");
        Refuses(() => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { N = g.Count(), n = g.Key }), "'n'");
    }

    [Fact]
    public void What_only_CSharp_knows_about_a_value_is_refused()
    {
        Refuses(() => Linked<Article>.Where(a => a.Status > ArticleStatus.Draft), "enum is stored as its text");
        Refuses(() => Linked<Article>.Where(a => (int)a.Status! + 1 == 2), "enum is stored as its text");
        Refuses(() => Linked<Article>.All.OrderBy(a => a.Status), "enum is stored as its text");
        Refuses(() => Linked<Article>.All.GroupBy(a => a.Code).Select(g => new { g.Key, S = g.Max(a => a.Status) }), "enum is stored as its text");
        Assert.EndsWith("""sortBy":[{"status":"ASC"}]}""", Linked<Article>.All.OrderBy(a => a.Get<string>("status")).ToJson(), StringComparison.Ordinal);

        string[] names = ["Moa"];
        object[] sets =
        [
            new HashSet<string?>(names, StringComparer.OrdinalIgnoreCase), new SortedSet<string?>(names, StringComparer.OrdinalIgnoreCase),
            names.ToFrozenSet(StringComparer.OrdinalIgnoreCase), ImmutableHashSet.Create<string?>(StringComparer.OrdinalIgnoreCase, names),
        ];
        Assert.All(sets.Cast<IEnumerable<string?>>(), set => Refuses(() => Linked<Person>.Where(p => set.Contains(p.Name)), "comparer of its own"));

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
        ExpectFields(Linked<Person>.Select(p => new { A = Expr.After(p.BestFriend!.Id, "#") }), """[{"value":["STRAFTER",["STR",{"@path":"bestFriend"}],"#"],"customKey":"a"}]""");
        ExpectFields(Linked<Person>.Select(p => new { A = Expr.Before(p.Id, "#") }), """[{"value":["STRBEFORE",["STR",{"@path":""}],"#"],"customKey":"a"}]""");
        ExpectFields(Linked<Person>.Select(p => new { A = Expr.Sha256(p.Id) }), """[{"value":["SHA256",["STR",{"@path":""}]],"customKey":"a"}]""");
        ExpectFields(Linked<Person>.Select(p => new { A = Expr.Md5(p.Name) }), """[{"value":["MD5",{"@path":"name"}],"customKey":"a"}]""");
    }

    [Fact]
    public void A_method_of_the_program_runs_once()
    {
        var calls = 0;
        Func<string> next = () => $"n{++calls}";
        Expect(p => p.Name == next(), """{"name":"n1"}""");
        Expect(p => new[] { next() }.Contains(p.Name), """{"name":{"oneOf":["n2"]}}""");
        Assert.Contains("""{"name":"n3"}""", Linked<Person>.Update(p => new Person { Name = next() }).ForAll().ToJson(), StringComparison.Ordinal);
        Assert.Contains("\"urn:n4\"", Linked<Person>.Update(p => new Person { BestFriend = Node.Ref<Person>("urn:" + next()) }).ForAll().ToJson(), StringComparison.Ordinal);
        Assert.Equal(4, calls);
    }

    [Fact]
    public void Refusals_come_when_the_query_is_built()
    {
        Func<LinkedQuery>[] mistakes =
        [
            () => Linked<Person>.Where(p => p.Name == "Moa" || p.IsRealPerson!.Value),
            () => Linked<Metric>.Where(m => m.Views == long.MaxValue),
            () => Linked<Metric>.Select(m => new { X = m.Rating * double.NaN }),
            () => Linked<Person>.Select(p => new { X = p.Friends.Any(f => f.Name == "Moa") ? 1 : 2 }),
            () => Linked<Person>.DeleteWhere(p => p.Friends.Any(f => f.Name == "Moa") == p.IsRealPerson),
        ];
        Assert.All(mistakes, mistake => Assert.Throws<QueryException>(mistake));
    }

    [Fact]
    public void An_IRI_cannot_depend_on_the_node()
    {
        Refuses(() => Linked<Person>.Where(p => p.BestFriend == Node.Ref<Person>("urn:" + p.Name)), "Ref(");
        Refuses(() => Linked<Person>.Where(p => p.Id == Node.Ref("urn:" + p.Name).Id), "Ref(");
        Refuses(() => Linked<Person>.Update(p => new Person { BestFriend = new Person { Id = "urn:" + p.Name } }).ForAll(), "Id");
    }

    [Fact]
    public void Contexts_can_end_in_any_order()
    {
        var first = LinkedContext.Set("order", "urn:1");
        var second = LinkedContext.Set("order", "urn:2");
        first.Dispose();
        Assert.Equal("urn:2", LinkedContext.Find("order"));
        second.Dispose();
        Assert.Null(LinkedContext.Find("order"));
        using var third = LinkedContext.Set("order", "urn:3");
        second.Dispose();
        Assert.Equal("urn:3", LinkedContext.Find("order"));
    }

    [Fact]
    public void A_property_of_a_context_needs_its_value()
    {
        Refuses(() => Linked<Person>.Where(p => p.Name == Node.Context<Person>("nobody").Name), "LinkedContext.Set");
        using var scope = LinkedContext.Set("somebody", Node.Ref<Person>("urn:moa"));
        Expect(p => p.Name == Node.Context<Person>("somebody").Name, """{"name":{"@ctx":"somebody","@path":"name"}}""");
        Refuses(() => Linked<Person>.Where(p => p.Friends.Count > Node.Context<Person>("somebody").Friends.Count), "Friends.Count` cannot be used");
    }

    [Fact]
    public void An_aggregate_of_a_context_is_refused_everywhere()
    {
        const string Reason = "lose the context";
        using var user = LinkedContext.Set("counted", Node.Ref<Person>("urn:moa"));
        using var metric = LinkedContext.Set("measured", Node.Ref<Metric>("urn:metric"));
        Refuses(() => Linked<Person>.Where(p => Node.Context<Person>("counted").Friends.Count > 1), Reason);
        Refuses(() => Linked<Person>.Where(p => Node.Context<Person>("counted").BestFriend!.Friends.Count > 1), Reason);
        Refuses(() => Linked<Person>.Where(p => Node.Context<Person>("counted").NickNames.Any()), Reason);
        Refuses(() => Linked<Person>.Where(p => Node.Context<Metric>("measured").Scores.Max() > 1), Reason);
        Refuses(() => Linked<Person>.Where(p => Node.Context<Metric>("measured").Scores.Min() > 1), Reason);
        Refuses(() => Linked<Person>.Where(p => Node.Context<Person>("counted").Friends.Max(f => f.BirthDate) > DateTime.UnixEpoch), Reason);
        Refuses(() => Linked<Person>.DeleteWhere(p => Node.Context<Person>("counted").Friends.Count > 1), Reason);
        Refuses(() => Linked<Person>.Select(p => new { N = Node.Context<Person>("counted").Friends.Count }), Reason);
        Refuses(() => Linked<Person>.Select(p => new { N = Node.Context<Metric>("measured").Scores.Max() }), Reason);
        Refuses(() => Linked<Person>.All.OrderBy(p => Node.Context<Person>("counted").Friends.Count), Reason);
        Refuses(() => Linked<Metric>.Update(m => new Metric { Count = Node.Context<Person>("counted").Friends.Count }), Reason);
        Refuses(() => Linked<Metric>.Update(m => new Metric { Score = Node.Context<Metric>("measured").Scores.Min() }), Reason);

        var groups = Linked<Person>.All.GroupBy(p => p.Hobby);
        Refuses(() => groups.Where(g => g.Count() > Node.Context<Person>("counted").Friends.Count).Select(g => new { g.Key }), Reason);
        Refuses(() => groups.Where(g => Node.Context<Metric>("measured").Scores.Max() > 1).Select(g => new { g.Key }), Reason);
        Refuses(() => groups.Select(g => new { g.Key, N = Node.Context<Person>("counted").Friends.Count }), Reason);
        Refuses(() => groups.Select(g => new { g.Key }).OrderBy(r => Node.Context<Person>("counted").Friends.Count), Reason);

        // A single value keeps its context.
        ExpectFields(Linked<Person>.Select(p => new { N = Node.Context<Person>("counted").Name!.ToUpper() }), """[{"value":["UCASE",{"@ctx":"counted","@path":"name"}],"customKey":"n"}]""");
    }

    [Fact]
    public void After_One_there_is_nothing_to_skip()
    {
        Refuses(() => Linked<Person>.All.One().Skip(1), "Skip first");
        Refuses(() => Linked<Person>.All.Take(2).Skip(2), "Skip first");
        Refuses(() => Linked<Person>.Select(p => p.Friends.Take(2).Skip(3).Select(f => f.Name)), "Skip first");
        Assert.EndsWith("""limit":1,"offset":1,"one":true}""", Linked<Person>.All.Skip(1).One().ToJson(), StringComparison.Ordinal);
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
            () => Linked<Person>.Where(Expression.Lambda<Func<Person, bool>>(test, p)),
            () => Linked<Person>.DeleteWhere(Expression.Lambda<Func<Person, bool>>(Expression.Not(test), p)),
            () => Linked<Person>.Select(Expression.Lambda<Func<Person, object?>>(text, p)),
            () => Linked<Person>.All.OrderBy(Expression.Lambda<Func<Person, string?>>(text, p)),
            () => Linked<Person>.All.GroupBy(Expression.Lambda<Func<Person, string?>>(text, p)).Select(g => new { g.Key }),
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
        Assert.Throws<QueryException>(() => upper.Add(FieldSet.For<Person>(p => p.Name!.ToLower())));
        Assert.Throws<QueryException>(() => FieldSet.Merge(FieldSet.For<Person>("friends"), chess));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", upper));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", chess));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", FieldSet.For<Person>(p => new { Called = p.Name })));
        Assert.Throws<QueryException>(() => name.Under("bestFriend", FieldSet.For<Person>(p => p.Friends.Count)));
    }

    [Fact]
    public async Task A_dataset_receives_the_envelope()
    {
        var dataset = new RecordingDataset();
        var query = Linked<Person>.Select(p => p.Name).Take(1);

        Assert.Equal("[]", await query.SendAsync(dataset));
        Assert.Equal([query.ToJson()], dataset.Envelopes);
        await Assert.ThrowsAsync<QueryException>(() => Linked<Person>.Update(p => new Person { Name = "x" }).SendAsync(dataset));
        Assert.Single(dataset.Envelopes);
    }

    [Fact]
    public void Mistakes_name_the_part_that_cannot_be_translated()
    {
        Refuses(() => Linked<Person>.Where(p => p.Name!.Trim() == "Moa"), "`p.Name.Trim()`", "ToLower");
        Refuses(() => Linked<Metric>.Where(m => m.Count / 2 == 1), "m.Count / ", "(decimal)");
        Refuses(() => Linked<Person>.Where(p => p.FirstPet is Dog), "p.Types()");
        Refuses(() => Linked<Person>.Where(p => string.IsNullOrEmpty(p.Name)), "p.Name == null");
        Refuses(() => Linked<Person>.Where(p => p.Friends.Where(f => f.Name == "a").Any(f => f.Hobby == "b")), "p.Friends.Any(f => a && b)");
        Refuses(() => Linked<Person>.Where(p => p.Name!.Contains("moa", StringComparison.OrdinalIgnoreCase)), "ToLower()");
        Refuses(() => Linked<Person>.Where(p => Regex.IsMatch(p.Name!, "a", RegexOptions.ECMAScript)), "IgnoreCase");
        Refuses(() => Linked<Person>.Select(p => p.Id), "Id of its node already");
        Refuses(() => Linked<Metric>.Where(m => m.Views == long.MaxValue), "9223372036854775807");
        Refuses(() => Linked<Metric>.Where(m => m.Rating > double.NaN), "NaN");
        Refuses(() => Linked<Person>.All.OrderBy(p => p.Friends.Count), "Group first");
        Refuses(() => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { g.Key, Names = g.Select(p => p.Name) }), "keys and aggregates only");

        string?[] some = ["Moa", null];
        Refuses(() => Linked<Person>.Where(p => some.Contains(p.Name)), "the list holds a null");
        Refuses(() => Linked<Person>.Select(p => new { X = p.Name == "Moa" ? p.Hobby : null }), "cannot give null");
        Refuses(() => Linked<Person>.Select(p => new { X = p.Name ?? null }), "cannot give null");
        Refuses(() => Linked<Person>.Delete((string?)null!), "null in the place of a node");
        Assert.DoesNotContain("Convert", Assert.Throws<QueryException>(() => Linked<Metric>.Where(m => m.Count / 2d % 2 == 1)).Message, StringComparison.Ordinal);

        // Names the compiler makes up do not appear.
        var name = "Moa";
        var error = Assert.Throws<QueryException>(() => Linked<Person>.Where(p => p.Name!.PadLeft(3) == name).ToJson());
        Assert.DoesNotContain("<>", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Functions_of_a_query_do_not_run_outside_one() => Assert.Throws<NotSupportedException>(() => Expr.Now());

    private static string Suffixed(string text) => text + "a";

    private static void Expect(Expression<Func<Person, bool>> condition, string where) =>
        Assert.Equal($"{Head}\"where\":{where}}}", Linked<Person>.Where(condition).ToJson());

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

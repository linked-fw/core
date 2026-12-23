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
    public void A_boolean_property_is_a_condition()
    {
        Expect(p => p.IsRealPerson!.Value, """{"isRealPerson":true}""");
        Expect(p => p.Name == "Moa" && p.IsRealPerson!.Value, """{"name":"Moa","isRealPerson":true}""");
        Expect(p => p.Friends.All(f => f.IsRealPerson!.Value), """{"friends.every":{"isRealPerson":true}}""");
        Expect(p => p.Friends.Any(f => f.Name == "Moa" || f.IsRealPerson!.Value), """{"friends.some":{"or":[{"name":"Moa"},{"isRealPerson":true}]}}""");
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

    private static void Refuses(Func<LinkedQuery> query, params string[] parts)
    {
        var error = Assert.Throws<QueryException>(() => query().ToJson());
        Assert.All(parts, part => Assert.Contains(part, error.Message, StringComparison.Ordinal));
    }
}

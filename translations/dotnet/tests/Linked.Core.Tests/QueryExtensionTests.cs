using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests;

public class QueryExtensionTests
{
    private const string One = """{"@value":"1..5","@type":"https://example.org/field/span"}""";
    private const string Other = """{"@value":"6..7","@type":"https://example.org/field/span"}""";
    private static readonly Span Given = new("1..5");

    [Fact]
    public void Equality_is_the_function_of_the_extension()
    {
        const string Same = $$"""["span.same",{"@path":"during"},{{One}}]""";
        Where(Same, Booking.Select().Where(b => b.During == Given));
        Where(Same, Booking.Select().Where(b => Given == b.During));
        Where(Same, Booking.Select().Where(b => Equals(b.During, Given)));
        Where("""{"not":""" + Same + "}", Booking.Select().Where(b => b.During != Given));
        Where("""{"not":""" + Same + "}", Booking.Select().Where(b => !b.During!.Equals(Given)));
        Where($$"""["span.same",["span.widen",{"@path":"during"},1],{{One}}]""", Booking.Select().Where(b => b.During.Widen(1) == Given));

        // A property without a value, a set, and a literal of another datatype are compared as ever.
        Assert.EndsWith(""","where":{"not":["BOUND",{"@path":"during"}]}}""", Booking.Select().Where(b => b.During == null).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(""","where":{"breaks":""" + One + "}}", Booking.Select().Where(b => b.Breaks.Contains(Given)).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(""","where":{"code":""" + One + "}}", Booking.Select().Where(b => b.Code == Given).ToJson(), StringComparison.Ordinal);
        Refuses(() => Booking.Select().Where(b => b.Breaks.Each() == Given), "'breaks' has several values");

        static void Where(string condition, LinkedQuery query) => Assert.Equal(
            $$"""{"v":"1.11","shape":"https://linked.cm/shape/field-notes/Booking","op":"select","requires":["span"],"where":{{condition}}}""", query.ToJson());
    }

    [Fact]
    public void A_call_is_a_part_of_the_query_wherever_it_stands()
    {
        Assert.EndsWith($$""","where":["span.overlaps",{{One}},{"@path":"during"}]}""", Booking.Select().Where(b => Given.Overlaps(b.During)).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(
            $$""","where":["=",["text.join",{"@path":"name"},"a","b"],"x"]}""",
            Booking.Select().Where(b => b.Name.Join("a", "b") == "x").ToJson(), StringComparison.Ordinal);
        Requires(Booking.Select(b => Booking.Match(o => o.During.Overlaps(Given))));
        Requires(Booking.Select().Where(b => Booking.Match().Any(o => o.During.Overlaps(b.During))));
        Requires(Booking.Select(b => Booking.Match().PreloadFor(Booking.Select(o => o.During.Measure()))));
        Requires(Booking.Select().Where(b => b.Breaks.Hull().Measure() > 3));
        Assert.DoesNotContain("requires", Booking.Select(b => b.During.Measure()).OrderBy(b => b.During.Measure()).Count().ToJson(), StringComparison.Ordinal);

        // The order in which core names them.
        Assert.Contains(
            "\"requires\":[\"min\",\"span\",\"sharedNodes\"]",
            Booking.Select(b => new object?[] { b.Name.SharedAs("x"), b.During.Measure(), Expr.Min(b.Name) }).ToJson(), StringComparison.Ordinal);
        Assert.Contains(
            "\"requires\":[\"sharedNodes\",\"groupBy\",\"min\",\"span\"]",
            Booking.Select().GroupBy(b => b.Name.SharedAs("x")).Select(g => new { g.Key, H = g.Select(b => b.During).Hull(), M = g.Min(b => b.Name) }).ToJson(),
            StringComparison.Ordinal);

        Refuses(() => Booking.Select().OrderBy(b => b.Breaks.Hull()), "it is an aggregate");
        Refuses(() => Booking.Select().Where(b => b.During.Overlaps(null)), "null");
        Refuses(() => Booking.Select().GroupBy(b => b.Name).Select(g => new { g.Key, All = g.Select(b => b.During).Distinct().Hull() }), "combines the values of a property");
        Assert.Throws<NotSupportedException>(() => Given.Measure());

        static void Requires(LinkedQuery query) => Assert.Contains("\"requires\":[\"span\"]", query.ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_dataset_that_does_not_list_it_is_sent_nothing()
    {
        var without = new AnsweringDataset("{}");
        LinkedQuery[] queries =
        [
            Booking.Select(b => b.During.Measure()), Booking.Select().Where(b => b.During == Given).Count(), Booking.Select().Where(b => b.During == Given).Exists(),
            Booking.Update(b => new Booking { During = b.During.Widen(1) }).For(Entity("b1")), Booking.Update(b => new Booking { Name = "x" }).Where(b => b.During == Given),
            Booking.Upsert(b => new Booking { During = b.During.Widen(1) }).For(Entity("b1")), Booking.DeleteWhere(b => b.During == Given),
        ];
        foreach (var query in queries)
        {
            Assert.Contains("'span'", (await Assert.ThrowsAsync<DatasetException>(() => query.ExecAsync(without))).Message, StringComparison.Ordinal);
        }

        var with = new AnsweringDataset("0") { Supports = ["span"] };
        Assert.Equal(0, await Booking.Select().Where(b => b.During == Given).Count().ExecAsync(with));
        await Booking.Select(b => b.During.Measure()).Count().ExecAsync(new AnsweringDataset("0"));
    }

    [Fact]
    public async Task A_registered_one_gives_literals_their_type()
    {
        var known = QueryExtensions.Register(typeof(SpanQueries));
        Assert.Same(known, QueryExtensions.Register(typeof(SpanQueries)));
        Assert.Same(known, QueryExtensions.Registered["span"]);
        Assert.Equal(["measure", "overlaps", "same", "widen"], known.Functions.Keys);
        Assert.Equal(Ns.Field + "measure", known.Functions["measure"].Iri);
        Assert.Equal([Ns.Field + "whole"], known.Functions["measure"].Trailing);
        Assert.Equal(["hull"], known.Aggregates.Keys);
        Assert.Equal([typeof(Span)], known.Datatypes);

        Assert.Equal(new Span("6..7"), await Read(Other, b => b.Code));
        Assert.Equal(new Span("6..7"), await Read(Other, b => (object?)b.Code));
        Assert.Equal(new TypedLiteral("no span", Ns.Field + "span"), await Read(Other.Replace("6..7", "no span", StringComparison.Ordinal), b => b.Code));

        static async Task<T> Read<T>(string value, System.Linq.Expressions.Expression<Func<Booking, T>> field) =>
            Assert.Single(await Booking.Select(field).ExecAsync(new AnsweringDataset($$"""[{"id":"urn:b","code":{{value}}}]""")));
    }

    [Fact]
    public void What_cannot_be_an_extension_says_why()
    {
        Assert.Contains("[QueryExtension(name)]", Refused(typeof(QueryExtensionTests)), StringComparison.Ordinal);
        Assert.Contains("'size' has two IRIs", Refused(typeof(TwoIris)), StringComparison.Ordinal);
        Assert.Contains("one function of two values can be the equality", Refused(typeof(TwoEqualities)), StringComparison.Ordinal);
        Assert.Contains("needs a value to be called on", Refused(typeof(NoValue)), StringComparison.Ordinal);
        Assert.False(QueryExtensions.Registered.ContainsKey("wrong"));

        static string Refused(Type type) => Assert.Throws<QueryException>(() => QueryExtensions.Register(type)).Message;
    }

    private static void Refuses(Func<LinkedQuery> query, string part) =>
        Assert.Contains(part, Assert.Throws<QueryException>(() => query().ToJson()).Message, StringComparison.Ordinal);

    [QueryExtension("wrong")]
    private static class TwoIris
    {
        [QueryFunction("urn:a")]
        public static int Size(string text) => throw QueryExtensions.OnlyInQueries();

        [QueryFunction("urn:b")]
        public static int Size(int number) => throw QueryExtensions.OnlyInQueries();
    }

    [QueryExtension("wrong")]
    private static class TwoEqualities
    {
        [QueryFunction("urn:a", IsEquality = true)]
        public static bool One(string text, string other) => throw QueryExtensions.OnlyInQueries();

        [QueryFunction("urn:b", IsEquality = true)]
        public static bool Two(string text, string other) => throw QueryExtensions.OnlyInQueries();
    }

    [QueryExtension("wrong")]
    private static class NoValue
    {
        [QueryFunction("urn:a")]
        public static int Size() => throw QueryExtensions.OnlyInQueries();
    }
}

[QueryExtension("text")]
internal static class TextQueries
{
    [QueryFunction("https://example.org/field/join")]
    public static string Join(this string? text, params string[] more) => throw QueryExtensions.OnlyInQueries();
}

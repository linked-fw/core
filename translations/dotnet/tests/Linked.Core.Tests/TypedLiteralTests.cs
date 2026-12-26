using Linked.Tests.Fixtures;

namespace Linked.Tests;

public class TypedLiteralTests
{
    private const string Code = Ns.Field + "code";

    [Fact]
    public void A_type_of_its_own_says_the_datatype_of_a_property()
    {
        Assert.Equal(Ns.Field + "span", Shapes.Get<Booking>().Find("during")!.Datatype);
        Assert.Equal(Ns.Field + "span", Shapes.Get<Booking>().Find("breaks")!.Datatype);
        Assert.Equal(Ns.Field + "span", new Span("1..5").Datatype);
        Assert.Equal("1..5", $"{new Span("1..5")}");
        Assert.Contains("[Datatype(iri)]", Assert.Throws<QueryException>(() => new Nameless("x")).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void It_stands_wherever_a_literal_does()
    {
        Assert.EndsWith(
            ""","where":{"breaks":{"oneOf":[{"@value":"1..5","@type":"https://example.org/field/span"},{"@value":"6..7","@type":"https://example.org/field/span"}]}}}""",
            Booking.Select().Where(b => new[] { new Span("1..5"), new Span("6..7") }.Contains(b.Breaks.Each())).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(
            ""","where":{"breaks":{"@value":"1..5","@type":"https://example.org/field/span"}}}""",
            Booking.Select().Where(b => b.Breaks.Contains(new Span("1..5"))).ToJson(), StringComparison.Ordinal);
        Assert.EndsWith(
            """[{"value":["STR",{"@path":"code"}],"customKey":"text"},{"value":["CONCAT",{"@path":"name"}," ","A-1"],"customKey":"label"}]}""",
            Booking.Select(b => new { Text = b.Code!.Value, Label = $"{b.Name} {new TypedLiteral("A-1", Code)}" }).ToJson(), StringComparison.Ordinal);

        // The datatype is taken as it is: no prefix is written out.
        Assert.Contains("\"@type\":\"ex:code\"", Booking.Select().Where(b => b.Code == new TypedLiteral("", "ex:code")).ToJson(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("""{"@value":"1..5","@type":"https://example.org/field/span"}""")]
    [InlineData("""{"lexical":"1..5","datatype":"https://example.org/field/span"}""")]
    [InlineData("\"1..5\"")]
    public async Task An_answer_gives_it_as_the_type_of_the_property(string value)
    {
        var dataset = new AnsweringDataset($$"""[{"id":"urn:b","during":{{value}},"breaks":[{{value}}]}]""");
        var row = Assert.Single(await Booking.Select(b => new { b.During, b.Breaks }).ExecAsync(dataset));
        Assert.Equal(new Span("1..5"), row.During);
        Assert.Equal([new Span("1..5")], row.Breaks);
        Assert.Equal(new Span("1..5"), Assert.Single(await Booking.SelectAll().ExecAsync(dataset)).During);
    }

    [Fact]
    public async Task What_does_not_fit_its_type_is_refused()
    {
        const string Other = """{"@value":"A-1","@type":"https://example.org/field/code"}""";
        Assert.Equal(new TypedLiteral("A-1", Code), (await Read("code", Other, b => b.Code))[0]);
        Assert.Equal(new TypedLiteral("A-1", Code), (await Read("code", Other, b => (object?)b.Code))[0]);
        Assert.Contains("which is no Span", (await Assert.ThrowsAsync<AnswerException>(() => Read("during", Other, b => b.During))).Message, StringComparison.Ordinal);
        await Assert.ThrowsAsync<AnswerException>(() => Read("during", """{"@value":"no span","@type":"https://example.org/field/span"}""", b => b.During));
        await Assert.ThrowsAsync<AnswerException>(() => Read("name", Other, b => b.Name));
        await Assert.ThrowsAsync<AnswerException>(() => Read("code", "\"A-1\"", b => b.Code));
        await Assert.ThrowsAsync<AnswerException>(() => Read("code", """{"@value":"A-1","@type":""}""", b => b.Code));
        await Assert.ThrowsAsync<AnswerException>(() => Read("code", """{"@value":"A-1","@type":"urn:x","more":1}""", b => b.Code));

        static async Task<IReadOnlyList<T>> Read<T>(string label, string value, System.Linq.Expressions.Expression<Func<Booking, T>> field) =>
            await Booking.Select(field).ExecAsync(new AnsweringDataset($$"""[{"id":"urn:b","{{label}}":{{value}}}]"""));
    }

    private sealed record Nameless(string Value) : TypedLiteral(Value);
}

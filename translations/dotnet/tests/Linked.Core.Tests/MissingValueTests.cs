using System.Text.RegularExpressions;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>Values that are not there: a null of the program, a node that does not exist, a required property without a value.</summary>
public class MissingValueTests
{
    private const string Id = "https://example.org/a";

    static MissingValueTests() => ContractTests.Prepare();

    [Shape("https://example.org/Loan", Package = Packages.Core)]
    internal sealed class Loan : Shape
    {
        [Property("https://example.org/title")]
        public string Title { get; set; } = "";

        [Property("https://example.org/note")]
        public string? Note { get; set; }

        [Property("https://example.org/days")]
        public int Days { get; set; }

        [Property("https://example.org/due")]
        public DateOnly Due { get; set; }

        [Property("https://example.org/by")]
        public Person By { get; set; } = null!;

        [Property("https://example.org/next")]
        public Loan? Next { get; set; }

        [Property("https://example.org/earlier")]
        public IReadOnlyList<Loan> Earlier { get; set; } = [];
    }

    [Fact]
    public void A_null_is_no_text_to_search_for()
    {
        string? term = null;
        int? number = null;
        Func<LinkedQuery>[] queries =
        [
            () => Loan.DeleteWhere(l => l.Title.Contains(term!)),
            () => Loan.DeleteWhere(l => l.Title.StartsWith(term!)),
            () => Loan.DeleteWhere(l => l.Title.EndsWith(term!)),
            () => Loan.DeleteWhere(l => !l.Title.EndsWith(term!, StringComparison.Ordinal)),
            () => Loan.DeleteWhere(l => term!.Contains(l.Title)),
            () => Loan.DeleteWhere(l => l.Title == "x" || l.Title.Contains(term!)),
            () => Loan.DeleteWhere(l => l.Earlier.Any(e => e.Title.Contains(term!))),
            () => Loan.DeleteWhere(l => l.Title.Replace("a", term) == "x"),
            () => Loan.DeleteWhere(l => l.Title.Replace(term!, "x") == "x"),
            () => Loan.DeleteWhere(l => Regex.IsMatch(l.Title, term!)),
            () => Loan.DeleteWhere(l => Expr.After(l.Title, term!) == ""),
            () => Loan.DeleteWhere(l => Expr.Before(l.Title, term!) == ""),
            () => Loan.DeleteWhere(l => l.Days + number > 3),
            () => Loan.DeleteWhere(l => term!.Length < l.Days),
            () => Loan.Update(l => new Loan { Note = "x" }).Where(l => l.Title.Contains(term!)),
            () => Loan.Select().Where(l => l.Title.Contains(term!)),
            () => Loan.Select(l => new { Has = l.Title.Contains(term!) }),
        ];
        for (var i = 0; i < queries.Length; i++)
        {
            var wrong = Record.Exception(() => Assert.Fail($"Query {i} was built: {queries[i]().ToJson()}"));
            Assert.True(wrong is QueryException or ArgumentNullException, $"Query {i}: {wrong}");
        }

        // As in C#, a null adds nothing to a text.
        Assert.Contains("""["CONCAT",{"@path":"title"},""]""", Loan.Select(l => new { X = l.Title + term }).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_node_that_does_not_exist_is_no_zero()
    {
        var none = new AnsweringDataset("null");
        foreach (var query in new Func<Task>[]
        {
            () => Loan.Select(l => l.Days).For(Id).ExecAsync(none),
            () => Loan.Select(l => l.Days).One().ExecAsync(none),
            () => Loan.Select(l => l.Due).For(Id).ExecAsync(none),
            () => Loan.Select(l => l.Earlier.Count).For(Id).ExecAsync(none),
            () => Loan.Select(l => l.Title == "x").For(Id).ExecAsync(none),
            () => Loan.Select(l => l.Days).For(null).ExecAsync(none),
        })
        {
            Assert.Contains("?)", (await Assert.ThrowsAsync<AnswerException>(query)).Message, StringComparison.Ordinal);
        }

        Assert.Null(await Loan.Select(l => (int?)l.Days).For(Id).ExecAsync(none));
        Assert.Null(await Loan.Select(l => (int?)l.Earlier.Count).For(Id).ExecAsync(none));
        Assert.Null(await Loan.Select(l => (int?)l.Days).For(null).ExecAsync(none));
        Assert.Null(await Loan.Select(l => l.Title).For(Id).ExecAsync(none));
        Assert.Null(await Loan.Select(l => new { l.Days }).For(Id).ExecAsync(none));
        Assert.Null(await Loan.SelectAll().One().ExecAsync(none));
    }

    [Theory]
    [InlineData("title")]
    [InlineData("by")]
    [InlineData("days")]
    public async Task A_required_value_that_is_missing_is_an_error(string missing)
    {
        var values = new Dictionary<string, string>
        {
            ["title"] = "\"x\"",
            ["days"] = "3",
            ["due"] = "\"2024-02-29\"",
            ["by"] = """{"id":"urn:moa"}""",
        };
        values.Remove(missing);
        var row = $$"""{"id":"{{Id}}",{{string.Join(",", values.Select(v => $"\"{v.Key}\":{v.Value}"))}}}""";
        foreach (var query in new Func<IDataset, Task>[]
        {
            d => Loan.Select(l => new { l.Title, l.Days, l.By }).ExecAsync(d),
            d => Loan.Select(l => new object[] { l.Title, l.Days, l.By }).ExecAsync(d),
            d => Loan.SelectAll().ExecAsync(d),
        })
        {
            var error = await Assert.ThrowsAsync<AnswerException>(() => query(new AnsweringDataset($"[{row}]")));
            Assert.Equal(missing, error.Field);
        }

        await Assert.ThrowsAsync<AnswerException>(
            () => Loan.Select(l => new { Rows = l.Earlier.Select(e => new { e.Title, e.Days, e.By }) }).ExecAsync(new AnsweringDataset($$"""[{"id":"urn:l","earlier":[{{row}}]}]""")));
    }

    [Theory]
    [InlineData("2147483648")]
    [InlineData("-3e9")]
    [InlineData("1e40")]
    public async Task A_number_too_big_for_its_property_is_named(string number)
    {
        var error = await Assert.ThrowsAsync<AnswerException>(
            () => Loan.Select(l => new { l.Days }).ExecAsync(new AnsweringDataset($$"""[{"id":"{{Id}}","days":{{number}}}]""")));
        Assert.Equal("days", error.Field);
        Assert.Contains($"days is {number}, which does not fit Int32", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_value_can_be_missing_where_the_type_says_so()
    {
        var rows = new AnsweringDataset("""[{"id":"https://example.org/a","note":null,"next":null,"earlier":null}]""");
        var row = Assert.Single(await Loan.Select(l => new { l.Note, l.Next, Title = l.Next!.Title, l.Earlier }).ExecAsync(rows));
        Assert.Equal((null, null, null), (row.Note, row.Next, row.Title));
        Assert.Empty(row.Earlier);
    }
}

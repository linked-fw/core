using System.Text.RegularExpressions;
using Linked.Tests.Contract;

namespace Linked.Tests;

/// <summary>The code of the README and of the PR text. What names a file is a part of that file; the rest is compiled and run from top to bottom.</summary>
public partial class ReadmeTests
{
    private const string Prelude = """
        using System;
        using System.Collections.Generic;
        using System.IO;
        using System.Linq;
        using System.Text.Json;
        using System.Threading;
        using System.Threading.Tasks;
        using Linked;
        using Linked.Ontologies;
        using People.Ontologies;
        using People.Shapes;

        public class MyDataset : IDataset
        {
            public static readonly List<string> Sent = new();
            public IReadOnlyCollection<string> Supports => [QueryFeatures.GroupBy, QueryFeatures.Min, QueryFeatures.Max];
            public Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default) =>
                Answer(query,
                    query.Contains("\"op\":\"ask\"") ? "false" : query.Contains("\"op\":\"count\"") ? "0" : query.Contains("\"one\":true") || query.Contains("\"subject\"") ? "null" : "[]");
            public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => Answer(query, "{\"id\":\"urn:new\"}");
            public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) =>
                Answer(query, JsonSerializer.Serialize(new { id = JsonDocument.Parse(query).RootElement.GetProperty("targetId").GetString() }));
            public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => Answer(query, "{\"deleted\":[],\"count\":0}");
            public Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default) => Answer(query, "{\"graph\":\"urn:graph\",\"changed\":true}");
            private static Task<JsonElement> Answer(string query, string answer)
            {
                Sent.Add(query);
                return Task.FromResult(JsonDocument.Parse(answer).RootElement);
            }
        }
        """;

    [Theory]
    [InlineData("README.md", 3)]
    [InlineData("docs/report.md", 2)]
    public async Task Code_of_the_example_is_what_the_example_has(string page, int atLeast)
    {
        var blocks = Blocks(await ReadAsync(page)).Where(b => b.File is not null).ToList();
        Assert.True(blocks.Count >= atLeast);
        foreach (var (file, code) in blocks)
        {
            // The text may leave out what stands before, between or after the lines it shows.
            var source = await ReadAsync(file!);
            Assert.All(code.Split("\n\n", StringSplitOptions.RemoveEmptyEntries), part => Assert.Contains(part.TrimEnd(), source, StringComparison.Ordinal));
        }

        var settings = JsonBlock().Match(await ReadAsync(page)).Groups[1].Value;
        Assert.Equal(await ReadAsync("examples/People/linked.datasets.json"), settings);
    }

    [Fact]
    public async Task Every_other_example_works()
    {
        // Nothing of a test leaves the machine.
        var program = await ProgramAsync();
        var statements = string.Join('\n', Blocks(await ReadAsync("README.md")).Where(b => b.File is null && b.Code != program).Select(b => b.Code))
            .Replace("https://data.example.org", Fixtures.TestServer.ClosedUrl(), StringComparison.Ordinal);
        var queries = Variable().Matches(statements).Select(m => m.Groups[1].Value).ToList();
        var source = $$"""
            {{Prelude}}
            public static class Readme
            {
                public static async Task<(string[] Queries, List<string> Sent, string? Turtle)> Run()
                {
                    LinkedStorage.SetDefaultDataset(new MyDataset());
                    {{statements}}
                    var results = new object?[] { {{string.Join(", ", queries)}} };
                    return (results.OfType<LinkedQuery>().Select(q => q.ToJson()).ToArray(), MyDataset.Sent, package);
                }
            }
            """;

        var (problems, assembly) = Compiler.Compile(source, "Readme", isolated: true);
        Assert.Empty(problems);
        var (written, sent, turtle) = await (Task<(string[], List<string>, string?)>)assembly!.GetType("Readme")!.GetMethod("Run")!.Invoke(null, null)!;

        Assert.True(written.Length > 25);
        Assert.All(written, json => Assert.StartsWith("{\"", json, StringComparison.Ordinal));
        Assert.True(sent.Count > 80);
        Assert.Contains(":Person", turtle, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_code_of_the_report_works()
    {
        var statements = string.Join('\n', Blocks(await ReadAsync("docs/report.md")).Where(b => b.File is null).Select(b => b.Code));
        var queries = Variable().Matches(statements).Select(m => m.Groups[1].Value);
        var (problems, assembly) = Compiler.Compile(
            $$"""
            {{Prelude}}
            public static class Report
            {
                public static string[] Run()
                {
                    {{statements}}
                    return new object?[] { {{string.Join(", ", queries)}} }.OfType<LinkedQuery>().Select(q => q.ToJson()).ToArray();
                }
            }
            """,
            "Report",
            isolated: true);
        Assert.Empty(problems);
        Assert.Equal(4, ((string[])assembly!.GetType("Report")!.GetMethod("Run")!.Invoke(null, null)!).Length);
    }

    [Fact]
    public async Task The_first_program_is_whole()
    {
        await using var server = new Fixtures.TestServer("""[{"id":"https://example.org/a","name":"Moa"}]""");
        var source = "global using System;\nglobal using System.Threading.Tasks;\n" + (await ProgramAsync()).Replace("http://localhost:4000", server.Url, StringComparison.Ordinal);
        var (problems, assembly) = Compiler.Compile(source, "FirstProgram", isolated: true, Microsoft.CodeAnalysis.OutputKind.ConsoleApplication);
        Assert.Empty(problems);
        assembly!.EntryPoint!.Invoke(null, [Array.Empty<string>()]);
        Assert.Contains("/people/Person\"", Assert.Single(server.Received).Body, StringComparison.Ordinal);
    }

    private static async Task<string> ProgramAsync() =>
        Assert.Single(Blocks(await ReadAsync("README.md")), b => b.Code.StartsWith("// Program.cs\n", StringComparison.Ordinal)).Code;

    private static Task<string> ReadAsync(string file) => File.ReadAllTextAsync(Path.Combine(ContractFiles.Library, file));

    private static IEnumerable<(string? File, string Code)> Blocks(string page) => CodeBlock().Matches(page)
        .Select(m => (m.Groups[1].Success ? m.Groups[1].Value : null, m.Groups[2].Value));

    [GeneratedRegex("```csharp\n(?:// (examples/\\S+)\n)?(.*?)```", RegexOptions.Singleline)]
    private static partial Regex CodeBlock();

    [GeneratedRegex("```json\n(.*?)```", RegexOptions.Singleline)]
    private static partial Regex JsonBlock();

    [GeneratedRegex(@"^var (\w+) =", RegexOptions.Multiline)]
    private static partial Regex Variable();
}

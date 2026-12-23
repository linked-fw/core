using System.Text.RegularExpressions;
using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>The code of the README, compiled and run from top to bottom.</summary>
public partial class ReadmeTests
{
    [Fact]
    public async Task Every_example_works()
    {
        var blocks = CodeBlock().Matches(await File.ReadAllTextAsync(Path.Combine(ContractFiles.Library, "README.md")))
            .Select(m => m.Groups[1].Value).ToList();
        var statements = string.Join('\n', blocks.Skip(1));
        var queries = Variable().Matches(statements).Select(m => m.Groups[1].Value).ToList();
        var source = $$"""
            using System;
            using System.Collections.Generic;
            using System.IO;
            using System.Linq;
            using System.Threading;
            using System.Threading.Tasks;
            {{blocks[0]}}
            public class MyDataset : ILinkedDataset
            {
                public static readonly List<string> Sent = new();
                public Task<string> SendAsync(string envelope, CancellationToken cancellationToken = default)
                {
                    Sent.Add(envelope);
                    return Task.FromResult("[]");
                }
            }
            public static class Readme
            {
                public static async Task<(string[] Queries, List<string> Sent, string? Turtle)> Run()
                {
                    {{statements}}
                    var results = new object[] { {{string.Join(", ", queries)}} };
                    return (results.OfType<LinkedQuery>().Select(q => q.ToJson()).ToArray(), MyDataset.Sent, package);
                }
            }
            """;

        var (problems, assembly) = Compiler.Compile(source, "Readme", isolated: true);
        Assert.Empty(problems);
        var (written, sent, turtle) = await (Task<(string[], List<string>, string?)>)assembly!.GetType("Readme")!.GetMethod("Run")!.Invoke(null, null)!;

        Assert.True(written.Length > 25);
        Assert.All(written, json => Assert.StartsWith("{\"", json, StringComparison.Ordinal));
        Assert.Equal(written[0].Length, written[1].Length);

        // Two queries. Then 13 shapes of the library and 3 of the example: twice a read and two writes each, and one alone.
        Assert.Equal(2 + 1 + (2 * 16) + 3 + 2 + (2 * 16), sent.Count);
        Assert.Contains(":Person", turtle, StringComparison.Ordinal);
    }

    [GeneratedRegex("```csharp\n(.*?)```", RegexOptions.Singleline)]
    private static partial Regex CodeBlock();

    [GeneratedRegex(@"^var (\w+) =", RegexOptions.Multiline)]
    private static partial Regex Variable();
}

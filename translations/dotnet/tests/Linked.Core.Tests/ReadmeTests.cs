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
        var statements = string.Join('\n', blocks.Skip(1)).Replace("new MyDataset()", "given", StringComparison.Ordinal);
        var queries = Variable().Matches(statements).Select(m => m.Groups[1].Value).ToList();
        var source = $$"""
            using System;
            using System.Collections.Generic;
            using System.Linq;
            using System.Threading.Tasks;
            {{blocks[0]}}
            public static class Readme
            {
                public static async Task<object[]> Run(ILinkedDataset given)
                {
                    {{statements}}
                    return new object[] { {{string.Join(", ", queries)}} };
                }
            }
            """;

        var (problems, assembly) = Compiler.Compile(source, "Readme");
        Assert.Empty(problems);
        var dataset = new RecordingDataset();
        var results = await (Task<object[]>)assembly!.GetType("Readme")!.GetMethod("Run")!.Invoke(null, [dataset])!;

        Assert.Equal(2, dataset.Envelopes.Count);
        Assert.True(results.Length > 25);
        Assert.All(results.OfType<LinkedQuery>(), query => Assert.StartsWith("{\"", query.ToJson(), StringComparison.Ordinal));
        Assert.Equal(((LinkedQuery)results[0]).ToJson().Length, ((LinkedQuery)results[1]).ToJson().Length);
    }

    [GeneratedRegex("```csharp\n(.*?)```", RegexOptions.Singleline)]
    private static partial Regex CodeBlock();

    [GeneratedRegex(@"^var (\w+) =", RegexOptions.Multiline)]
    private static partial Regex Variable();
}

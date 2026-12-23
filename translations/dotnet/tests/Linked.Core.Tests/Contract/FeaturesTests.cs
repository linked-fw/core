namespace Linked.Tests.Contract;

/// <summary>Keeps the table in <c>FEATURES.md</c> true.</summary>
public class FeaturesTests
{
    [Fact]
    public void The_table_has_every_feature_with_the_status_the_tests_give_it()
    {
        var rows = File.ReadLines(Path.Combine(ContractFiles.Library, "FEATURES.md"))
            .Where(line => line.StartsWith("| ", StringComparison.Ordinal) && !line.StartsWith("| Feature", StringComparison.Ordinal)
                && !line.StartsWith("| ---", StringComparison.Ordinal))
            .Select(line => line.Replace("\\|", "", StringComparison.Ordinal).Split('|', StringSplitOptions.TrimEntries))
            .Select(cells => $"{cells[1]}: {cells[2]}, {cells[4]}");
        var features = ContractFiles.Features.Select(feature =>
        {
            var written = Count(Corpus.Cases.Keys);
            var refused = Count(NotExpressible.Reasons.Keys);
            var status = written + refused == Count(ContractFiles.Cases.Keys) ? "done" : "todo";
            return $"{feature.Id}: {status}, {written}{(refused > 0 ? $" + {refused}" : "")}";

            int Count(IEnumerable<string> ids) => ids.Count(id => id[..id.LastIndexOf('/')] == feature.Id);
        });

        Assert.Equal(features, rows);
    }
}

using System.Text;
using System.Text.Json;
using Xunit.Abstractions;

namespace Linked.Tests.Contract;

/// <summary>Every case of the contract, byte for byte.</summary>
public class ContractTests(ITestOutputHelper output)
{
    /// <summary>
    /// What only core's builder refuses, with the case whose JSON it must give here: a quantifier is written first, whichever
    /// side of <c>&amp;&amp;</c> or <c>||</c> it stands on (contract README, "Where a case is silent").
    /// </summary>
    private static readonly Dictionary<string, string> AcceptedHere = new()
    {
        ["where.quantifier-logic/condition-first"] = "where.quantifier-logic/and-condition",
        ["where.quantifier-logic/condition-first-or"] = "where.quantifier-logic/or-condition",
    };

    static ContractTests() => Prepare();

    /// <summary>The prefixes and shapes the contract is written with.</summary>
    internal static void Prepare()
    {
        Prefixes.Add("field", Fixtures.Ns.Field);
        Prefixes.Add("ex", "https://data.example.org/");
        Shapes.Register(typeof(ContractTests).Assembly);
    }

    public static TheoryData<string> Written() => [.. Corpus.Cases.Keys];

    [Theory]
    [MemberData(nameof(Written))]
    public void Case(string id)
    {
        Assert.True(ContractFiles.Cases.TryGetValue(id, out var expected), $"The contract has no case {id}.");
        if ((AcceptedHere.TryGetValue(id, out var same) ? ContractFiles.Cases[same] : expected).Wire is { } wire)
        {
            var json = Corpus.Run(id);
            Assert.Equal(wire, json);
            Assert.Equal(Encoding.UTF8.GetBytes(wire), Encoding.UTF8.GetBytes(json));
        }
        else
        {
            var error = Assert.ThrowsAny<InvalidOperationException>(() => Corpus.Run(id));
            var kind = expected.Error!.Value.Name == "ShapeValidationError" ? typeof(ShapeValidationException)
                : id.StartsWith("shape.", StringComparison.Ordinal) ? typeof(ShapeException)
                : null;
            Assert.True(
                kind is null ? error is QueryException or ShapeException or ShapeValidationException : error.GetType() == kind,
                $"Core refuses this with \"{expected.Error}\"; here it fails with {error}");
            Assert.Contains(Refusals.Texts.GetValueOrDefault(id, expected.Error.Value.Message), error.Message, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void Every_case_is_written_or_listed_as_not_expressible()
    {
        var missing = ContractFiles.Ids.Except(Corpus.Ids).Except(NotExpressible.Reasons.Keys);
        var unknown = Corpus.Ids.Concat(NotExpressible.Reasons.Keys).Except(ContractFiles.Ids);
        var both = Corpus.Ids.Intersect(NotExpressible.Reasons.Keys);

        output.WriteLine($"{Corpus.Ids.Count} of {ContractFiles.Ids.Count} cases written; {NotExpressible.Reasons.Count} not expressible:");
        foreach (var (id, reason) in NotExpressible.Reasons)
        {
            output.WriteLine($"  {id}: {reason.Why}");
        }

        Assert.Empty(missing);
        Assert.Empty(unknown);
        Assert.Empty(both);
    }

    [Fact]
    public void The_contract_is_the_one_in_the_lock_file()
    {
        using var file = JsonDocument.Parse(File.ReadAllText(Path.Combine(ContractFiles.Library, "contract.lock.json")));
        var version = ContractFiles.Read("version.json");

        Assert.Equal(file.RootElement.GetProperty("contractVersion").GetString(), version.GetProperty("contractVersion").GetString());
        Assert.Equal(file.RootElement.GetProperty("digest").GetString(), ContractFiles.Digest());
        Assert.Equal(file.RootElement.GetProperty("digest").GetString(), version.GetProperty("digest").GetString());
        Assert.Equal(Wire.Version, version.GetProperty("wireVersion").GetString());
    }
}

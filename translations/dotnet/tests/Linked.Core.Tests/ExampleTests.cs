using System.Diagnostics;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>The example application, run as a program of its own against two servers.</summary>
public class ExampleTests
{
    [Fact]
    public async Task The_example_runs_without_a_server()
    {
        var start = new ProcessStartInfo("dotnet", [Path.Combine(AppContext.BaseDirectory, "People.dll")]) { RedirectStandardOutput = true };
        start.Environment.Remove("PEOPLE_URL");
        using var program = Process.Start(start)!;
        var output = await program.StandardOutput.ReadToEndAsync().WaitAsync(TimeSpan.FromMinutes(1));
        await program.WaitForExitAsync();
        Assert.Equal(0, program.ExitCode);
        Assert.Equal(5, output.Split("  -> ").Length - 1);
        Assert.Contains("Semmy, born in 1990, knows Moa and Quinn", output, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_example_runs()
    {
        await using var people = new TestServer(
            """[{"id": "https://example.org/semmy", "name": "Semmy", "birthDate": {"__dt": "1990-05-01T00:00:00.000Z"}, "friends": [{"id": "https://example.org/moa", "name": "Moa"}, {"id": "https://example.org/quinn", "name": "Quinn"}]}]""",
            """{"id": "https://example.org/jinx", "name": "Jinx", "email": "jinx@example.org", "address": {"id": "https://example.org/a1", "street": "Kerkstraat 1", "country": "NL"}}""",
            """{"id": "https://example.org/semmy"}""");
        await using var billing = new TestServer(
            """[{"id": "https://example.org/i1", "number": "2026-001", "lines": [{"id": "https://example.org/l1", "product": "Tea", "quantity": 3, "unitPrice": 2.5}]}]""",
            "{}");

        var start = new ProcessStartInfo("dotnet", [Path.Combine(AppContext.BaseDirectory, "People.dll")])
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        start.Environment["PEOPLE_URL"] = people.Url;
        start.Environment["PEOPLE_TOKEN"] = "for-people";
        start.Environment["BILLING_URL"] = billing.Url;
        using var program = Process.Start(start)!;
        var output = program.StandardOutput.ReadToEndAsync();
        var errors = program.StandardError.ReadToEndAsync();
        await program.WaitForExitAsync().WaitAsync(TimeSpan.FromMinutes(1));

        Assert.Equal("", await errors);
        Assert.Equal(0, program.ExitCode);
        Assert.Equal(
            """
            Semmy, born in 1990, knows Moa and Quinn
            2026-001: 7.5
            Jinx is https://example.org/jinx
            Property 'name' must be at least 1 character(s), but was given 0.
            Property 'email' must match /^[^@\s]+@[^@\s]+$/, but was given "nowhere".

            """,
            await output);

        // The JSON the PR text shows.
        var report = await File.ReadAllTextAsync(Path.Combine(Contract.ContractFiles.Library, "docs", "report.md"));
        Assert.Contains($"```text\n{people.Received.First().Body[9..^2]}\n```", report, StringComparison.Ordinal);

        // Each store has its own shapes and its own token, and the refused person reached neither.
        Assert.Equal(3, people.Received.Count);
        Assert.Equal(2, billing.Received.Count);
        Assert.All(people.Received, r => Assert.Contains("for-people", r.Headers["authorization"], StringComparison.Ordinal));
        Assert.All(people.Received, r => Assert.DoesNotContain("/Invoice", r.Body, StringComparison.Ordinal));
        Assert.All(billing.Received, r => Assert.False(r.Headers.ContainsKey("authorization")));
        Assert.All(billing.Received, r => Assert.Contains("/Invoice", r.Body, StringComparison.Ordinal));
    }
}

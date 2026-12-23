using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

namespace Linked.Tests.Contract;

/// <summary>Queries the C# compiler refuses, so that nobody can write them.</summary>
public class CompilerTests
{
    private static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!)
            .Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    public static TheoryData<string> Refused() => [.. NotExpressible.Reasons.Where(r => r.Value.Code is not null).Select(r => r.Key)];

    [Theory]
    [MemberData(nameof(Refused))]
    public void The_compiler_refuses(string id)
    {
        var reason = NotExpressible.Reasons[id];
        Assert.Contains(reason.Error, Errors(reason.Code!));
    }

    [Theory]
    [InlineData("Linked<Person>.Where(p => p.Friends.Any(f => f.Name == \"Moa\")).Select(p => p.Name)")]
    [InlineData("Linked<Person>.Upsert(p => new Person { Name = \"Moa\" }).For(\"ex:p1\")")]
    [InlineData("(TermsQuery)Triples.ToNodes(\"ex:a\")")]
    public void And_accepts_what_is_right(string code) => Assert.Empty(Errors(code));

    [Theory]
    [InlineData("Linked<Person>.Where(p => p.Nmae == \"Moa\")", "CS1061")]
    [InlineData("Linked<Person>.Where(p => p.BirthDate == \"today\")", "CS0019")]
    [InlineData("Linked<Person>.Create(() => new Person { Name = 3 })", "CS0029")]
    [InlineData("Linked<Person>.Create(() => new Person { BestFriend = new Topic() })", "CS0029")]
    [InlineData("Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { g.Hobby })", "CS1061")]
    public void Mistakes_with_names_and_types_do_not_compile(string code, string error) => Assert.Contains(error, Errors(code));

    private static IEnumerable<string> Errors(string expression)
    {
        var source = $$"""
            using System;
            using System.Collections.Generic;
            using System.Linq;
            using Linked;

            public class Topic : Shape { }

            public class Person : Shape
            {
                public string? Name { get; set; }
                public string? Hobby { get; set; }
                public DateTime? BirthDate { get; set; }
                public Person? BestFriend { get; set; }
                public IReadOnlyList<Person> Friends { get; set; } = [];
            }

            public static class Query
            {
                public static object Build() => {{expression}};
            }
            """;
        return CSharpCompilation
            .Create("Query", [CSharpSyntaxTree.ParseText(source)], References,
                new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable))
            .GetDiagnostics()
            .Where(d => d.Severity == DiagnosticSeverity.Error)
            .Select(d => d.Id)
            .ToList();
    }
}

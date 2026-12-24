namespace Linked.Tests.Contract;

/// <summary>Queries the C# compiler refuses, so that nobody can write them.</summary>
public class CompilerTests
{
    public static TheoryData<string> Refused() => [.. NotExpressible.Reasons.Keys];

    [Theory]
    [MemberData(nameof(Refused))]
    public void The_compiler_refuses(string id)
    {
        var reason = NotExpressible.Reasons[id];
        Assert.Contains(reason.Error, Errors(reason.Code));
    }

    [Theory]
    [InlineData("Person.Select().Where(p => p.Friends.Any(f => f.Name == \"Moa\")).Select(p => p.Name)")]
    [InlineData("Person.Upsert(p => new Person { Name = \"Moa\" }).For(\"ex:p1\")")]
    [InlineData("(TermsQuery)Triples.ToNodes(\"ex:a\")")]
    public void And_accepts_what_is_right(string code) => Assert.Empty(Errors(code));

    [Theory]
    [InlineData("Person.Select().Where(p => p.Nmae == \"Moa\")", "CS1061")]
    [InlineData("Person.Select().Where(p => p.BirthDate == \"today\")", "CS0019")]
    [InlineData("Person.Create(() => new Person { Name = 3 })", "CS0029")]
    [InlineData("Person.Create(() => new Person { BestFriend = new Topic() })", "CS0029")]
    [InlineData("Person.Select().GroupBy(p => p.Hobby).Select(g => new { g.Hobby })", "CS1061")]
    [InlineData("Person.Select().Count > 3", "CS0019")]
    [InlineData("Person.Select().Where(p => p.Name == \"Moa\") ? 1 : 0", "CS0029")]
    [InlineData("Person.Update(p => new Person { Name = \"Moa\" }).For(\"ex:p1\").Where(p => p.Name == \"Moa\")", "CS1061")]
    [InlineData("Person.Update(p => new Person { Name = \"Moa\" }).For(\"ex:p1\").For(\"ex:p2\")", "CS1061")]
    [InlineData("Person.Select().First()", "CS1061")]
    [InlineData("new List<object>(Person.Select())", "CS1503")]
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
        return Compiler.Compile(source, "Query").Errors.Select(d => d.Id);
    }
}

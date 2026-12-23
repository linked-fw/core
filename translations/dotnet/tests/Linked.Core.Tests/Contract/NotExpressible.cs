namespace Linked.Tests.Contract;

/// <summary>
/// The cases that cannot be written in this library, each a query core refuses. <c>Code</c> is the nearest C#, which the
/// compiler rejects with <c>Error</c>; <see cref="CompilerTests"/> proves it. No case with a JSON form is in this list.
/// </summary>
internal static class NotExpressible
{
    private const string NoInto = "The library has no way to name the graph a write goes to, as the wire has none.";
    private const string NoUpsertOfMany = "An upsert has one target: the query has For(id) and nothing else.";
    private const string DeletesByIdOnly = "Deleting nodes without a shape gives a finished query, which takes no conditions.";
    private const string QuantifierLast =
        "Not refused here: && and || take conditions in any order, and the library writes the quantifier first, as the wire needs it.";

    public static readonly IReadOnlyDictionary<string, Reason> Reasons = new Dictionary<string, Reason>
    {
        ["select.inline-filter/not-a-condition"] = new("Where takes a condition.", "Linked<Person>.Select(p => p.Friends.Where(f => f.Name))", "CS1662"),
        ["where.equals/node-invalid"] = new("A node is compared with a node.", "Linked<Person>.Where(p => p.BestFriend == \"p3\")", "CS0019"),
        ["where.quantifiers/not-a-condition"] = new("Any takes a condition.", "Linked<Person>.Where(p => p.Friends.Any(f => f.Name))", "CS1662"),
        ["where.quantifier-logic/condition-first"] = new(QuantifierLast),
        ["where.quantifier-logic/condition-first-or"] = new(QuantifierLast),
        ["create/no-data"] = new("Create takes the data.", "Linked<Person>.Create()", "CS1501"),
        ["create/into"] = new(NoInto, "Linked<Person>.Create(new Person()).Into(\"urn:graph:a\")", "CS1061"),
        ["create/into-empty"] = new(NoInto, "Linked<Person>.Create(new Person()).Into(\"\")", "CS1061"),
        ["update/no-data"] = new("Update takes the data.", "Linked<Person>.Update()", "CS1501"),
        ["update/into"] = new(NoInto, "Linked<Person>.Update(p => new Person { Hobby = \"Chess\" }).For(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["upsert/for-all"] = new(NoUpsertOfMany, "Linked<Person>.Upsert(p => new Person { Name = \"Moa\" }).ForAll()", "CS7036"),
        ["upsert/where"] = new(NoUpsertOfMany, "Linked<Person>.Upsert(p => new Person { Name = \"Moa\" }).Where(p => p.Name == \"Moa\")", "CS1061"),
        ["delete/into"] = new(NoInto, "Linked<Person>.Delete(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["delete.shapeless/where"] = new(DeletesByIdOnly, "Node.Delete(\"ex:p1\").Where(p => true)", "CS1061"),
        ["delete.shapeless/all"] = new(DeletesByIdOnly, "Node.Delete(\"ex:p1\").All()", "CS1501"),
        ["delete.shapeless/into"] = new(NoInto, "Node.Delete(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["group-by.refusals/no-keys"] = new("GroupBy takes the key.", "Linked<Person>.All.GroupBy()", "CS7036"),
        ["triples/limit-fraction"] = new("Take takes a whole number.", "Triples.ForNode(\"ex:p1\").Take(1.5)", "CS1503"),
        ["triples.terms/two-lists"] = new(
            "A read that lists the terms of one position has no second list.", "Triples.ToNodes(\"ex:a\").WithPredicates(\"ex:b\")", "CS1061"),
        ["triples.terms/exec"] = new(
            "Which terms occur is a query of its own type, never one that gives triples.", "(TriplesQuery)Triples.ToNodes(\"ex:a\")", "CS0030"),
        ["triples.terms/one-term"] = new("And the other way around.", "(TermsQuery)Triples.ToNode(\"ex:a\")", "CS0030"),
    };

    internal sealed record Reason(string Why, string? Code = null, string? Error = null);
}

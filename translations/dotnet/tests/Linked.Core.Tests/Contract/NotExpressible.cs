namespace Linked.Tests.Contract;

/// <summary>
/// The cases that cannot be written in this library, each a query core refuses. <c>Code</c> is the nearest C#, which the
/// compiler rejects with <c>Error</c>; <see cref="CompilerTests"/> proves it. No case with a JSON form is in this list.
/// </summary>
internal static class NotExpressible
{
    private const string NoInto = "The library has no way to name the graph a write goes to, as the wire has none.";
    private const string NoUpsertOfMany = "An upsert has one target: the query has For(id) and nothing else.";
    private const string NoListForAll = "A write to every instance has no parameter, so a list cannot be lost in it.";
    private const string DeletesByIdOnly = "Deleting nodes without a shape gives a finished query, which takes no conditions.";

    public static readonly IReadOnlyDictionary<string, Reason> Reasons = new Dictionary<string, Reason>
    {
        ["select.inline-filter/not-a-condition"] = new("Where takes a condition.", "Person.Select(p => p.Friends.Where(f => f.Name))", "CS1662"),
        ["where.quantifiers/not-a-condition"] = new("Any takes a condition.", "Person.Select().Where(p => p.Friends.Any(f => f.Name))", "CS1662"),
        ["where.outer/other-query"] = new(
            "Outside its lambda, a parameter has no name and no value.", "Person.Select().Where(p => p.Name == \"Moa\").Where(q => q.Name == p.Name)", "CS0103"),
        ["select.shared-nodes/matches-unnamed"] = new(
            "A lambda holds no variable for a path to match, so each path is given the name itself.", "Person.Select(p => p.Hobby.Matches(p.BestFriend!.Hobby))", "CS1061"),
        ["where.logic/node"] = new("Where takes a condition.", "Person.Select().Where(p => p)", "CS1662"),
        ["create/no-data"] = new("Create takes the data.", "Person.Create()", "CS1501"),
        ["create/into"] = new(NoInto, "Person.Create(new Person()).Into(\"urn:graph:a\")", "CS1061"),
        ["create/into-empty"] = new(NoInto, "Person.Create(new Person()).Into(\"\")", "CS1061"),
        ["update/no-data"] = new("Update takes the data.", "Person.Update()", "CS1501"),
        ["update/into"] = new(NoInto, "Person.Update(p => new Person { Hobby = \"Chess\" }).For(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["upsert/for-all"] = new(NoUpsertOfMany, "Person.Upsert(p => new Person { Name = \"Moa\" }).ForAll()", "CS7036"),
        ["upsert/where"] = new(NoUpsertOfMany, "Person.Upsert(p => new Person { Name = \"Moa\" }).Where(p => p.Name == \"Moa\")", "CS1061"),
        ["delete/into"] = new(NoInto, "Person.Delete(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["delete/where-after-ids"] = new("A delete by ids is finished.", "Person.Delete(\"ex:p1\").Where(p => p.Name == \"Moa\")", "CS1061"),
        ["delete/all-after-where"] = new("A delete with a condition has no way back to all.", "Person.DeleteWhere(p => p.Name == \"Moa\").DeleteAll()", "CS0176"),
        ["delete/all-list"] = new(NoListForAll, "Person.DeleteAll([\"ex:p1\"])", "CS1501"),
        ["delete/all-builder-list"] = new(NoListForAll, "Person.DeleteAll(Array.Empty<NodeId>())", "CS1501"),
        ["update.bulk/all-list"] = new(NoListForAll, "Person.Update(p => new Person { Hobby = \"Chess\" }).ForAll([\"ex:p1\"])", "CS1501"),
        ["update.bulk/all-empty-list"] = new(NoListForAll, "Person.Update(p => new Person { Hobby = \"Chess\" }).ForAll(Array.Empty<NodeId>())", "CS1501"),
        ["update.bulk/where-after-one"] = new(
            "An update of one node takes no condition.", "Person.Update(p => new Person { Hobby = \"Chess\" }).For(\"ex:p1\").Where(p => p.Name == \"Moa\")", "CS1061"),
        ["select.paging/limit-fraction"] = new("Take takes a whole number.", "Person.Select(p => p.Name).Take(1.5)", "CS1503"),
        ["delete.shapeless/where"] = new(DeletesByIdOnly, "Shape.Delete(\"ex:p1\").Where(p => true)", "CS1061"),
        ["delete.shapeless/all"] = new(DeletesByIdOnly, "Shape.Delete(\"ex:p1\").All()", "CS1501"),
        ["delete.shapeless/into"] = new(NoInto, "Shape.Delete(\"ex:p1\").Into(\"urn:graph:a\")", "CS1061"),
        ["group-by.refusals/no-keys"] = new("GroupBy takes the key.", "Person.Select().GroupBy()", "CS7036"),
        ["triples/limit-fraction"] = new("Take takes a whole number.", "Triples.ForNode(\"ex:p1\").Take(1.5)", "CS1503"),
        ["triples.terms/two-lists"] = new(
            "A read that lists the terms of one position has no second list.", "Triples.ToNodes(\"ex:a\").WithPredicates(\"ex:b\")", "CS1061"),
        ["triples.terms/exec"] = new(
            "Which terms occur is a query of its own type, never one that gives triples.", "(TriplesQuery)Triples.ToNodes(\"ex:a\")", "CS0030"),
        ["triples.terms/one-term"] = new("And the other way around.", "(TermsQuery)Triples.ToNode(\"ex:a\")", "CS0030"),
        ["shape-sync.failures/no-shape"] = new("Only a shape class can be named.", "((IDataset)null!).SyncShapeAsync<string>()", "CS0311"),
    };

    internal sealed record Reason(string Why, string Code, string Error);
}

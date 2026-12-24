namespace Linked.Tests.Fixtures;

/// <summary>What the component on a page gets.</summary>
internal sealed record PersonCardRow(string? Name, string? Hobby);

/// <summary>The nodes and names the contract uses.</summary>
internal static class Nodes
{
    public static Shape Entity(string id) => Node.Ref("linked://tmp/entities/" + id);

    public static T Entity<T>(string id)
        where T : Shape => Node.Ref<T>("linked://tmp/entities/" + id);

    public static string Field(string name) => Ns.Field + name;

    /// <summary>What a component on a page would ask for.</summary>
    public static IFieldSource<PersonCardRow> PersonCard { get; } = Person.Select(p => new PersonCardRow(p.Name, p.Hobby));

    /// <summary>Builds a query while the context "user" has a value.</summary>
    public static T WithUser<T>(Func<T> build, string id = "p3")
    {
        using (QueryContext.Set("user", Entity(id)))
        {
            return build();
        }
    }

    /// <summary>Sends a query and gives what the dataset received.</summary>
    public static string Sent(LinkedQuery query)
    {
        var dataset = new RecordingDataset();
        query.ExecAsync(dataset).GetAwaiter().GetResult();
        return Assert.Single(dataset.Envelopes);
    }
}

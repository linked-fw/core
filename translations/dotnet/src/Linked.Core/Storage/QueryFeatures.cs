namespace Linked;

/// <summary>What some stores can do and others cannot: a store lists it in <see cref="IDataset.Supports"/>.</summary>
public static class QueryFeatures
{
    /// <summary>Grouped rows.</summary>
    public const string GroupBy = "groupBy";

    /// <summary>The lowest of several values.</summary>
    public const string Min = "min";

    /// <summary>The highest of several values.</summary>
    public const string Max = "max";

    /// <summary>Keeps the rows whose paths of one name end at a common node or value.</summary>
    public const string SharedNodes = "sharedNodes";

    /// <summary>Asks whether a node exists. A store without it is asked for one row instead.</summary>
    public const string Ask = "ask";

    /// <summary>Deletes nodes whatever their type.</summary>
    public const string ShapelessDelete = "shapelessDelete";

    /// <summary>Reads triples.</summary>
    public const string Triples = "triples";

    /// <summary>Reads triples by their predicate or object.</summary>
    public const string TriplesPattern = "triplesPattern";

    /// <summary>Tells which of a list of terms occur in triples.</summary>
    public const string TriplesTerms = "triplesTerms";

    /// <summary>Holds transactions.</summary>
    public const string Transactions = "transactions";

    /// <summary>Refuses a query a store would answer wrongly: without the feature it would leave that part of the query out.</summary>
    internal static void Require(IDataset dataset, IReadOnlyList<string> features)
    {
        var missing = features.Where(f => !dataset.Supports.Contains(f)).ToArray();
        if (missing.Length > 0)
        {
            throw new DatasetException(
                $"This query needs {string.Join(" and ", missing.Select(f => $"'{f}'"))}, which {NameOf(dataset)} does not list in Supports. Nothing was sent. " +
                "Run it on a dataset that does: query.ExecAsync(dataset).");
        }
    }

    internal static string NameOf(IDataset dataset) => dataset.GetType() is var type && dataset.ToString() is { Length: > 0 } text && text != type.ToString()
        ? text
        : type.Name;
}

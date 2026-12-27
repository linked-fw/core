namespace Linked.Tests.Fixtures;

/// <summary>
/// Tests of what holds for the whole process: the datasets, the prefixes, the ontologies and the trace. They run after all others, one
/// by one.
/// </summary>
[CollectionDefinition(Name, DisableParallelization = true)]
public sealed class ProcessCollection
{
    public const string Name = "Process";
}

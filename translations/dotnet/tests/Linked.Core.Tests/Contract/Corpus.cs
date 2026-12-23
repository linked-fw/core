using System.Collections;
using System.Reflection;

namespace Linked.Tests.Contract;

/// <summary>The cases of one feature, each written as a developer would write the query.</summary>
internal sealed class Feature(string id) : IEnumerable<KeyValuePair<string, Func<object>>>
{
    private readonly Dictionary<string, Func<object>> _cases = [];

    public string Id { get; } = id;

    /// <summary>A query, a field set, the metadata of a refused shape, or the text a dataset was sent.</summary>
    public Func<object> this[string name]
    {
        set => _cases.Add($"{Id}/{name}", value);
    }

    public IEnumerator<KeyValuePair<string, Func<object>>> GetEnumerator() => _cases.GetEnumerator();

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

/// <summary>Marks a class whose static fields are <see cref="Feature"/>s.</summary>
[AttributeUsage(AttributeTargets.Class)]
internal sealed class CorpusAttribute : Attribute;

/// <summary>All cases the test suite has written.</summary>
internal static class Corpus
{
    public static IReadOnlyDictionary<string, Func<object>> Cases { get; } = typeof(Corpus).Assembly.GetTypes()
        .Where(t => t.IsDefined(typeof(CorpusAttribute)))
        .SelectMany(t => t.GetFields(BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public))
        .Where(f => f.FieldType == typeof(Feature))
        .SelectMany(f => (Feature)f.GetValue(null)!)
        .ToDictionary(c => c.Key, c => c.Value);

    /// <summary>Builds a case and gives its JSON.</summary>
    public static string Run(string id) => Cases[id]() switch
    {
        LinkedQuery query => query.ToJson(),
        FieldSet fields => fields.ToJson(),
        ShapeMetadata shape => shape.Id,
        string sent => sent,
        var other => throw new InvalidOperationException($"{id} gives a {other.GetType()}."),
    };
}

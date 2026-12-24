using System.Text.Json;

namespace Linked;

/// <summary>
/// One node of an answer whose fields are known only when the program runs: what a select by labels or with a
/// <see cref="FieldSet"/> gives, and what an update answers. A select with a lambda gives rows of its own type instead.
/// </summary>
public sealed class Row
{
    private readonly JsonElement _json;
    private readonly ShapeMetadata? _shape;
    private readonly Place _place;

    internal Row(JsonElement json, ShapeMetadata? shape, Place place) => (_json, _shape, _place) = (json, shape, place);

    /// <summary>The IRI of the node.</summary>
    public string Id => AnswerReader.Id(_json, _place);

    /// <summary>The names of the fields, as the answer has them.</summary>
    public IReadOnlyList<string> Names => [.. _json.EnumerateObject().Select(p => p.Name).Where(name => name != "id")];

    /// <summary>
    /// A field, in the type its property has in the shape class: a node, and each of several, is a <see cref="Row"/>.
    /// </summary>
    /// <exception cref="AnswerException">The answer has no such field, or its value does not fit the property.</exception>
    public object? this[string name]
    {
        get
        {
            var (value, place) = (Find(name), _place.Field(name));
            return _shape?.Find(name) switch
            {
                { List: false, IsRelation: true, IsMany: var isMany } => Nodes(value, place, isMany),
                { Member.PropertyType: var type } => AnswerReader.Read(value, type, place),
                _ => AnswerReader.Natural(value, place),
            };
        }
    }

    /// <summary>
    /// A field as a type of your choice: <c>row.Get&lt;string&gt;("name")</c>, <c>row.Get&lt;Row&gt;("bestFriend")</c>,
    /// <c>row.Get&lt;IReadOnlyList&lt;Row&gt;&gt;("friends")</c>.
    /// </summary>
    /// <exception cref="AnswerException">The answer has no such field, or its value does not fit the type.</exception>
    public T Get<T>(string name)
    {
        ArgumentNullException.ThrowIfNull(name);
        var (value, place) = (Find(name), _place.Field(name));
        var element = ValueType.SetElement(typeof(T));
        if (typeof(T) == typeof(string) && _shape?.Find(name) is { IsRelation: true })
        {
            value = AnswerReader.IdOf(value, place);
        }

        return (T)((element ?? typeof(T)) != typeof(Row) ? AnswerReader.Read(value, typeof(T), place)
            : Nodes(value, place, isMany: element is not null) switch
            {
                null => null,
                Row row => row,
                List<Row> rows => AnswerReader.Collect(rows, typeof(T), element!, place),
                _ => throw place.Wrong($"is {AnswerReader.Kind(value)}, not a node."),
            })!;
    }

    /// <summary>The row as JSON.</summary>
    public override string ToString() => _json.GetRawText();

    private JsonElement Find(string name) => AnswerReader.Field(_json, name, _place);

    /// <summary>The nodes under a relation, each read by the shape the relation leads to.</summary>
    private object? Nodes(JsonElement value, Place place, bool isMany)
    {
        // The label can also hold a number: the size of the relation.
        var shape = _shape?.Find(place.Name) is { } property ? Relations.ShapeOfMembers(property) : null;
        return value.ValueKind switch
        {
            JsonValueKind.Null when !isMany => null,
            JsonValueKind.Object when !isMany => Checked(value, place),
            JsonValueKind.Number or JsonValueKind.String => AnswerReader.Natural(value, place),
            _ => AnswerReader.Items(value, place).Select(item => Checked(item.Value, item.Place)).ToList(),
        };

        Row Checked(JsonElement node, Place at)
        {
            AnswerReader.Id(node, at);
            return new Row(node, shape, at);
        }
    }
}

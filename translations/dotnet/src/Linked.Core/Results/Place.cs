namespace Linked;

/// <summary>Where in an answer a value stands, for the message when it does not fit.</summary>
internal sealed class Place(Place? outer, string name)
{
    public static readonly Place Answer = new(null, "");

    public string Name { get; } = name;

    public Place Field(string label) => new(this, label);

    public Place Item(int index) => new(this, $"[{index}]");

    public AnswerException Wrong(string reason) => new($"The answer does not fit the query: {(this == Answer ? "it" : ToString())} {reason}", Label);

    /// <summary>The nearest name: that of the list, for one of its members.</summary>
    private string Label => Name.StartsWith('[') ? outer?.Label ?? "" : Name;

    public override string ToString()
    {
        var before = outer?.ToString() ?? "";
        return before.Length == 0 || Name.StartsWith('[') ? before + Name : before + "." + Name;
    }
}

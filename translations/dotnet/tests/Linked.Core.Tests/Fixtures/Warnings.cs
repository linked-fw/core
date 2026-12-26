namespace Linked.Tests.Fixtures;

/// <summary>Collects what the library warns of, until it is disposed. For tests of the <see cref="ProcessCollection"/> only.</summary>
internal sealed class Warnings : IDisposable
{
    private readonly Action<string>? _before = LinkedStorage.OnWarning;

    public Warnings() => LinkedStorage.OnWarning = Texts.Add;

    public List<string> Texts { get; } = [];

    public void Dispose() => LinkedStorage.OnWarning = _before;
}

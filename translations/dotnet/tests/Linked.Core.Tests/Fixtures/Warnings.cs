using System.Diagnostics;

namespace Linked.Tests.Fixtures;

/// <summary>Collects what the library warns of, until it is disposed. For tests of the <see cref="ProcessCollection"/> only.</summary>
internal sealed class Warnings : TraceListener
{
    public Warnings() => Trace.Listeners.Add(this);

    public List<string> Texts { get; } = [];

    public override void TraceEvent(TraceEventCache? eventCache, string source, TraceEventType eventType, int id, string? message) => Texts.Add(message!);

    public override void Write(string? message)
    {
    }

    public override void WriteLine(string? message)
    {
    }

    protected override void Dispose(bool disposing)
    {
        Trace.Listeners.Remove(this);
        base.Dispose(disposing);
    }
}

namespace Linked.Tests.Fixtures;

/// <summary>A dataset that remembers what it was sent and answers with an empty list.</summary>
internal sealed class RecordingDataset : ILinkedDataset
{
    public List<string> Envelopes { get; } = [];

    public Task<string> SendAsync(string envelope, CancellationToken cancellationToken = default)
    {
        Envelopes.Add(envelope);
        return Task.FromResult("[]");
    }
}

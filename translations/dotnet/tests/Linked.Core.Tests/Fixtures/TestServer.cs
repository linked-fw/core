using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Linked.Tests.Fixtures;

/// <summary>A request as it came over the wire. The names of the headers are in lower case.</summary>
internal sealed record Received(string Line, IReadOnlyDictionary<string, string> Headers, string Body);

/// <summary>What the server does with a request: an answer, or closing the connection when there is none.</summary>
internal sealed record Reply(int Status, string? Body = null, IReadOnlyDictionary<string, string>? Headers = null, string? Reason = null)
{
    /// <summary>Closes the connection before the end of the body.</summary>
    public bool Cut { get; init; }

    /// <summary>Closes the connection without an answer.</summary>
    public static readonly Reply Closed = new(0);

    /// <summary>Closes the connection in the middle of the headers.</summary>
    public static readonly Reply ClosedInHeaders = new(-1);

    public static implicit operator Reply(string json) => new(200, json);
}

/// <summary>A small HTTP server on this machine, which keeps every byte it is sent.</summary>
internal sealed class TestServer : IAsyncDisposable
{
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private readonly CancellationTokenSource _stop = new();
    private readonly Func<Received, Task<Reply>> _answer;
    private readonly Task _loop;

    public TestServer(Func<Received, Task<Reply>> answer)
    {
        _answer = answer;
        _listener.Start();
        Url = $"http://127.0.0.1:{((IPEndPoint)_listener.LocalEndpoint).Port}";
        _loop = AcceptAsync();
    }

    /// <param name="replies">The answers, one after the other; after them the connection is closed.</param>
    public TestServer(params Reply[] replies)
        : this(Next(new(replies)))
    {
    }

    public string Url { get; }

    public ConcurrentQueue<Received> Received { get; } = new();

    /// <summary>An address where nothing listens.</summary>
    public static string ClosedUrl()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return $"http://127.0.0.1:{((IPEndPoint)listener.LocalEndpoint).Port}";
    }

    public async ValueTask DisposeAsync()
    {
        await _stop.CancelAsync();
        _listener.Stop();
        await _loop;
        _stop.Dispose();
    }

    private static Func<Received, Task<Reply>> Next(ConcurrentQueue<Reply> replies) =>
        _ => Task.FromResult(replies.TryDequeue(out var reply) ? reply : Reply.Closed);

    private async Task AcceptAsync()
    {
        try
        {
            while (true)
            {
                _ = ServeAsync(await _listener.AcceptTcpClientAsync(_stop.Token));
            }
        }
        catch (Exception error) when (error is OperationCanceledException or SocketException or ObjectDisposedException
            || (error is InvalidOperationException && _stop.IsCancellationRequested))
        {
            // It was stopped, before or while it waited for the next one.
        }
    }

    private async Task ServeAsync(TcpClient client)
    {
        using (client)
        {
            try
            {
                var stream = client.GetStream();
                while (await ReadAsync(stream) is { } request)
                {
                    Received.Enqueue(request);
                    var reply = await _answer(request);
                    if (reply == Reply.Closed)
                    {
                        return;
                    }

                    if (reply == Reply.ClosedInHeaders)
                    {
                        await stream.WriteAsync("HTTP/1.1 200 OK\r\ncontent-len"u8.ToArray(), _stop.Token);
                        return;
                    }

                    var body = Encoding.UTF8.GetBytes(reply.Body ?? "");
                    var head = new StringBuilder($"HTTP/1.1 {reply.Status} {reply.Reason ?? new HttpResponseMessage((HttpStatusCode)reply.Status).ReasonPhrase ?? "unknown"}\r\n");
                    foreach (var (name, value) in reply.Headers ?? new Dictionary<string, string> { ["content-type"] = "application/json" })
                    {
                        head.Append(CultureInfo.InvariantCulture, $"{name}: {value}\r\n");
                    }

                    if (reply.Status != 204)
                    {
                        head.Append(CultureInfo.InvariantCulture, $"content-length: {body.Length + (reply.Cut ? 1 : 0)}\r\n");
                    }

                    await stream.WriteAsync(Encoding.Latin1.GetBytes(head.Append("\r\n").ToString()), _stop.Token);
                    await stream.WriteAsync(body, _stop.Token);
                    if (reply.Cut)
                    {
                        return;
                    }
                }
            }
            catch (Exception error) when (error is IOException or OperationCanceledException or ObjectDisposedException)
            {
            }
        }
    }

    private async Task<Received?> ReadAsync(NetworkStream stream)
    {
        var bytes = new List<byte>();
        var one = new byte[1];
        while (bytes.Count < 4 || !(bytes[^4] == '\r' && bytes[^3] == '\n' && bytes[^2] == '\r' && bytes[^1] == '\n'))
        {
            if (await stream.ReadAsync(one, _stop.Token) == 0)
            {
                return null;
            }

            bytes.Add(one[0]);
        }

        var lines = Encoding.Latin1.GetString([.. bytes]).Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
        var headers = lines.Skip(1).Select(line => line.Split(": ", 2)).ToDictionary(p => p[0].ToLowerInvariant(), p => p[1]);
        var body = new byte[int.Parse(headers.GetValueOrDefault("content-length", "0"), CultureInfo.InvariantCulture)];
        await stream.ReadExactlyAsync(body, _stop.Token);
        return new(lines[0], headers, Encoding.UTF8.GetString(body));
    }
}

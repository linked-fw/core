using System.Net;
using System.Net.Sockets;
using System.Text;

namespace People;

/// <summary>Two servers that always give the same answers, so that the example runs without a data server. Not part of an application.</summary>
internal sealed class Demo : IDisposable
{
    private static readonly Dictionary<string, string> Answers = new()
    {
        ["people/readQuery"] = """[{"id": "https://example.org/semmy", "name": "Semmy", "birthDate": {"__dt": "1990-05-01T00:00:00.000Z"}, "friends": [{"id": "https://example.org/moa", "name": "Moa"}, {"id": "https://example.org/quinn", "name": "Quinn"}]}]""",
        ["people/createQuery"] = """{"id": "https://example.org/jinx", "name": "Jinx", "email": "jinx@example.org"}""",
        ["people/updateQuery"] = """{"id": "https://example.org/semmy"}""",
        ["billing/readQuery"] = """[{"id": "https://example.org/i1", "number": "2026-001", "lines": [{"id": "https://example.org/l1", "product": "Tea", "quantity": 3, "unitPrice": 2.5}]}]""",
        ["billing/updateQuery"] = "{}",
    };

    private readonly List<HttpListener> _servers = [];

    /// <summary>Starts them, unless the environment names servers.</summary>
    public static Demo StartWhenNeeded()
    {
        var demo = new Demo();
        if (Environment.GetEnvironmentVariable("PEOPLE_URL") is null)
        {
            Environment.SetEnvironmentVariable("PEOPLE_URL", demo.Start("people"));
            Environment.SetEnvironmentVariable("BILLING_URL", demo.Start("billing"));
        }

        return demo;
    }

    public void Dispose() => _servers.ForEach(server => server.Close());

    private string Start(string name)
    {
        using var free = new TcpListener(IPAddress.Loopback, 0);
        free.Start();
        var url = $"http://127.0.0.1:{((IPEndPoint)free.LocalEndpoint).Port}";
        free.Stop();

        var server = new HttpListener();
        server.Prefixes.Add(url + "/");
        server.Start();
        _servers.Add(server);
        _ = AnswerAsync(name, server);
        return url;
    }

    private static async Task AnswerAsync(string name, HttpListener server)
    {
        try
        {
            while (true)
            {
                var context = await server.GetContextAsync();
                var method = context.Request.Url!.Segments[^1];
                using var body = new StreamReader(context.Request.InputStream);
                Console.WriteLine($"  -> {name}, {method}: {await body.ReadToEndAsync()}");
                context.Response.ContentType = "application/json";
                context.Response.Close(Encoding.UTF8.GetBytes(Answers[$"{name}/{method}"]), willBlock: false);
            }
        }
        catch (Exception error) when (error is HttpListenerException or ObjectDisposedException)
        {
            // Closed: the example is done.
        }
    }
}

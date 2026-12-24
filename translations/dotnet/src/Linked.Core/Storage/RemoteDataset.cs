using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Linked;

/// <summary>What proves who the signed-in user is: an access token, and the proof (DPoP) that goes with it for one request.</summary>
public sealed record UserToken(string Token, string Proof)
{
    /// <summary>Says nothing of the token.</summary>
    public override string ToString() => nameof(UserToken);
}

/// <summary>
/// A dataset on a data server: a program that serves <c>@_linked/server</c>. Each query is one POST. It is never sent again, because a
/// write could be done twice, and a redirect is not followed, because the token belongs to this server.
/// </summary>
/// <example><c>LinkedStorage.SetDefaultDataset(new RemoteDataset("https://data.example.org", token))</c></example>
public sealed class RemoteDataset : IDataset
{
    private static readonly string[] Always = [QueryFeatures.Ask, QueryFeatures.GroupBy, QueryFeatures.Min, QueryFeatures.Max];

    private const int LongestDetail = 1000;

    // Shared: connections are pooled per server, and nothing of one dataset is kept in it.
    private static readonly HttpClient SharedClient = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
    })
    {
        Timeout = System.Threading.Timeout.InfiniteTimeSpan,
    };

    private static readonly MediaTypeHeaderValue Json = new("application/json");

    private readonly object _gate = new();
    private readonly string? _token;
    private Task? _ping;

    /// <summary>A dataset at an address.</summary>
    /// <param name="url">The address of the server: <c>https://data.example.org</c>. When it is empty, every query fails and says so.</param>
    /// <param name="token">The token of the application. It is in no message and in no text of this object.</param>
    /// <exception cref="ArgumentException">The address is no HTTP address, or the token has a character that no header can hold.</exception>
    public RemoteDataset(string url, string? token = null)
    {
        ArgumentNullException.ThrowIfNull(url);
        Url = url.Trim().TrimEnd('/');
        if (Url.Length > 0 && !(Uri.TryCreate(Url, UriKind.Absolute, out var address) && address.Scheme is "http" or "https"
            && address is { UserInfo: "", Query: "", Fragment: "" }))
        {
            // The address is not repeated: it can hold a password.
            throw new ArgumentException("The url of a data server is an http or https address without user, query or fragment: https://data.example.org.", nameof(url));
        }

        _token = token?.Trim() is { Length: > 0 } given ? given : null;
        if (_token is not null && !CanBeSent(_token))
        {
            throw new ArgumentException("The token has a character that cannot be sent.", nameof(token));
        }
    }

    /// <summary>The address of the server, without a slash at the end.</summary>
    public string Url { get; }

    /// <summary>
    /// The client to send with; one of the library's own unless given. Yours should not follow redirects either
    /// (<see cref="HttpClientHandler.AllowAutoRedirect"/>): an answer that came from another address is refused.
    /// </summary>
    public HttpClient? HttpClient { get; init; }

    /// <summary>How long to wait for an answer; 100 seconds unless given.</summary>
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(100);

    /// <summary>
    /// Gives the token of the signed-in user, for the server to act as that user. Called for each request with its address, because a
    /// proof is good for one. Null when nobody is signed in. When it fails, the request goes without, and a trace warning says so.
    /// </summary>
    public Func<Uri, CancellationToken, Task<UserToken?>>? UserToken { get; init; }

    /// <summary>What the server said of itself when <see cref="InitAsync"/> asked. Null before that.</summary>
    public JsonElement? Info { get; private set; }

    /// <inheritdoc/>
    /// <remarks>
    /// Asks and grouped rows: a server refuses what its own store cannot do, as the query names what it needs. Transactions once
    /// <see cref="InitAsync"/> has heard from the server that it holds them.
    /// </remarks>
    public IReadOnlyCollection<string> Supports { get; private set; } = Always;

    /// <summary>
    /// Asks the server whether it is there, and what it can do. A success is remembered, a failure is not. Await it when the program
    /// starts, to stop at once when a server is missing.
    /// </summary>
    /// <exception cref="RemoteDatasetUnreachableException">No data server answers there.</exception>
    /// <exception cref="RemoteDatasetUnauthorizedException">The server refuses the token.</exception>
    public async Task InitAsync(CancellationToken cancellationToken = default)
    {
        Task ping;
        lock (_gate)
        {
            // Several callers share one request, so none of them cancels it.
            ping = _ping = _ping is { IsFaulted: false } ? _ping : PingAsync();
        }

        await ping.WaitAsync(cancellationToken).ConfigureAwait(false);
    }

    /// <inheritdoc/>
    public Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        return QueryText.Read(query, "kind") is { } kind
            ? throw new DatasetException($"RemoteDataset does not answer a {(kind == "triples_terms" ? "terms" : kind)} read: the data server's readQuery has none.")
            : PostAsync("readQuery", query, cancellationToken);
    }

    /// <inheritdoc/>
    public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => PostAsync("createQuery", query, cancellationToken);

    /// <inheritdoc/>
    public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) => PostAsync("updateQuery", query, cancellationToken);

    /// <inheritdoc/>
    public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => PostAsync("deleteQuery", query, cancellationToken);

    /// <inheritdoc/>
    public async Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default)
    {
        try
        {
            return await PostAsync("graphQuery", query, cancellationToken).ConfigureAwait(false);
        }
        catch (RemoteDatasetException error) when (error.Code is GraphQueryException.Unsupported or "graph-not-registered" or "graph-name-read-only" or "graph-exists" or "graph-not-routed")
        {
            throw new GraphQueryException(error.Code, error.Message, QueryText.Read(query, "graph"), error);
        }
        catch (RemoteDatasetException error) when (error is { Code: null, Status: 404 or 501 })
        {
            // An older server, without the method.
            throw GraphQueryException.NotSupported(query, error.Message, error);
        }
    }

    /// <inheritdoc/>
    public async Task<string> BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        var id = await PostAsync("beginTransaction", "", cancellationToken).ConfigureAwait(false);
        return id.ValueKind == JsonValueKind.String && AnswerReader.Text(id, Place.Answer) is { Length: > 0 } given
            ? given
            : throw new RemoteDatasetException($"RemoteDataset: the data server at {Url} answered beginTransaction without a transaction id", Url, 200);
    }

    /// <inheritdoc/>
    public Task CommitAsync(string transactionId, CancellationToken cancellationToken = default) =>
        PostAsync("commit", JsonSerializer.Serialize(transactionId), cancellationToken);

    /// <inheritdoc/>
    public Task RollbackAsync(string transactionId, CancellationToken cancellationToken = default) =>
        PostAsync("rollback", JsonSerializer.Serialize(transactionId), cancellationToken);

    /// <summary>Names the dataset by its address.</summary>
    public override string ToString() => $"RemoteDataset({Url})";

    private static bool CanBeSent(string token) => token.All(c => c is > ' ' and <= '~');

    private async Task PingAsync()
    {
        await Task.Yield();
        var info = await PostAsync("ping", "", CancellationToken.None).ConfigureAwait(false);
        var holdsTransactions = info.ValueKind == JsonValueKind.Object && info.TryGetProperty("supports", out var list) && list.ValueKind == JsonValueKind.Array
            && list.EnumerateArray().Any(f => f.ValueKind == JsonValueKind.String && f.ValueEquals(QueryFeatures.Transactions));
        Supports = holdsTransactions ? [.. Always, QueryFeatures.Transactions] : Always;
        Info = info.ValueKind == JsonValueKind.Object ? info : JsonSerializer.SerializeToElement(new { });
    }

    private async Task<JsonElement> PostAsync(string method, string argument, CancellationToken cancellationToken)
    {
        if (Url.Length == 0)
        {
            throw new RemoteDatasetUnreachableException($"RemoteDataset: no data server url is set (the configured url is empty); cannot {method}", "", 0);
        }

        var target = new Uri($"{Url}/call/@_linked/server/{method}");
        using var request = new HttpRequestMessage(HttpMethod.Post, target) { Content = new ByteArrayContent(Encoding.UTF8.GetBytes($"{{\"args\":[{argument}]}}")) };
        request.Content.Headers.ContentType = Json;
        request.Headers.Accept.Add(new("application/json"));
        if (_token is not null)
        {
            request.Headers.Authorization = new("Bearer", _token);
        }

        var user = await UserTokenAsync(target, cancellationToken).ConfigureAwait(false);
        if (user is not null)
        {
            request.Headers.Add("x-linked-user-token", user.Token);
            request.Headers.Add("DPoP", user.Proof);
        }

        var (response, body) = await SendAsync(request, method, user, cancellationToken).ConfigureAwait(false);
        using (response)
        {
            return Read(response, body, target, method, user);
        }
    }

    private async Task<(HttpResponseMessage Response, byte[] Body)> SendAsync(
        HttpRequestMessage request, string method, UserToken? user, CancellationToken cancellationToken)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(Timeout);
        HttpResponseMessage? response = null;
        try
        {
            response = await (HttpClient ?? SharedClient).SendAsync(request, HttpCompletionOption.ResponseHeadersRead, limit.Token).ConfigureAwait(false);
            return (response, await response.Content.ReadAsByteArrayAsync(limit.Token).ConfigureAwait(false));
        }
        catch (Exception error) when (error is HttpRequestException or IOException || (error is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            // An answer that breaks off says nothing, whatever its status: a write may have been carried out.
            var what = response is null ? $"cannot reach the data server at {Url}" : $"the answer of the data server at {Url} broke off";
            response?.Dispose();
            var reason = error is OperationCanceledException ? "no answer in time" : error.Message;
            var mayHaveRun = response is not null || error is not HttpRequestException
            {
                HttpRequestError: HttpRequestError.NameResolutionError or HttpRequestError.ConnectionError or HttpRequestError.SecureConnectionError
                    or HttpRequestError.ProxyTunnelError,
            };
            var outcome = mayHaveRun && method is not ("readQuery" or "ping") ? " It is not known whether the server did it; it is not sent again." : "";
            throw new RemoteDatasetUnreachableException($"RemoteDataset: {what} ({method}): {Hide(reason, user)}{outcome}", Url, 0, inner: error) { MayHaveRun = mayHaveRun };
        }
        catch
        {
            response?.Dispose();
            throw;
        }
    }

    private JsonElement Read(HttpResponseMessage response, byte[] body, Uri target, string method, UserToken? user)
    {
        var status = (int)response.StatusCode;
        if (response.RequestMessage?.RequestUri is { } answered && answered != target)
        {
            throw new RemoteDatasetException(
                $"RemoteDataset: the data server at {Url} answered {method} with a redirect, and the given HttpClient followed it. Turn AllowAutoRedirect off", Url, status);
        }

        ReadOnlyMemory<byte> text = body.AsSpan().StartsWith("\uFEFF"u8) ? body.AsMemory(3) : body;
        JsonElement json = default;
        var isJson = false;
        if (!text.IsEmpty)
        {
            try
            {
                (json, isJson) = (AnswerReader.Parse(text), true);
            }
            catch (JsonException)
            {
                // Said below: a server in front of the data server answers in HTML.
            }
        }

        if (response.IsSuccessStatusCode)
        {
            return isJson || (text.IsEmpty && method != "ping") ? json
                : method == "ping" ? throw new RemoteDatasetUnreachableException($"RemoteDataset: the data server at {Url} answered ping with a body that is not JSON", Url, status)
                : throw new RemoteDatasetException($"RemoteDataset: the data server at {Url} answered {method} with {(AnswerReader.IsTooDeep(text.Span) ? "JSON that is nested too deep" : "a body that is not JSON")}", Url, status);
        }

        var code = Text(json, "code") is { } given ? Hide(given, user) : null;
        var detail = Text(json, "error") ?? (json.ValueKind == JsonValueKind.String ? TextOf(json) : isJson ? null : Encoding.UTF8.GetString(text.Span));
        detail = string.IsNullOrEmpty(detail) ? response.ReasonPhrase : detail;
        var message = $"RemoteDataset: the data server at {Url} answered {method} with {status}{(code is null ? "" : $" ({code})")}" +
            (string.IsNullOrEmpty(detail) ? "" : ": " + Hide(detail, user));
        return response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden ? throw new RemoteDatasetUnauthorizedException(message, Url, status, code)
            : method == "ping" && (!isJson || status is 404 or 501 or 502 or 503 or 504) ? throw new RemoteDatasetUnreachableException(message, Url, status, code)
            : throw new RemoteDatasetException(message, Url, status, code);

        static string? Text(JsonElement json, string key) =>
            json.ValueKind == JsonValueKind.Object && json.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? TextOf(value) : null;

        static string? TextOf(JsonElement value)
        {
            try
            {
                return value.GetString();
            }
            catch (InvalidOperationException)
            {
                return null; // Half a surrogate pair.
            }
        }
    }

    private async Task<UserToken?> UserTokenAsync(Uri target, CancellationToken cancellationToken)
    {
        if (UserToken is null)
        {
            return null;
        }

        try
        {
            var user = await UserToken(target, cancellationToken).ConfigureAwait(false);
            if (user is null || (user is { Token.Length: > 0, Proof.Length: > 0 } && CanBeSent(user.Token) && CanBeSent(user.Proof)))
            {
                return user;
            }

            Warning.Write($"{this}: the token of the user is not complete, so the request goes without it.");
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested)
        {
            Warning.Write($"{this}: there is no token of the user ({error.GetType().Name}), so the request goes without it.");
        }

        return null;
    }

    /// <summary>A server may repeat what it was sent.</summary>
    private string Hide(string text, UserToken? user)
    {
        foreach (var secret in new[] { _token, user?.Token, user?.Proof }.OfType<string>().OrderByDescending(s => s.Length))
        {
            text = text.Replace(secret, "***", StringComparison.Ordinal);
        }

        return text.Length <= LongestDetail ? text : text[..LongestDetail] + "…";
    }
}

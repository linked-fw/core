using System.Globalization;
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

    private const string Unknown = ". It is not known whether the server did it, and it is not sent again.";


    // Shared: connections are pooled per server, and nothing of one dataset is kept in it.
    private static readonly HttpMessageInvoker SharedInvoker = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
    });

    private static readonly MediaTypeHeaderValue Json = new("application/json");

    private readonly object _gate = new();
    private readonly string? _token;
    private readonly HttpMessageInvoker _invoker = SharedInvoker;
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
    /// What sends the requests, for a proxy, a certificate or a log; one of the library's own unless given. A
    /// <see cref="DelegatingHandler"/> works, and so does one of <c>IHttpMessageHandlerFactory</c>. It stays yours to dispose.
    /// </summary>
    /// <exception cref="ArgumentException">
    /// It follows redirects, which would hand the query and the token of the user to another address. Set
    /// <see cref="HttpClientHandler.AllowAutoRedirect"/> to false.
    /// </exception>
    public HttpMessageHandler? Handler
    {
        get;
        init
        {
            for (var handler = value; handler is not null; handler = (handler as DelegatingHandler)?.InnerHandler)
            {
                if (handler is HttpClientHandler { AllowAutoRedirect: true } or SocketsHttpHandler { AllowAutoRedirect: true })
                {
                    throw new ArgumentException("The handler follows redirects, which would hand queries and tokens to another address. Set its AllowAutoRedirect to false.", nameof(value));
                }
            }

            field = value;
            _invoker = value is null ? SharedInvoker : new(value, disposeHandler: false);
        }
    }

    /// <summary>How long to wait for the token of the user and the answer together; 100 seconds unless given.</summary>
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(100);

    /// <summary>The longest answer that is read, in bytes; 256 MB unless given. A longer one is an error.</summary>
    public long MaxAnswerSize { get; init; } = 256L * 1024 * 1024;

    /// <summary>
    /// Gives the token of the signed-in user, for the server to act as that user. Called for each request with its address, because a
    /// proof is good for one. Null when nobody is signed in. When it throws, the request goes without, and a warning says so
    /// (<see cref="LinkedStorage.OnWarning"/>). A token that no header can hold is an error, and nothing is sent.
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
    public async Task<JsonElement> ReadQueryAsync(string query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        if (QueryText.Read(query, "kind") is { } kind)
        {
            throw new DatasetException($"RemoteDataset does not answer a {(kind == "triples_terms" ? "terms" : kind)} read: the data server's readQuery has none.");
        }

        var filled = ContextValues.Fill(query, out var missing);
        if (missing is { } context)
        {
            // Core's answers: a select is not ready, and a count or an ask of nobody is known.
            return JsonSerializer.SerializeToElement<object?>(QueryText.Read(query, "op") switch
            {
                null => null,
                "count" when context.IsSubject => 0,
                "ask" when context.IsSubject => false,
                _ => throw new UnresolvedContextException(context.Name),
            });
        }

        var answer = await PostAsync("readQuery", filled, cancellationToken).ConfigureAwait(false);
        return answer.ValueKind != JsonValueKind.Undefined ? answer
            : throw new RemoteDatasetException($"RemoteDataset: the data server at {Url} answered readQuery with nothing at all, which does not mean that nothing was found", Url, 200);
    }

    /// <inheritdoc/>
    public Task<JsonElement> CreateQueryAsync(string query, CancellationToken cancellationToken = default) => WriteAsync("createQuery", query, cancellationToken);

    /// <inheritdoc/>
    public Task<JsonElement> UpdateQueryAsync(string query, CancellationToken cancellationToken = default) => WriteAsync("updateQuery", query, cancellationToken);

    /// <inheritdoc/>
    public Task<JsonElement> DeleteQueryAsync(string query, CancellationToken cancellationToken = default) => WriteAsync("deleteQuery", query, cancellationToken);

    /// <inheritdoc/>
    public async Task<JsonElement> GraphQueryAsync(string query, CancellationToken cancellationToken = default)
    {
        try
        {
            return await WriteAsync("graphQuery", query, cancellationToken).ConfigureAwait(false);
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
    public async Task CommitAsync(string transactionId, CancellationToken cancellationToken = default)
    {
        var answer = await PostAsync("commit", JsonSerializer.Serialize(transactionId), cancellationToken).ConfigureAwait(false);
        if (answer.ValueKind != JsonValueKind.Null)
        {
            // The server answers `null`. Whatever says something else is not known to have committed.
            throw new RemoteDatasetException(
                $"RemoteDataset: the data server at {Url} answered commit with {AnswerReader.Kind(answer)}, which is not its answer{Unknown}", Url, 200)
            { MayHaveRun = true };
        }
    }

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

    private async Task<JsonElement> WriteAsync(string method, string query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);
        var filled = ContextValues.Fill(query, out var missing);
        if (missing is { } context)
        {
            throw new UnresolvedContextException(context.Name);
        }

        return await PostAsync(method, filled, cancellationToken).ConfigureAwait(false);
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

        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(Timeout);
        var user = await UserTokenAsync(target, method, cancellationToken, limit.Token).ConfigureAwait(false);
        if (user is not null)
        {
            request.Headers.Add("x-linked-user-token", user.Token);
            request.Headers.Add("DPoP", user.Proof);
        }

        var (response, body) = await SendAsync(request, method, user, cancellationToken, limit.Token).ConfigureAwait(false);
        using (response)
        {
            return Read(response, body, target, method, user);
        }
    }

    /// <param name="request">The request.</param>
    /// <param name="method">The method, for messages.</param>
    /// <param name="user">The user, whose token is in no message.</param>
    /// <param name="cancellationToken">That of the caller.</param>
    /// <param name="limit">That of the caller and the timeout.</param>
    private async Task<(HttpResponseMessage Response, ReadOnlyMemory<byte> Body)> SendAsync(
        HttpRequestMessage request, string method, UserToken? user, CancellationToken cancellationToken, CancellationToken limit)
    {
        HttpResponseMessage? response = null;
        try
        {
            response = await _invoker.SendAsync(request, limit).ConfigureAwait(false);
            return (response, await BodyAsync(response, method, limit).ConfigureAwait(false));
        }
        catch (Exception error) when (error is HttpRequestException or IOException || (error is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            // An answer that breaks off says nothing, whatever its status.
            var isSent = response is not null || error is not HttpRequestException
            {
                HttpRequestError: HttpRequestError.NameResolutionError or HttpRequestError.ConnectionError or HttpRequestError.SecureConnectionError
                    or HttpRequestError.ProxyTunnelError,
            };
            var what = !isSent ? $"cannot reach the data server at {Url}"
                : response is null ? $"the data server at {Url} did not answer"
                : $"the answer of the data server at {Url} broke off";
            response?.Dispose();
            var reason = error is OperationCanceledException ? "no answer in time" : error.Message;
            var mayHaveRun = isSent && IsWrite(method);
            throw new RemoteDatasetUnreachableException(
                $"RemoteDataset: {what} ({method}): {Hide(reason, user).TrimEnd('.')}{(mayHaveRun ? Unknown : "")}", Url, 0, inner: error)
            { MayHaveRun = mayHaveRun };
        }
        catch
        {
            response?.Dispose();
            throw;
        }
    }

    private async Task<ReadOnlyMemory<byte>> BodyAsync(HttpResponseMessage response, string method, CancellationToken cancellationToken)
    {
        using var body = new MemoryStream();
        var stream = await response.Content.ReadAsStreamAsync(cancellationToken).ConfigureAwait(false);
        await using (stream.ConfigureAwait(false))
        {
            var part = new byte[16 * 1024];
            while (await stream.ReadAsync(part, cancellationToken).ConfigureAwait(false) is > 0 and var count)
            {
                if (body.Length + count > MaxAnswerSize)
                {
                    throw new RemoteDatasetException(
                        $"RemoteDataset: the data server at {Url} answered {method} with more than {MaxAnswerSize} bytes. Ask for less at a time, with Take and Skip, " +
                        $"or raise {nameof(MaxAnswerSize)}{(IsWrite(method) ? Unknown : "")}", Url, (int)response.StatusCode)
                    { MayHaveRun = IsWrite(method) };
                }

                body.Write(part, 0, count);
            }
        }

        return body.GetBuffer().AsMemory(0, (int)body.Length);
    }

    private JsonElement Read(HttpResponseMessage response, ReadOnlyMemory<byte> body, Uri target, string method, UserToken? user)
    {
        var status = (int)response.StatusCode;
        string? code = null, detail = null;
        if (response.RequestMessage?.RequestUri is { } answered && answered != target)
        {
            throw Failed(
                $"answered {method} with a redirect, and the given {nameof(Handler)} followed it: the query and the token of the user went to another address. Turn AllowAutoRedirect off",
                isAnswer: false);
        }

        var text = body.Span.StartsWith("\uFEFF"u8) ? body[3..] : body;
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
                : throw Failed($"answered {method} with {(AnswerReader.IsTooDeep(text.Span) ? "JSON that is nested too deep" : "a body that is not JSON")}", isAnswer: false);
        }

        code = Text(json, "code") is { } given ? Hide(given, user) : null;
        detail = Text(json, "error") ?? (json.ValueKind == JsonValueKind.String ? TextOf(json) : isJson ? null : Encoding.UTF8.GetString(text.Span));
        detail = string.IsNullOrEmpty(detail) ? response.ReasonPhrase : detail;
        detail = string.IsNullOrEmpty(detail) ? null : Hide(detail, user);
        var message = $"answered {method} with {status}{(code is null ? "" : $" ({code})")}{(detail is null ? "" : ": " + detail)}";
        return response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
            ? throw new RemoteDatasetUnauthorizedException($"RemoteDataset: the data server at {Url} {message}", Url, status, code) { Detail = detail }
            : method == "ping" && (!isJson || status is 404 or 501 or 502 or 503 or 504)
            ? throw new RemoteDatasetUnreachableException($"RemoteDataset: the data server at {Url} {message}", Url, status, code) { Detail = detail }
            // A gateway that gave up waiting: the server behind it may still have done it.
            : throw Failed(message, isAnswer: status is not (408 or 502 or 504 or 524));

        RemoteDatasetException Failed(string what, bool isAnswer)
        {
            var mayHaveRun = !isAnswer && IsWrite(method);
            return new($"RemoteDataset: the data server at {Url} {what}{(mayHaveRun ? Unknown : "")}", Url, status, code)
            {
                Detail = detail,
                MayHaveRun = mayHaveRun,
            };
        }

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

    private static bool IsWrite(string method) => method is not ("readQuery" or "ping" or "beginTransaction" or "rollback");

    /// <param name="target">The address of the request.</param>
    /// <param name="method">The method, for messages.</param>
    /// <param name="cancellationToken">That of the caller.</param>
    /// <param name="limit">That of the caller and the timeout.</param>
    private async Task<UserToken?> UserTokenAsync(Uri target, string method, CancellationToken cancellationToken, CancellationToken limit)
    {
        if (UserToken is null)
        {
            return null;
        }

        UserToken? user;
        try
        {
            // The function may not look at the token it is given, so the wait ends here.
            var asked = UserToken(target, limit) ?? throw new DatasetException($"{this}: {nameof(UserToken)} gave null and not a task. Give Task.FromResult<UserToken?>(null) when nobody is signed in.");
            user = await asked.WaitAsync(limit).ConfigureAwait(false);
        }
        catch (OperationCanceledException error) when (limit.IsCancellationRequested && !cancellationToken.IsCancellationRequested)
        {
            throw new RemoteDatasetUnreachableException($"RemoteDataset: {nameof(UserToken)} gave no token in time, so nothing was sent to the data server at {Url} ({method})", Url, 0, inner: error);
        }
        catch (Exception error) when (error is not DatasetException && !cancellationToken.IsCancellationRequested)
        {
            Warning.Write($"{this}: there is no token of the user ({error.GetType().Name}), so the request goes without it.");
            return null;
        }

        if (user is null)
        {
            return null;
        }

        if (string.IsNullOrEmpty(user.Token) || string.IsNullOrEmpty(user.Proof))
        {
            Warning.Write($"{this}: the token of the user is not complete, so the request goes without it.");
            return null;
        }

        return CanBeSent(user.Token) && CanBeSent(user.Proof) ? user
            : throw new DatasetException($"{this}: {nameof(UserToken)} gave a token or a proof with a character that no header can hold. Nothing was sent.");
    }

    /// <summary>A server may repeat what it was sent, as it was or encoded, and may send what does harm in a log.</summary>
    private string Hide(string text, UserToken? user)
    {
        // Short ones are no secrets, and would make every message unreadable.
        foreach (var secret in new[] { _token, user?.Token, user?.Proof }.OfType<string>().Where(s => s.Length >= 4).SelectMany(Written).Distinct().OrderByDescending(s => s.Length))
        {
            text = text.Replace(secret, "***", StringComparison.OrdinalIgnoreCase);
        }

        text = string.Concat(text.Select(c => char.GetUnicodeCategory(c) is UnicodeCategory.Control or UnicodeCategory.Format
            or UnicodeCategory.LineSeparator or UnicodeCategory.ParagraphSeparator ? ' ' : c));
        return text.Length <= LongestDetail ? text : text[..LongestDetail] + "…";

        static IEnumerable<string> Written(string secret) =>
        [
            secret, Uri.EscapeDataString(secret), WebUtility.UrlEncode(secret), WebUtility.HtmlEncode(secret), JsonSerializer.Serialize(secret)[1..^1],
            secret.Replace("/", "\\/", StringComparison.Ordinal), Convert.ToBase64String(Encoding.UTF8.GetBytes(secret)).TrimEnd('='),
        ];
    }
}

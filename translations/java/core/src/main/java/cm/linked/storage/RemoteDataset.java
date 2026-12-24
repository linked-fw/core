package cm.linked.storage;

import cm.linked.query.Ask;
import cm.linked.query.Count;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.query.UnresolvedContextException;
import cm.linked.wire.ContextValues;
import cm.linked.wire.Encoder;
import cm.linked.wire.Json;
import cm.linked.wire.JsonReader;
import java.io.IOException;
import java.lang.System.Logger.Level;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;

/**
 * A dataset on a data server, which runs {@code @_linked/server}.
 *
 * <pre>{@code
 * LinkedStorage.setDefaultDataset(new RemoteDataset("https://data.example.org", System.getenv("DATA_TOKEN")));
 * }</pre>
 *
 * <p>An application can have several, each with a url and a token of its own. Every query is one request, which is never
 * repeated: after a failure, a write may have been done. A redirect is not followed, so the token goes to the server at
 * the url and nowhere else. No message and no string form of anything here has the token.
 */
public final class RemoteDataset implements Dataset {

    /** An answer without a body, which is not the text {@code null}. */
    private static final Object NO_BODY = new Object();

    private static final Set<String> HTTP_ITSELF =
            Set.of("host", "content-length", "transfer-encoding", "connection", "upgrade", "expect");

    private static final Set<String> WRITES = Set.of("createQuery", "updateQuery", "deleteQuery", "graphQuery");

    private static final String PACKAGE = "@_linked/server";
    private static final QueryFeature[] ALWAYS = {
        QueryFeature.ASK, QueryFeature.GROUP_BY, QueryFeature.MIN, QueryFeature.MAX
    };
    private static final Set<Integer> NOT_THERE = Set.of(404, 501, 502, 503, 504);
    private static final Set<String> GRAPH_REFUSALS = Set.of(
            GraphQueryException.UNSUPPORTED,
            GraphQueryException.NOT_REGISTERED,
            GraphQueryException.NAME_READ_ONLY,
            GraphQueryException.EXISTS,
            GraphQueryException.NOT_ROUTED);

    /** What a status means, for a server that says nothing about it. */
    private static final Map<Integer, String> REASONS = Map.ofEntries(
            Map.entry(301, "Moved Permanently"),
            Map.entry(302, "Found"),
            Map.entry(303, "See Other"),
            Map.entry(307, "Temporary Redirect"),
            Map.entry(308, "Permanent Redirect"),
            Map.entry(400, "Bad Request"),
            Map.entry(401, "Unauthorized"),
            Map.entry(403, "Forbidden"),
            Map.entry(404, "Not Found"),
            Map.entry(409, "Conflict"),
            Map.entry(413, "Payload Too Large"),
            Map.entry(429, "Too Many Requests"),
            Map.entry(500, "Internal Server Error"),
            Map.entry(501, "Not Implemented"),
            Map.entry(502, "Bad Gateway"),
            Map.entry(503, "Service Unavailable"),
            Map.entry(504, "Gateway Timeout"));

    private final String url;
    private final String token;
    private final Duration timeout;
    private final long longestAnswer;
    private final Function<URI, Map<String, String>> headers;
    private final HttpClient client;
    private final AtomicBoolean headersFailed = new AtomicBoolean();
    private volatile Map<String, Object> info;

    /** A dataset on a server that asks for no token. */
    public RemoteDataset(String url) {
        this(builder(url));
    }

    /** A dataset on a server that knows this application by a token. */
    public RemoteDataset(String url, String token) {
        this(builder(url).token(token));
    }

    private RemoteDataset(Builder builder) {
        this.url = builder.url;
        this.token = builder.token;
        this.timeout = builder.timeout;
        this.longestAnswer = builder.longestAnswer;
        this.headers = builder.headers;
        // A server on plain HTTP is not asked for HTTP/2, which would take headers of its own.
        this.client = HttpClient.newBuilder()
                .version(url.startsWith("https:") ? HttpClient.Version.HTTP_2 : HttpClient.Version.HTTP_1_1)
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(timeout)
                .build();
    }

    /** Starts a dataset with more options. */
    public static Builder builder(String url) {
        return new Builder(url);
    }

    /** The url of the server. */
    public String url() {
        return url;
    }

    /** What the server said of itself when {@link #init} asked; empty before that. */
    public Map<String, Object> info() {
        return info == null ? Map.of() : info;
    }

    /**
     * Asks and grouped selects, and transactions once {@link #init} has asked the server and it has them. A server whose
     * store cannot group refuses the query itself.
     */
    @Override
    public Set<QueryFeature> supports() {
        boolean transactions =
                info().get("supports") instanceof List<?> named && named.contains(QueryFeature.TRANSACTIONS.key());
        return Collections.unmodifiableSet(
                transactions ? EnumSet.of(QueryFeature.TRANSACTIONS, ALWAYS) : EnumSet.copyOf(List.of(ALWAYS)));
    }

    /** Asks the server what it is and supports. After it has answered, this does nothing. */
    @Override
    public synchronized void init() {
        if (info == null) {
            Map<String, Object> said = new HashMap<>();
            if (post("ping") instanceof Map<?, ?> body) {
                body.forEach((key, value) -> said.put((String) key, value));
            }
            info = Collections.unmodifiableMap(said);
        }
    }

    /**
     * Answers a select, a count or an ask. A data server answers no read of triples, so that is not sent.
     *
     * <p>A server does not know the contexts of the one who asks, so each is sent as the node it stands for now. When one
     * has no value nothing is sent: the answer to a select is then {@code null}, and a count or an ask of that node
     * itself gives 0 or false.
     *
     * @throws UnresolvedContextException for a count or an ask with a context without a value in its condition
     */
    @Override
    public Object readQuery(Query<?> query) {
        if (query.requires().contains(QueryFeature.TRIPLES) || query.requires().contains(QueryFeature.TRIPLES_TERMS)) {
            throw new UnsupportedOperationException(
                    "A data server does not answer a read of triples, so it was not sent to " + url + ".");
        }
        Encoder.Filled filled = Encoder.filled(query::toJson);
        boolean number = query instanceof Count;
        if (number || query instanceof Ask) {
            if (filled.unresolved() != null) {
                throw new UnresolvedContextException(filled.unresolved());
            } else if (filled.noSubject() != null) {
                return number ? 0L : Boolean.FALSE;
            }
        } else if (filled.noSubject() != null || filled.unresolved() != null) {
            ContextValues.sayNotReady();
            return null;
        }
        return notEmpty("readQuery", filled.json());
    }

    /** The JSON of a write, which is sent only when every context has a value. */
    private static String written(Query<?> query) {
        Encoder.Filled filled = Encoder.filled(query::toJson);
        if (filled.unresolved() != null) {
            throw new UnresolvedContextException(filled.unresolved());
        }
        return filled.json();
    }

    @Override
    public Object createQuery(Query<?> query) {
        return post("createQuery", written(query));
    }

    @Override
    public Object updateQuery(Query<?> query) {
        return post("updateQuery", written(query));
    }

    @Override
    public Object deleteQuery(Query<?> query) {
        return post("deleteQuery", written(query));
    }

    /** Creates, changes or drops a graph. What the server refuses with a code is a {@link GraphQueryException}. */
    @Override
    public Object graphQuery(Query<?> query) {
        try {
            return post("graphQuery", query.toJson());
        } catch (RemoteDatasetUnauthorizedException e) {
            throw e;
        } catch (RemoteDatasetException e) {
            GraphQueryException refusal = null;
            if (GRAPH_REFUSALS.contains(String.valueOf(e.code()))) {
                refusal = new GraphQueryException(e.code(), e.getMessage());
            } else if (e.code() == null && (e.status() == 404 || e.status() == 501)) {
                refusal = new GraphQueryException(
                        GraphQueryException.UNSUPPORTED,
                        "This dataset does not support queries on graphs: " + e.getMessage());
            }
            if (refusal == null) {
                throw e;
            }
            refusal.initCause(e);
            throw refusal;
        }
    }

    @Override
    public String beginTransaction() {
        if (post("beginTransaction") instanceof String id && !id.isEmpty()) {
            return id;
        }
        throw new RemoteDatasetException(
                "RemoteDataset: the data server at " + url + " answered beginTransaction without a transaction id",
                url,
                200,
                null);
    }

    @Override
    public void commit(String transactionId) {
        notEmpty("commit", Json.write(transactionId));
    }

    @Override
    public void rollback(String transactionId) {
        post("rollback", Json.write(transactionId));
    }

    /** The text {@code null} says that there is nothing, or that it was done. An empty answer says neither. */
    private Object notEmpty(String method, String argument) {
        Object answer = ask(method, argument);
        if (answer == NO_BODY) {
            throw new RemoteDatasetException(
                    "RemoteDataset: the data server at " + url + " answered " + method + " with an empty body",
                    url,
                    200,
                    null);
        }
        return answer;
    }

    private Object post(String method, String... arguments) {
        Object answer = ask(method, arguments);
        return answer == NO_BODY ? null : answer;
    }

    /** Sends one request, with its arguments as JSON, and reads the answer: {@link #NO_BODY} when it is empty. */
    private Object ask(String method, String... arguments) {
        if (url.isEmpty()) {
            throw new RemoteDatasetUnreachableException(
                    "RemoteDataset: no data server url is set (the configured url is empty); cannot " + method,
                    url,
                    0,
                    null,
                    null);
        }
        // What the application sends about its user is as secret as the token.
        URI target = URI.create(url + "/call/" + PACKAGE + "/" + method);
        long start = System.nanoTime();
        Map<String, String> given = headers(target);
        Duration left = timeout.minusNanos(System.nanoTime() - start);
        if (left.isNegative() || left.toMillis() == 0) {
            throw unreachable("RemoteDataset: the headers for the data server at " + url + " (" + method
                    + ") took longer " + "than " + timeout.toMillis() + " ms, so nothing was sent.");
        }
        HttpResponse<String> response =
                send(method, target, given, left, "{\"args\":[" + String.join(",", arguments) + "]}");
        String text = response.body();
        Object body = null;
        String noJson = null;
        String beyond = "";
        try {
            body = text.isEmpty() ? null : JsonReader.read(text);
        } catch (JsonReader.LimitException e) {
            noJson = e.getMessage();
            beyond = ", or not one this library reads: " + e.getMessage();
        } catch (IllegalArgumentException e) {
            noJson = e.getMessage();
        }
        int status = response.statusCode();
        boolean ping = method.equals("ping");
        if (status >= 200 && status < 300) {
            if (noJson == null && !(ping && text.isEmpty())) {
                return text.isEmpty() ? NO_BODY : body;
            }
            String message = "RemoteDataset: the data server at " + url + " answered " + method
                    + " with a body that is not JSON" + beyond;
            throw ping
                    ? new RemoteDatasetUnreachableException(message, url, status, null, null)
                    : new RemoteDatasetException(message, url, status, null);
        }
        Map<?, ?> said = body instanceof Map<?, ?> entries ? entries : Map.of();
        String code = said.get("code") instanceof String stated ? Json.printable(withoutSecrets(stated, given)) : null;
        String own = said.get("error") instanceof String error ? Json.printable(withoutSecrets(error, given)) : null;
        String detail = own != null
                ? own
                : noJson != null
                        ? text
                        : body instanceof String plain && !plain.isEmpty() ? plain : REASONS.get(status);
        String message = withoutSecrets(
                "RemoteDataset: the data server at " + url + " answered " + method + " with " + status
                        + (code == null ? "" : " (" + code + ")")
                        + (detail == null ? "" : ": " + shortened(withoutSecrets(detail, given))),
                given);
        if (status == 400 && arguments.length > 0 && arguments[0].contains("\"keepIncoming\":true")) {
            message += " A data server does not let a client replace a stored shape, so ShapeSync cannot write through "
                    + "one; give it a dataset that is not behind a server.";
        }
        if (RemoteDatasetException.isGateway(status)) {
            message += outcome(method);
        }
        if (status == 401 || status == 403) {
            throw new RemoteDatasetUnauthorizedException(message, url, status, code, own);
        } else if (ping && (NOT_THERE.contains(status) || noJson != null || text.isEmpty())) {
            throw new RemoteDatasetUnreachableException(message, url, status, code, own);
        }
        throw new RemoteDatasetException(message, url, status, code, own);
    }

    private HttpResponse<String> send(
            String method, URI target, Map<String, String> given, Duration left, String body) {
        HttpRequest.Builder request = HttpRequest.newBuilder(target)
                .timeout(left)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(new Once(BodyPublishers.ofString(body)));
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        given.forEach((name, value) -> addHeader(request, name, value));
        if (Thread.currentThread().isInterrupted()) {
            throw unreachable(
                    "RemoteDataset: the thread was interrupted, so " + method + " was not sent to " + url + ".");
        }
        AtomicBoolean begun = new AtomicBoolean();
        CompletableFuture<HttpResponse<String>> answer = client.sendAsync(request.build(), response -> {
            begun.set(true);
            return new LimitedBody(longestAnswer);
        });
        try {
            // The timeout of a request ends with its headers; this one is for all of the answer.
            return answer.get(left.toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            throw unreachable(method, "no answer within " + timeout.toMillis() + " ms" + outcome(method));
        } catch (ExecutionException e) {
            Throwable cause = e.getCause();
            if (cause instanceof HttpTimeoutException && !neverSent(cause)) {
                throw unreachable(method, "no answer within " + timeout.toMillis() + " ms" + outcome(method));
            }
            String problem = cause instanceof IOException && cause.getMessage() != null
                    ? cause.getMessage()
                    : cause.getClass().getSimpleName();
            if (begun.get()) {
                throw unreachable("RemoteDataset: the answer of the data server at " + url + " broke off (" + method
                        + "): " + problem + outcome(method));
            }
            throw unreachable(method, neverSent(cause) ? problem : problem + outcome(method));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unreachable(method, "the thread was interrupted" + outcome(method));
        } finally {
            answer.cancel(true);
        }
    }

    /** The headers of the application. When it has none to give, the query goes without them. */
    private Map<String, String> headers(URI target) {
        if (headers == null) {
            return Map.of();
        }
        try {
            Map<String, String> given = headers.apply(target);
            return given == null ? Map.of() : given;
        } catch (RuntimeException e) {
            if (headersFailed.compareAndSet(false, true)) {
                LinkedStorage.LOG.log(
                        Level.WARNING,
                        "The headers for the data server at " + url + " could not be made ("
                                + e.getClass().getName() + "), so its queries go without them.");
            }
            return Map.of();
        }
    }

    private void addHeader(HttpRequest.Builder request, String name, String value) {
        if (name == null || value == null) {
            throw new IllegalArgumentException("A header for the data server at " + url + " has no "
                    + (name == null ? "name." : "value: " + name + ". Leave it out of the map instead."));
        }
        if (HTTP_ITSELF.contains(name.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("The header " + name + " for the data server at " + url
                    + " is part of how a request is sent, so it cannot be given.");
        }
        try {
            request.setHeader(name, value);
        } catch (IllegalArgumentException e) {
            // The message of the JDK has the value, which can be a secret.
            throw new IllegalArgumentException("The header " + name + " for the data server at " + url
                    + " cannot be sent: it is one that only the HTTP client sets, or its name or value has a character "
                    + "that is not allowed.");
        }
    }

    private static boolean neverSent(Throwable problem) {
        return problem instanceof ConnectException || problem instanceof HttpConnectTimeoutException;
    }

    private RemoteDatasetUnreachableException unreachable(String method, String problem) {
        return unreachable("RemoteDataset: cannot reach the data server at " + url + " (" + method + "): " + problem);
    }

    /** Without an answer nobody here knows whether the server did what it was asked. */
    private static String outcome(String method) {
        return WRITES.contains(method)
                ? ". It may have been carried out all the same: read it back before you send it again."
                : "";
    }

    private RemoteDatasetUnreachableException unreachable(String message) {
        return new RemoteDatasetUnreachableException(withoutSecrets(message, Map.of()), url, 0, null, null);
    }

    /** A server, or something in front of it, may repeat what it was sent. */
    private String withoutSecrets(String message, Map<String, String> given) {
        String shown = token == null || token.length() < 4 ? message : message.replace(token, "…");
        for (String value : given.values()) {
            for (String part : value.split("\\s+")) {
                // Anything shorter is no secret, and would be found in words.
                shown = part.length() < 4 ? shown : shown.replace(part, "…");
            }
        }
        return shown;
    }

    /** A body that can be sent one time only, so that nothing below this can repeat a write. */
    private record Once(HttpRequest.BodyPublisher body, AtomicBoolean sent) implements HttpRequest.BodyPublisher {

        Once(HttpRequest.BodyPublisher body) {
            this(body, new AtomicBoolean());
        }

        @Override
        public long contentLength() {
            return body.contentLength();
        }

        @Override
        public void subscribe(Flow.Subscriber<? super ByteBuffer> subscriber) {
            if (sent.compareAndSet(false, true)) {
                body.subscribe(subscriber);
                return;
            }
            subscriber.onSubscribe(new Flow.Subscription() {
                @Override
                public void request(long n) {}

                @Override
                public void cancel() {}
            });
            subscriber.onError(new IOException("the connection was lost, and nothing is sent a second time"));
        }
    }

    private static String shortened(String detail) {
        return Json.printable(detail.length() > 1000 ? detail.substring(0, 1000) + "…" : detail);
    }

    /** The url, without the token. */
    @Override
    public String toString() {
        return "RemoteDataset(" + url + ")";
    }

    /** Collects the options of a {@link RemoteDataset}. */
    public static final class Builder {

        private final String url;
        private String token;
        private Duration timeout = Duration.ofSeconds(60);
        private long longestAnswer = 256L * 1024 * 1024;
        private Function<URI, Map<String, String>> headers;

        private Builder(String url) {
            Objects.requireNonNull(url, "The url must not be null.");
            this.url = url.strip().replaceAll("/+$", "");
            if (!this.url.isEmpty()) {
                check(this.url);
            }
        }

        private static void check(String url) {
            URI uri;
            try {
                uri = URI.create(url);
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("The url of a data server is not a url.");
            }
            boolean http = "https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme());
            if (!http || uri.getHost() == null) {
                throw new IllegalArgumentException(
                        "The url of a data server starts with https:// or http:// and a host.");
            } else if (uri.getUserInfo() != null) {
                throw new IllegalArgumentException(
                        "The url of a data server has a name or a password in it, which every message would show. "
                                + "Give a token.");
            } else if (uri.getQuery() != null || uri.getFragment() != null) {
                throw new IllegalArgumentException(
                        "The url of a data server has no ? and no #: a path is added to it.");
            }
        }

        /** The token that the server knows this application by; an empty one is none. */
        public Builder token(String value) {
            String given = value == null ? "" : value.strip();
            if (given.chars().anyMatch(c -> c <= ' ' || c > '~')) {
                throw new IllegalArgumentException(
                        "The token has a space or another character that cannot be sent in a header.");
            }
            this.token = given.isEmpty() ? null : given;
            return this;
        }

        /** How long to wait for all of an answer; one minute unless this says otherwise. */
        public Builder timeout(Duration value) {
            if (value.isNegative() || value.isZero()) {
                throw new IllegalArgumentException("The timeout must be longer than nothing.");
            }
            this.timeout = value;
            return this;
        }

        /** The greatest number of bytes of an answer; 256 MiB unless this says otherwise. */
        public Builder longestAnswer(long bytes) {
            this.longestAnswer = bytes;
            return this;
        }

        /**
         * Headers for every request, such as who the user is. The function gets the address the request goes to, and is
         * asked each time, on the thread that runs the query. When it throws, the request goes without its headers. Its
         * time counts for {@link #timeout}, but nothing here can stop a function that never ends.
         */
        public Builder headers(Function<URI, Map<String, String>> value) {
            this.headers = value;
            return this;
        }

        /** The dataset. */
        public RemoteDataset build() {
            return new RemoteDataset(this);
        }
    }
}

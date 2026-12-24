<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\GraphQueryException;
use Linked\Exception\QueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\RemoteDatasetUnauthorizedException;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Http\CurlTransport;
use Linked\Http\Transport;
use Linked\Http\TransportException;
use Linked\Json\JsonReader;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Triples;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\Text\Printable;

/**
 * A data server: `@_linked/server` with a store behind it, reached over HTTP.
 *
 *     $people = new RemoteDataset('https://people.example.org', token: getenv('PEOPLE_TOKEN'));
 *
 * An application can have several. Each request is sent once: nothing is tried again, and no redirect is
 * followed. The token, and what `headers` gives, is in no message, dump or stack trace.
 */
final class RemoteDataset implements GraphDataset, TransactionDataset, \Stringable
{
    /** The name of this store in the file that {@see DatasetsConfig} reads, the same for every Linked library. */
    public const STORE = '@_linked/server/shapes/quadstores/RemoteDataset';

    private const ALWAYS_SENT = [QueryFeature::Ask, QueryFeature::GroupBy, QueryFeature::Min, QueryFeature::Max];

    private const PACKAGE = '@_linked/server';

    private const NOTHING = 'an empty body';

    /** Statuses with which a ping says that there is no data server. */
    private const NOT_THERE = [404, 501, 502, 503, 504];

    private const WRITES = ['createQuery', 'updateQuery', 'deleteQuery', 'graphQuery', 'commit'];

    /** Statuses with which something between says that it got no answer from the server. */
    private const BETWEEN = [408, 502, 504, 524];

    private const MAYBE_DONE = 'It may have been carried out all the same.';

    private const OF_THE_CONNECTION = ['host', 'content-length', 'transfer-encoding', 'connection', 'expect', 'te', 'trailer', 'upgrade'];

    /** Something shorter guards nothing, and is part of many words. */
    private const SHORTEST_SECRET = 8;

    private const GRAPH_REFUSALS = ['unsupported-query-kind', 'graph-not-registered', 'graph-name-read-only', 'graph-exists', 'graph-not-routed'];

    private readonly string $url;
    private readonly \SensitiveParameterValue $token;
    private readonly Transport $transport;

    /** @var array<array-key, mixed>|null what the server answered to the first ping that succeeded */
    private ?array $info = null;

    /**
     * @param string                                                        $url     the address, without `/call`; empty is an address that nothing answers at
     * @param string|null                                                   $token   the bearer token, if the server wants one
     * @param (\Closure(string, string): (array<string, string>|null))|null $headers more headers for each request, given its method and its address: those of
     *                                                                               the signed-in user. When it fails, the request goes without them, with a warning.
     */
    public function __construct(
        #[\SensitiveParameter]
        string $url,
        #[\SensitiveParameter]
        ?string $token = null,
        private readonly ?\Closure $headers = null,
        ?Transport $transport = null,
    ) {
        $this->url = rtrim(trim($url), '/');
        if ($this->url !== '' && preg_match('~^https?://[^\s/?#@]+(?:/[^\s?#]*)?$~iD', $this->url) !== 1) {
            // Not with the address in it: that may have a password.
            throw new \InvalidArgumentException('The address of a data server is http:// or https://, a host, and perhaps a port and a path. A user, a password or a query do not belong in it; a token is an argument of its own.');
        }
        $token = trim($token ?? '');
        if (preg_match('/[^\x21-\x7E]/', $token) === 1) {
            throw new \InvalidArgumentException('The token of a data server has a character in it that a header cannot have.');
        }
        $this->token = new \SensitiveParameterValue($token);
        $this->transport = $transport ?? new CurlTransport();
    }

    /**
     * A data server as a configuration file describes it: its `url`, and if need be its `token`. With
     * `forwardUserToken` false it does not get the headers of the signed-in user.
     *
     * @param array<array-key, mixed>                                       $options
     * @param (\Closure(string, string): (array<string, string>|null))|null $headers as for `new`
     */
    public static function fromOptions(#[\SensitiveParameter] array $options, ?\Closure $headers = null, ?Transport $transport = null): self
    {
        ['url' => $url, 'token' => $token, 'forwardUserToken' => $forwards] = $options + ['url' => '', 'token' => null, 'forwardUserToken' => true];
        if (!\is_string($url) || $token !== null && !\is_string($token) || !\in_array($forwards, [true, false, 'true', 'false'], true)) {
            throw new \InvalidArgumentException('A RemoteDataset is described by `url` and `token`, which are texts, and `forwardUserToken`, which is true or false.');
        }

        return new self($url, $token, \in_array($forwards, [true, 'true'], true) ? $headers : null, $transport);
    }

    /** Asks the server whether it is there and what it can do, once. Throws when it does not answer. */
    public function init(): void
    {
        if ($this->info === null) {
            $answer = $this->call('ping');
            $this->info = \is_array($answer) && !array_is_list($answer) ? $answer : [];
        }
    }

    /** @return array<array-key, mixed>|null what the server said of itself; null before {@see init()} */
    public function info(): ?array
    {
        return $this->info;
    }

    /**
     * Transactions only once {@see init()} has heard that the server has them. Groups are always sent: a server
     * whose own store cannot make them says so, and that is what the exception then has.
     */
    public function supports(): array
    {
        $listed = $this->info['supports'] ?? null;

        return [
            ...self::ALWAYS_SENT,
            ...\is_array($listed) && \in_array(QueryFeature::Transactions->value, $listed, true) ? [QueryFeature::Transactions] : [],
        ];
    }

    public function readQuery(Query $query): mixed
    {
        if ($query instanceof Triples) {
            throw new QueryException(\sprintf('RemoteDataset does not answer a %s read: the data server\'s readQuery has none.', $query->isAboutTerms() ? 'terms' : 'triples'));
        }

        return $this->call('readQuery', $query->toJsonWithNodes());
    }

    public function createQuery(Create $query): mixed
    {
        return $this->call('createQuery', $query->toJsonWithNodes());
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        return $this->call('updateQuery', $query->toJsonWithNodes());
    }

    public function deleteQuery(Delete $query): mixed
    {
        return $this->call('deleteQuery', $query->toJsonWithNodes());
    }

    public function graphQuery(Query $query): mixed
    {
        $json = $query->toJson();
        try {
            return $this->call('graphQuery', $json);
        } catch (RemoteDatasetUnauthorizedException|RemoteDatasetUnreachableException $error) {
            throw $error;
        } catch (RemoteDatasetException $error) {
            if ($error->outcomeUnknown) {
                throw $error;
            }
            $code = $error->errorCode ?? (\in_array($error->status, [404, 501], true) ? 'unsupported-query-kind' : '');
            if (!\in_array($code, self::GRAPH_REFUSALS, true)) {
                throw $error;
            }
            ['kind' => $kind, 'graph' => $graph] = self::nameAndGraph($json);
            $message = $error->errorCode === null
                ? \sprintf('This dataset does not support graph queries (%s on <%s>): %s', $kind, $graph, $error->getMessage())
                : $error->getMessage();

            throw new GraphQueryException($message, $code, $graph, $error);
        }
    }

    public function beginTransaction(): string
    {
        $id = $this->call('beginTransaction');

        return \is_string($id) && $id !== '' ? $id : throw new RemoteDatasetException(\sprintf('RemoteDataset: the data server at %s answered beginTransaction without a transaction id', $this->url), $this->url, 200);
    }

    public function commit(string $transaction): void
    {
        if ($this->call('commit', self::text($transaction)) !== null) {
            throw new RemoteDatasetException(\sprintf('RemoteDataset: the data server at %s answered commit with something else than null, so it is not known whether it was committed', $this->url), $this->url, 200, outcomeUnknown: true);
        }
    }

    public function rollback(string $transaction): void
    {
        $this->call('rollback', self::text($transaction));
    }

    public function __toString(): string
    {
        return 'RemoteDataset ' . $this->url;
    }

    /** @return array<string, mixed> */
    public function __debugInfo(): array
    {
        return ['url' => $this->url, 'hasToken' => $this->token->getValue() !== '', 'info' => $this->info];
    }

    /** @return never */
    public function __serialize(): array
    {
        throw new \LogicException('A RemoteDataset is not serialized: it has a token. Make it anew from the configuration.');
    }

    /**
     * @param string|null $argument as JSON
     */
    private function call(string $method, ?string $argument = null): mixed
    {
        if ($this->url === '') {
            throw new RemoteDatasetUnreachableException(\sprintf('RemoteDataset: no data server url is set (the configured url is empty); cannot %s', $method), '', 0);
        }
        $url = $this->url . '/call/' . self::PACKAGE . '/' . $method;
        [$headers, $secrets] = $this->headersFor($url);
        $isWrite = \in_array($method, self::WRITES, true);
        try {
            $response = $this->transport->post($url, $headers, '{"args":[' . $argument . ']}');
        } catch (TransportException $error) {
            $isUnknown = $isWrite && $error->wasSent;

            throw new RemoteDatasetUnreachableException(\sprintf(
                $error->brokeOff ? 'RemoteDataset: the answer of the data server at %s broke off (%s): %s%s' : 'RemoteDataset: cannot reach the data server at %s (%s): %s%s',
                $this->url,
                $method,
                self::hiding($secrets, $error->getMessage()),
                $isUnknown ? '. ' . self::MAYBE_DONE : '',
            ), $this->url, 0, outcomeUnknown: $isUnknown);
        }
        [$answer, $problem] = self::decode($response->body);
        $code = \is_array($answer) && \is_string($answer['code'] ?? null) ? self::hiding($secrets, $answer['code']) : null;
        $detail = \is_array($answer) && \is_string($answer['error'] ?? null) ? self::hiding($secrets, $answer['error']) : null;
        // A failure without the words of the data server is that of something between, which may have passed the query on.
        // 501 for a query on a whole graph says that there is no such method.
        $isUnknown = $isWrite && match (true) {
            \in_array($response->status, self::BETWEEN, true), $response->status < 300 => true,
            $response->status === 501 && $code === null => $method !== 'graphQuery',
            default => $response->status >= 500 && $detail === null,
        };
        $maybeDone = $isUnknown ? '. ' . self::MAYBE_DONE : '';
        if ($response->status >= 200 && $response->status < 300) {
            if ($problem === null) {
                return $answer;
            }
            // Core says so of a ping.
            $problem = $method === 'ping' && $problem === self::NOTHING ? 'a body that is not JSON' : $problem;
            $message = \sprintf('RemoteDataset: the data server at %s answered %s with %s%s', $this->url, $method, $problem, $maybeDone);

            throw $method === 'ping'
                ? new RemoteDatasetUnreachableException($message, $this->url, $response->status)
                : new RemoteDatasetException($message, $this->url, $response->status, outcomeUnknown: $isUnknown);
        }
        $words = $detail ?? self::hiding($secrets, \is_string($answer) && $answer !== '' ? $answer : $response->reason);
        $message = \sprintf(
            'RemoteDataset: the data server at %s answered %s with %d%s%s%s',
            $this->url,
            $method,
            $response->status,
            $code === null ? '' : " ($code)",
            $words === '' ? '' : ': ' . ($isUnknown ? rtrim($words, '.') : $words),
            $maybeDone,
        );
        $class = match (true) {
            $response->status === 401 || $response->status === 403 => RemoteDatasetUnauthorizedException::class,
            $method === 'ping' && ($problem !== null || \in_array($response->status, self::NOT_THERE, true)) => RemoteDatasetUnreachableException::class,
            default => RemoteDatasetException::class,
        };

        throw new $class($message, $this->url, $response->status, $code, $detail, $isUnknown);
    }

    /** @return array{array<string, string>, list<string>} the headers, and what in them is not to be repeated */
    private function headersFor(string $url): array
    {
        $headers = ['Content-Type' => 'application/json', 'Accept' => 'application/json'];
        $token = $this->token->getValue();
        $secrets = [];
        if (\is_string($token) && $token !== '') {
            $headers['Authorization'] = 'Bearer ' . $token;
            $secrets[] = $token;
        }
        if ($this->headers === null) {
            return [$headers, $secrets];
        }
        try {
            $more = ($this->headers)('POST', $url);
        } catch (\Throwable $error) {
            Warnings::say(\sprintf('The headers for a request to %s could not be made (%s). It goes without them.', $this, $error::class));

            return [$headers, $secrets];
        }
        $given = [];
        foreach (self::checked($more) as $name => $value) {
            $given[strtolower($name)] = $value;
            // A token behind the word for its kind too: `DPoP …`.
            array_push($secrets, $value, ...explode(' ', $value));
        }
        if (isset($given['x-linked-user-token']) !== isset($given['dpop'])) {
            Warnings::say(\sprintf('The headers for a request to %s have a user token without its proof (DPoP), or the other way round. It goes without both.', $this));
            unset($given['x-linked-user-token'], $given['dpop']);
        }

        return [[...array_diff_ukey($headers, $given, strcasecmp(...)), ...$given], $secrets];
    }

    /**
     * What the function for the headers gave, when a request can have it.
     *
     * @return array<string, string>
     */
    private static function checked(mixed $headers): array
    {
        if ($headers !== null && !\is_array($headers)) {
            throw new QueryException(\sprintf('The function for the headers of a data server gives an array of texts by name, or null for none; it gave %s. The request was not sent.', get_debug_type($headers)));
        }
        $checked = [];
        foreach ($headers ?? [] as $name => $value) {
            if (!\is_string($name) || !\is_string($value)) {
                throw new QueryException(\sprintf('A header for a data server is a text with a name, [\'X-Request-Id\' => \'7\']; "%s" is %s. The request was not sent.', $name, \is_string($name) ? get_debug_type($value) : 'no name'));
            }
            if (\in_array(strtolower($name), self::OF_THE_CONNECTION, true)) {
                throw new QueryException(\sprintf('The header %s for a data server is not one to choose: it follows from the address and the query. The request was not sent.', $name));
            }
            if (preg_match('/^[A-Za-z0-9!#$%&\'*+.^_`|~-]+$/D', $name) !== 1 || preg_match('/[^\t\x20-\x7E]/', $value) === 1 || trim($value) !== $value) {
                throw new QueryException('A header for a data server has a name or a value that HTTP does not allow, or that would arrive as another: letters outside ASCII, or spaces around it. The request was not sent.');
            }
            $checked[$name] = $value;
        }

        return $checked;
    }

    /** @return array{mixed, string|null} what it says, or the text and what is wrong with it */
    private static function decode(string $body): array
    {
        if ($body === '') {
            return [null, self::NOTHING];
        }
        try {
            return [JsonReader::read($body), null];
        } catch (\JsonException $error) {
            return [$body, $error->getCode() === \JSON_ERROR_SYNTAX ? 'a body that is not JSON' : \sprintf('JSON that PHP does not read (%s)', $error->getMessage())];
        }
    }

    /** @return array{kind: string, graph: string} */
    private static function nameAndGraph(string $json): array
    {
        $query = json_decode($json, true);
        \assert(\is_array($query) && \is_string($query['kind']) && \is_string($query['graph']));

        return ['kind' => $query['kind'], 'graph' => $query['graph']];
    }

    /**
     * For a server that repeats what it was sent.
     *
     * @param list<string> $secrets
     */
    private static function hiding(array $secrets, string $text): string
    {
        $secrets = array_filter($secrets, static fn(string $secret) => \strlen($secret) >= self::SHORTEST_SECRET);
        $text = Printable::of(strtr($text, array_fill_keys($secrets, '***')));

        return \strlen($text) > 2000 ? preg_replace('/[\xC0-\xFF][\x80-\xBF]*$/D', '', substr($text, 0, 2000)) . '…' : $text;
    }

    private static function text(string $text): string
    {
        return json_encode($text, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_SLASHES | \JSON_UNESCAPED_UNICODE);
    }
}

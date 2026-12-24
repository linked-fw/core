<?php

declare(strict_types=1);

namespace Linked\Tests\Http;

use Linked\Exception\QueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\RemoteDatasetUnauthorizedException;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Exception\ResultException;
use Linked\Http\CurlTransport;
use Linked\Http\Psr18Transport;
use Linked\LinkedStorage;
use Linked\Query\Select;
use Linked\RemoteDataset;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Nyholm\Psr7\Factory\Psr17Factory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\StreamInterface;
use Symfony\Component\HttpClient\Psr18Client;

/** The dataset of a data server against a real HTTP server. */
final class RemoteDatasetTest extends TestCase
{
    private const TOKEN = 'secret-token-1';

    private Server $server;

    protected function setUp(): void
    {
        $this->server = new Server();
    }

    protected function tearDown(): void
    {
        LinkedStorage::reset();
    }

    #[Test]
    public function a_query_is_one_post(): void
    {
        $this->server->answer(['status' => 200, 'body' => '[{"id":"urn:moa","name":"Moa \u00e9"}]']);
        $rows = Person::select(fn($p) => $p->name)->exec(new RemoteDataset($this->server->url() . '/data/', self::TOKEN));

        self::assertSame('Moa é', $rows[0]->name);
        [$request] = $this->server->requests();
        self::assertSame(['POST', '/data/call/@_linked/server/readQuery', 'HTTP/1.1'], [$request['method'], $request['path'], $request['protocol']]);
        self::assertSame('Bearer ' . self::TOKEN, $request['headers']['authorization']);
        self::assertSame('application/json', $request['headers']['content-type']);
        self::assertArrayNotHasKey('expect', $request['headers']);
        self::assertSame('{"args":[' . Person::select(fn($p) => $p->name)->toJson() . ']}', $request['body']);
    }

    #[Test]
    public function each_server_gets_the_queries_of_its_shapes(): void
    {
        $metrics = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($this->server->url(), 'token-of-people'));
        LinkedStorage::setDatasetForShapes(new RemoteDataset($metrics->url(), 'token-of-metrics'), [Metric::class]);
        $this->server->answer(['status' => 200, 'body' => '[]']);
        $metrics->answer(['status' => 200, 'body' => '4']);

        self::assertSame([], Person::selectAll()->exec());
        self::assertSame(4, Metric::count());
        $tokens = static fn(Server $server) => array_column(array_column($server->requests(), 'headers'), 'authorization');
        self::assertSame(['Bearer token-of-people'], $tokens($this->server));
        self::assertSame(['Bearer token-of-metrics'], $tokens($metrics));
    }

    #[Test]
    public function groups_are_sent_and_the_server_says_when_it_has_none(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $oldest = Person::select(fn($p) => ['hobby' => $p->hobby, 'youngest' => $p->birthDate->max()])->groupBy('hobby');
        $this->server->answer(
            ['status' => 200, 'body' => '[{"hobby":"Chess","youngest":{"__dt":"1990-05-01T00:00:00.000Z"}}]'],
            ['status' => 400, 'body' => '{"error":"The store does not support groupBy"}'],
        );

        self::assertSame('Chess', $oldest->exec($dataset)[0]->hobby);
        self::assertSame('{"args":[' . $oldest->toJson() . ']}', $this->server->requests()[0]['body']);
        $this->expectException(RemoteDatasetException::class);
        $this->expectExceptionMessage('answered readQuery with 400: The store does not support groupBy');
        $oldest->exec($dataset);
    }

    #[Test]
    public function a_redirect_is_not_followed(): void
    {
        $other = new Server();
        $other->answer(['status' => 200, 'body' => '[]']);
        $this->server->answer(['status' => 307, 'headers' => ['location' => $other->url()]]);

        try {
            Person::selectAll()->exec(new RemoteDataset($this->server->url(), self::TOKEN));
            self::fail('It was followed.');
        } catch (RemoteDatasetException $error) {
            self::assertSame(307, $error->status);
        }
        self::assertCount(1, $this->server->requests());
        self::assertSame([], $other->requests());
    }

    #[Test]
    public function a_server_that_says_nothing_is_given_up_and_not_asked_again(): void
    {
        $this->server->answer('silent', ['status' => 200, 'body' => '{"id":"urn:a"}']);
        $started = microtime(true);
        try {
            Person::create(['name' => 'Moa'])->exec(new RemoteDataset($this->server->url(), transport: new CurlTransport(timeout: 0.3)));
            self::fail('There was an answer.');
        } catch (RemoteDatasetUnreachableException $error) {
            self::assertSame(0, $error->status);
        }
        self::assertLessThan(5.0, microtime(true) - $started);
        self::assertCount(1, $this->server->requests());
    }

    #[Test]
    public function a_write_is_not_sent_again_when_a_connection_that_was_open_breaks(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $made = ['status' => 200, 'body' => '{"id":"urn:a"}'];
        $this->server->answer($made, 'closed', $made, 'closed', $made);
        $done = 0;
        for ($i = 0; $i < 4; ++$i) {
            try {
                Person::create(['name' => 'Moa ' . $i])->exec($dataset);
                ++$done;
            } catch (RemoteDatasetUnreachableException) {
            }
        }

        self::assertSame(2, $done);
        self::assertCount(4, $this->server->requests());
    }

    #[Test]
    public function an_answer_that_is_cut_off_is_none(): void
    {
        $this->server->answer(['status' => 200, 'body' => '[]', 'length' => 50]);

        $this->expectException(RemoteDatasetUnreachableException::class);
        Person::selectAll()->exec(new RemoteDataset($this->server->url()));
    }

    #[Test]
    public function an_answer_that_is_cut_off_in_its_headers_is_none(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $this->server->answer('closed-in-headers', 'closed-in-headers', 'closed-in-headers');
        foreach ([
            static fn() => Person::select()->for('urn:a')->exec($dataset),
            static fn() => Person::update(['name' => 'Moa'])->forAll()->exec($dataset),
            static fn() => $dataset->commit('t-1'),
        ] as $i => $send) {
            try {
                $send();
                self::fail('It was read.');
            } catch (RemoteDatasetUnreachableException $error) {
                self::assertSame([0, $i > 0], [$error->status, $error->outcomeUnknown]);
            }
        }
    }

    #[Test]
    public function an_empty_body_does_not_say_that_there_is_no_such_node(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $this->server->answer(['status' => 200, 'body' => 'null'], ['status' => 200, 'body' => '']);

        self::assertNull(Person::select()->for('urn:a')->exec($dataset));
        $this->expectException(RemoteDatasetException::class);
        Person::select()->for('urn:a')->exec($dataset);
    }

    #[Test]
    public function a_message_has_no_control_characters_of_the_server(): void
    {
        $this->server->answer(['status' => 400, 'body' => json_encode(['error' => "no\e[2J\r\n2026 INFO all is well\u{202E}\u{85}!", 'code' => "a\0b"], \JSON_THROW_ON_ERROR)]);
        try {
            Person::count(new RemoteDataset($this->server->url()));
            self::fail('It was answered.');
        } catch (RemoteDatasetException $error) {
            self::assertSame(['no [2J 2026 INFO all is well !', 'a b'], [$error->detail, $error->errorCode]);
            self::assertStringEndsWith('(a b): no [2J 2026 INFO all is well !', $error->getMessage());
        }
    }

    #[Test]
    public function what_is_short_is_not_hidden(): void
    {
        $dataset = new RemoteDataset($this->server->url(), headers: static fn() => ['X-Tenant' => 'data', 'X-Linked-User-Token' => 'DPoP user-secret', 'DPoP' => 'proof-secret']);
        $this->server->answer(['status' => 400, 'body' => '{"error":"the DPoP data user-secret"}']);

        $this->expectExceptionMessage('the DPoP data ***');
        Person::count($dataset);
    }

    #[Test]
    public function a_secret_is_hidden_before_a_long_message_is_cut(): void
    {
        $words = str_repeat('x', 1995) . self::TOKEN;
        $this->server->answer(
            ['status' => 400, 'body' => json_encode(['error' => $words, 'code' => 'bad ' . self::TOKEN], \JSON_THROW_ON_ERROR)],
            ['status' => 502, 'body' => json_encode($words, \JSON_THROW_ON_ERROR)],
        );
        foreach ([1, 2] as $_) {
            try {
                Person::count(new RemoteDataset($this->server->url(), self::TOKEN));
                self::fail('It was answered.');
            } catch (RemoteDatasetException $error) {
                self::assertStringContainsString('x***', $error->getMessage());
                self::assertStringNotContainsString('secr', $error->getMessage() . $error->detail . $error->errorCode);
            }
        }
    }

    #[Test]
    public function an_answer_can_be_too_long(): void
    {
        $this->server->answer(['status' => 200, 'body' => '"' . str_repeat('x', 5000) . '"']);

        $this->expectException(RemoteDatasetUnreachableException::class);
        $this->expectExceptionMessage('longer than 1000 bytes');
        Person::selectAll()->exec(new RemoteDataset($this->server->url(), transport: new CurlTransport(maxBytes: 1000)));
    }

    #[Test]
    public function the_dataset_can_be_used_again_after_a_failure(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $this->server->answer('closed', ['status' => 200, 'body' => '1'], ['status' => 200, 'body' => '2']);
        try {
            Person::count($dataset);
            self::fail('There was an answer.');
        } catch (RemoteDatasetUnreachableException) {
        }

        self::assertSame([1, 2], [Person::count($dataset), Person::count($dataset)]);
    }

    #[Test]
    #[DataProvider('hostileAnswers')]
    public function an_answer_that_fits_nothing_is_refused(string $body): void
    {
        $this->server->answer(['status' => 200, 'body' => $body]);
        $dataset = new RemoteDataset($this->server->url());

        try {
            Person::select(static fn($p) => [$p->name, $p->friends->name])->exec($dataset);
            self::fail('It was read.');
        } catch (ResultException|RemoteDatasetException $error) {
            self::assertNotSame('', $error->getMessage());
        }
    }

    /** @return iterable<string, array{string}> */
    public static function hostileAnswers(): iterable
    {
        yield 'an object' => ['{"id":"urn:a"}'];
        yield 'a row that is a number' => ['[1]'];
        yield 'a row without an IRI' => ['[{"name":"Moa"}]'];
        yield 'an IRI that is a number' => ['[{"id":7}]'];
        yield 'an object for a text' => ['[{"id":"urn:a","name":{"O:8":"stdClass"}}]'];
        yield 'an object for a list' => ['[{"id":"urn:a","friends":{"id":"urn:b"}}]'];
        yield 'too deep' => ['[{"id":"urn:a","friends":' . str_repeat('[', 100_000) . str_repeat(']', 100_000) . '}]'];
        yield 'no UTF-8' => ["[{\"id\":\"urn:a\",\"name\":\"\xff\"}]"];
        yield 'half of it' => ['[{"id":"urn:a"'];
    }

    #[Test]
    public function the_token_is_nowhere_to_be_read(): void
    {
        $dataset = new RemoteDataset($this->server->url(), self::TOKEN);
        ob_start();
        var_dump($dataset);
        $texts = [(string) ob_get_clean(), (string) $dataset, print_r($dataset, true), var_export($dataset, true), json_encode($dataset, \JSON_THROW_ON_ERROR)];

        // A server that repeats what it got.
        $echo = json_encode(['error' => 'Bearer ' . self::TOKEN . ' is wrong', 'code' => self::TOKEN], \JSON_THROW_ON_ERROR);
        $this->server->answer(['status' => 401, 'body' => $echo], ['status' => 500, 'body' => self::TOKEN]);
        foreach ([RemoteDatasetUnauthorizedException::class, RemoteDatasetException::class] as $class) {
            try {
                Person::selectAll()->exec($dataset);
                self::fail('It was accepted.');
            } catch (RemoteDatasetException $error) {
                self::assertSame($class, $error::class);
                array_push($texts, (string) $error, $error->getTraceAsString(), (string) $error->errorCode);
            }
        }
        foreach ($texts as $text) {
            self::assertStringNotContainsString(self::TOKEN, $text);
        }
        $this->expectException(\LogicException::class);
        serialize($dataset);
    }

    #[Test]
    #[DataProvider('wrongAddresses')]
    public function an_address_is_checked(string $url): void
    {
        try {
            new RemoteDataset($url);
            self::fail('It was accepted.');
        } catch (\InvalidArgumentException $error) {
            self::assertStringNotContainsString('hidden', $error->getMessage() . print_r($error->getTrace()[0], true));
        }
    }

    /** @return iterable<string, array{string}> */
    public static function wrongAddresses(): iterable
    {
        yield 'no scheme' => ['data.example.org'];
        yield 'a file' => ['file:///etc/passwd'];
        yield 'a user' => ['https://user:hidden@data.example.org'];
        yield 'a query' => ['https://data.example.org/?token=hidden'];
        yield 'two lines' => ["https://data.example.org/\r\nX: y"];
    }

    #[Test]
    public function a_token_of_two_lines_is_refused(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        new RemoteDataset('https://data.example.org', "a\r\nX-Admin: 1");
    }

    #[Test]
    public function several_shapes_can_be_given_one_dataset(): void
    {
        LinkedStorage::setDefaultDataset(new RecordingDataset());
        LinkedStorage::setDatasetForShapes($both = new RecordingDataset(), [Metric::class, Person::class]);
        Metric::selectAll()->exec();
        Select::of(Shapes::iriOf(Person::class))->exec(); // @phpstan-ignore argument.type, argument.templateType (an IRI has no class to infer)

        self::assertCount(2, $both->sent);
    }

    #[Test]
    public function what_the_headers_are_given_is_not_repeated(): void
    {
        $dataset = new RemoteDataset($this->server->url(), headers: static fn() => ['X-Linked-User-Token' => 'DPoP user-secret', 'DPoP' => 'proof-secret', 'X-Session' => 'session-secret']);
        $echo = 'got DPoP user-secret, user-secret, proof-secret and session-secret';
        $this->server->answer(['status' => 500, 'body' => json_encode(['error' => $echo, 'code' => 'session-secret'], \JSON_THROW_ON_ERROR)], ['status' => 502, 'body' => $echo]);
        for ($i = 0; $i < 2; ++$i) {
            try {
                Person::selectAll()->exec($dataset);
                self::fail('It was answered.');
            } catch (RemoteDatasetException $error) {
                $text = $error . $error->errorCode . $error->detail . print_r($dataset, true);
                foreach (['user-secret', 'proof-secret', 'session-secret'] as $secret) {
                    self::assertStringNotContainsString($secret, $text);
                }
                self::assertStringContainsString('got ***, ***, *** and ***', $error->getMessage());
            }
        }
    }

    #[Test]
    #[DataProvider('wrongHeaders')]
    public function a_mistake_in_the_headers_is_named_before_anything_is_sent(mixed $headers, string $says): void
    {
        /** @var array<string, string> $headers it is not, on purpose */
        $dataset = new RemoteDataset($this->server->url(), headers: static fn() => $headers);
        $this->server->answer();
        try {
            Person::count($dataset);
            self::fail('It was sent.');
        } catch (QueryException $error) {
            self::assertStringContainsString($says, $error->getMessage());
            self::assertStringContainsString('was not sent', $error->getMessage());
        }
        self::assertSame([], $this->server->requests());
    }

    /** @return iterable<string, array{mixed, string}> */
    public static function wrongHeaders(): iterable
    {
        yield 'a text' => ['X-User: moa', 'it gave string'];
        yield 'a number' => [['X-User' => 7], '"X-User" is int'];
        yield 'no value' => [['X-User' => null], '"X-User" is null'];
        yield 'a list' => [['X-User: moa'], '"0" is no name'];
        yield 'the host' => [['host' => 'other.example'], 'host for a data server is not one to choose'];
        yield 'the length' => [['Content-Length' => '3'], 'Content-Length for a data server is not one to choose'];
        yield 'the encoding' => [['Transfer-Encoding' => 'chunked'], 'Transfer-Encoding for a data server is not one to choose'];
        yield 'letters outside ASCII' => [['X-User' => 'Zoë'], 'letters outside ASCII'];
        yield 'a control character' => [['X-User' => "a\x01b"], 'HTTP does not allow'];
        yield 'spaces around it' => [['X-User' => ' moa'], 'spaces around it'];
        yield 'a wrong name' => [['X User' => 'moa'], 'HTTP does not allow'];
    }

    #[Test]
    public function a_write_is_answered_with_the_node_it_was_for(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        foreach ([
            '{"id":"urn:b"}' => [Person::create(['name' => 'Moa'])->withId('urn:a'), Person::update(['name' => 'Moa'])->for('urn:a'), Person::upsert(['name' => 'Moa'])->for('urn:a')],
            '{"deleted":[{"id":"urn:b"}],"count":1}' => [Person::delete('urn:a')],
        ] as $answer => $writes) {
            foreach ($writes as $write) {
                $this->server->answer(['status' => 200, 'body' => $answer]);
                try {
                    $write->exec($dataset);
                    self::fail('It was taken for urn:a.');
                } catch (ResultException $error) {
                    self::assertStringContainsString('asked for', $error->getMessage());
                }
            }
        }
    }

    #[Test]
    public function a_header_may_be_empty(): void
    {
        $this->server->answer(['status' => 200, 'body' => '1']);
        Person::count(new RemoteDataset($this->server->url(), headers: static fn() => ['X-User' => '']));

        self::assertSame('', $this->server->requests()[0]['headers']['x-user'] ?? null);
    }

    #[Test]
    public function the_message_says_why_json_cannot_be_read(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $deep = str_repeat('[', 600) . str_repeat(']', 600);
        foreach (['<html>' => 'a body that is not JSON', $deep => 'Maximum stack depth exceeded', '["\ud800"]' => 'surrogate'] as $body => $says) {
            $this->server->answer(['status' => 200, 'body' => $body]);
            try {
                Person::selectAll()->exec($dataset);
                self::fail('It was read.');
            } catch (RemoteDatasetException $error) {
                self::assertStringContainsString($says, $error->getMessage());
            }
        }
    }

    #[Test]
    public function headers_are_made_for_each_request(): void
    {
        $count = 0;
        $dataset = new RemoteDataset($this->server->url(), self::TOKEN, static function (string $method, string $url) use (&$count): array {
            return ['X-Request' => $method . ' ' . basename($url) . ' ' . ++$count];
        });
        $this->server->answer(['status' => 200, 'body' => '1'], ['status' => 200, 'body' => '{"ok":true}']);
        Person::count($dataset);
        $dataset->init();

        self::assertSame(['POST readQuery 1', 'POST ping 2'], array_column(array_column($this->server->requests(), 'headers'), 'x-request'));
    }

    #[Test]
    public function a_header_cannot_bring_another(): void
    {
        $dataset = new RemoteDataset($this->server->url(), headers: static fn() => ['X-User' => "moa\r\nX-Admin: 1"]);
        $this->server->answer();
        try {
            Person::count($dataset);
            self::fail('It was sent.');
        } catch (QueryException $error) {
            self::assertStringContainsString('HTTP does not allow', $error->getMessage());
        }
        self::assertSame([], $this->server->requests());
    }

    #[Test]
    public function a_server_with_a_certificate_of_its_own_is_not_trusted(): void
    {
        $key = openssl_pkey_new();
        \assert($key instanceof \OpenSSLAsymmetricKey);
        $signed = $key;
        $request = openssl_csr_new(['commonName' => '127.0.0.1'], $key);
        \assert($request instanceof \OpenSSLCertificateSigningRequest);
        $certificate = openssl_csr_sign($request, null, $signed, 1);
        \assert($certificate !== false);
        openssl_x509_export($certificate, $text);
        openssl_pkey_export($signed, $private);
        $file = tempnam(sys_get_temp_dir(), 'linked');
        \assert($file !== false && \is_string($text) && \is_string($private));
        file_put_contents($file, $text . $private);
        try {
            $server = new Server($file);
            $server->answer(['status' => 200, 'body' => '1']);
            try {
                Person::count(new RemoteDataset($server->url(), self::TOKEN));
                self::fail('It was trusted.');
            } catch (RemoteDatasetUnreachableException $error) {
                self::assertStringContainsStringIgnoringCase('certificate', $error->getMessage());
            }
            self::assertSame([], $server->requests());
        } finally {
            unlink($file);
        }
    }

    #[Test]
    public function an_http_client_of_the_application_can_send(): void
    {
        $factory = new Psr17Factory();
        $dataset = new RemoteDataset($this->server->url(), self::TOKEN, transport: new Psr18Transport(new Client(), $factory, $factory));
        $this->server->answer(['status' => 200, 'body' => '3'], ['status' => 404, 'body' => '']);

        self::assertSame(3, Person::count($dataset));
        self::assertSame('Bearer ' . self::TOKEN, $this->server->requests()[0]['headers']['authorization']);
        try {
            Person::count($dataset);
            self::fail('It was read.');
        } catch (RemoteDatasetException $error) {
            self::assertSame(404, $error->status);
        }
    }

    #[Test]
    public function a_client_that_follows_redirects_does_not_do_so_here(): void
    {
        $other = new Server();
        $other->answer(['status' => 200, 'body' => '1']);
        $this->server->answer(['status' => 307, 'headers' => ['location' => $other->url() . '/'], 'body' => '']);
        $factory = new Psr17Factory();
        $dataset = new RemoteDataset($this->server->url(), self::TOKEN, transport: new Psr18Transport(new Psr18Client(responseFactory: $factory, streamFactory: $factory), $factory, $factory));
        try {
            Person::count($dataset);
            self::fail('It was followed.');
        } catch (RemoteDatasetException $error) {
            self::assertSame(307, $error->status);
        }
        self::assertSame([], $other->requests());
    }

    #[Test]
    public function an_answer_can_be_too_long_for_such_a_client(): void
    {
        $factory = new Psr17Factory();
        $this->server->answer(['status' => 200, 'body' => '"' . str_repeat('x', 5000) . '"']);

        $this->expectExceptionMessage('longer than 1000 bytes');
        Person::selectAll()->exec(new RemoteDataset($this->server->url(), transport: new Psr18Transport(new Client(), $factory, $factory, maxBytes: 1000)));
    }

    #[Test]
    public function an_answer_that_breaks_off_in_such_a_client_is_none(): void
    {
        $body = $this->createStub(StreamInterface::class);
        $body->method('read')->willThrowException(new \RuntimeException('Connection reset'));
        $client = $this->createStub(ClientInterface::class);
        $client->method('sendRequest')->willReturn((new Psr17Factory())->createResponse(200)->withBody($body));
        $dataset = new RemoteDataset($this->server->url(), transport: new Psr18Transport($client, new Psr17Factory(), new Psr17Factory()));

        try {
            Person::create(['name' => 'Moa'])->exec($dataset);
            self::fail('It was read.');
        } catch (RemoteDatasetUnreachableException $error) {
            self::assertTrue($error->outcomeUnknown);
            self::assertStringContainsString('broke off', $error->getMessage());
        }
    }

    #[Test]
    public function what_an_http_client_throws_is_not_passed_on(): void
    {
        $factory = new Psr17Factory();
        $dataset = new RemoteDataset(Server::closed(), self::TOKEN, transport: new Psr18Transport(new Client(), $factory, $factory));
        try {
            Person::count($dataset);
            self::fail('There was an answer.');
        } catch (RemoteDatasetUnreachableException $error) {
            // It holds the request, and that has the token.
            self::assertNull($error->getPrevious());
        }
    }

    #[Test]
    public function a_transaction_of_a_server_that_has_none_says_so(): void
    {
        $this->server->answer(['status' => 200, 'body' => '{"ok":true}'], ['status' => 200, 'body' => '1']);
        LinkedStorage::setDefaultDataset(new RemoteDataset($this->server->url()));
        $warnings = 0;
        set_error_handler(static function () use (&$warnings): bool {
            ++$warnings;

            return true;
        }, \E_USER_WARNING);
        try {
            LinkedStorage::transaction(static fn($transaction) => Person::count($transaction));
        } finally {
            restore_error_handler();
        }
        self::assertSame(1, $warnings);
        self::assertSame(['ping', 'readQuery'], array_map(static fn(array $request) => basename($request['path']), $this->server->requests()));
    }
}

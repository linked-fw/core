<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\GraphQueryException;
use Linked\Exception\LinkedException;
use Linked\Exception\QueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\RemoteDatasetUnauthorizedException;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Exception\ResultException;
use Linked\RemoteDataset;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Corpus\Queries;
use Linked\Tests\Fixtures;
use Linked\Tests\Http\Server;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * What {@see RemoteDataset} sends to a server, and what it makes of the answers.
 *
 * @phpstan-import-type Answer from Server
 *
 * @phpstan-type Step array{
 *     call: string, query?: string, args?: list<string>, together?: int, supports: list<string>, value?: mixed, nothing?: bool, library?: string,
 *     exchanges: list<array{request: array{method: string, path: string, headers: array<string, string>, body: string}, answer: Answer|array{status: int, body: string, cut: true}}>,
 *     error?: array{name: string, message?: string, messageStart?: string, url?: string, status?: int, code?: string, detail?: string, graph?: string},
 * }
 */
final class StoreTest extends TestCase
{
    private const ERRORS = [
        'Error' => QueryException::class,
        'GraphQueryError' => GraphQueryException::class,
        'RemoteDatasetError' => RemoteDatasetException::class,
        'RemoteDatasetUnauthorizedError' => RemoteDatasetUnauthorizedException::class,
        'RemoteDatasetUnreachableError' => RemoteDatasetUnreachableException::class,
    ];

    private static ?Server $server = null;

    public static function tearDownAfterClass(): void
    {
        self::$server = null;
    }

    /**
     * @param array{
     *     config: array<string, mixed>, userToken?: array{context: string, answers?: array<string, string>|null, throws?: bool}, steps: list<Step>,
     * } $case
     */
    #[Test]
    #[DataProvider('cases')]
    public function it_speaks_with_a_server_as_core_does(array $case): void
    {
        if (!Contract::has('store')) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        $server = self::$server ??= new Server();
        $places = ['{base}' => $server->url(), '{closed}' => Server::closed()];
        /** @var list<string> $headers */
        $headers = Contract::read('store.json')['headers'];
        $user = $case['userToken'] ?? null;
        $isWarned = isset($user['throws']) || $user !== null && $user['context'] === 'http' && \count($user['answers'] ?? []) === 1;
        $warnings = 0;
        set_error_handler(static function () use (&$warnings): bool {
            ++$warnings;

            return true;
        }, \E_USER_WARNING);
        try {
            /** @var array<string, mixed> $config */
            $config = self::placed($case['config'], $places);
            $dataset = RemoteDataset::fromOptions($config, $user === null ? null : static fn(): ?array => match (true) {
                isset($user['throws']) => throw new \RuntimeException('no session'),
                $user['context'] === 'system' => null,
                default => $user['answers'] ?? null,
            });
            foreach ($case['steps'] as $step) {
                /** @var Step $step */
                $step = self::placed($step, $places);
                $server->answer(...array_map(
                    // One that is cut off promises more than it has.
                    static fn(array|string $answer) => \is_array($answer) && isset($answer['cut']) ? ['status' => $answer['status'], 'body' => $answer['body'], 'length' => \strlen($answer['body']) + 10] : $answer,
                    array_column($step['exchanges'], 'answer'),
                ));
                $this->step($dataset, $step);
                $sent = array_map(static fn(array $request) => [
                    'method' => $request['method'],
                    'path' => $request['path'],
                    'headers' => array_intersect_key($request['headers'], array_flip($headers)),
                    'body' => $request['body'],
                ], $server->requests());
                self::assertEquals(array_column($step['exchanges'], 'request'), $sent);
            }
        } finally {
            restore_error_handler();
        }
        self::assertSame($isWarned, $warnings > 0);
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        return Contract::provide('store');
    }

    /** @param Step $step */
    private function step(RemoteDataset $dataset, array $step): void
    {
        $value = $error = null;
        try {
            $value = $this->call($dataset, $step);
        } catch (LinkedException $error) {
        }
        $library = $step['library'] ?? null;
        if ($library !== null && $step['call'] === 'commit') {
            self::assertInstanceOf(RemoteDatasetException::class, $error);
            self::assertSame($library === 'unknown', $error->outcomeUnknown);
        }
        // What core takes for an answer and a library does not.
        if ($library !== null && isset($step['nothing'])) {
            self::assertInstanceOf(RemoteDatasetException::class, $error);
        } elseif (isset($step['error'])) {
            self::assertNotNull($error, 'Nothing was thrown.');
            self::assertSame(self::ERRORS[$step['error']['name']], $error::class, $error->getMessage());
            if (isset($step['error']['message'])) {
                self::assertSame($step['error']['message'], $error->getMessage());
            } else {
                self::assertStringStartsWith(($step['error']['messageStart'] ?? '?') . ': ', $error->getMessage());
            }
            if ($error instanceof RemoteDatasetException) {
                self::assertSame($step['error']['detail'] ?? $error->detail, $error->detail);
                self::assertSame([$step['error']['url'] ?? null, $step['error']['status'] ?? null, $step['error']['code'] ?? null], [$error->url, $error->status, $error->errorCode]);
            }
            if ($error instanceof GraphQueryException) {
                self::assertSame([$step['error']['code'] ?? null, $step['error']['graph'] ?? null], [$error->errorCode, $error->graph]);
                self::assertInstanceOf(RemoteDatasetException::class, $error->getPrevious());
            }
        } else {
            self::assertNull($error, (string) $error);
            self::assertSame($step['value'] ?? null, $value);
        }
        self::assertSame($step['supports'], array_column($dataset->supports(), 'value'));
    }

    /** @param Step $step */
    private function call(RemoteDataset $dataset, array $step): mixed
    {
        switch ($step['call']) {
            case 'init':
                for ($i = 0; $i < ($step['together'] ?? 1); ++$i) {
                    $dataset->init();
                }

                return $dataset->info();
            case 'beginTransaction':
                return $dataset->beginTransaction();
            case 'commit':
            case 'rollback':
                $dataset->{$step['call']}(...$step['args'] ?? []);

                return null;
            case 'query':
                $store = new PassedOn($dataset);
                try {
                    Shapes::with(Fixtures::DSL, static fn() => Queries::run($step['query'] ?? '', $store));
                } catch (ResultException) {
                    // The answers are about the way to the server, and some do not fit their queries.
                }

                return $store->answer;
            default:
                self::fail('A call this test does not know: ' . $step['call']);
        }
    }

    /** @param array<string, string> $places */
    private static function placed(mixed $value, array $places): mixed
    {
        return match (true) {
            \is_string($value) => strtr($value, $places),
            \is_array($value) => array_map(static fn(mixed $item) => self::placed($item, $places), $value),
            default => $value,
        };
    }
}

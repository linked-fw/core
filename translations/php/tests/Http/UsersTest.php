<?php

declare(strict_types=1);

namespace Linked\Tests\Http;

use Linked\Http\Response;
use Linked\Http\Transport;
use Linked\LinkedStorage;
use Linked\RemoteDataset;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;
use Linked\Transaction;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** One dataset for two users at the same time, as in a server that keeps it between requests. */
final class UsersTest extends TestCase implements Transport
{
    /** @var list<array{string, string}> who asked, and as whom it was sent */
    private array $sent = [];

    /** @var \WeakMap<object, string> */
    private \WeakMap $users;

    private RemoteDataset $server;

    protected function setUp(): void
    {
        $this->users = new \WeakMap();
        $this->server = new RemoteDataset('https://data.example', headers: fn() => ['X-User' => $this->user()], transport: $this);
        LinkedStorage::setDefaultDataset($this->server);
    }

    protected function tearDown(): void
    {
        LinkedStorage::reset();
    }

    public function post(string $url, array $headers, string $body): Response
    {
        $user = $this->user();
        // Before and after the request is made up, the other one goes on.
        \Fiber::suspend();
        $this->sent[] = [$user, $headers['X-User'] ?? $headers['x-user'] ?? ''];

        return new Response(200, match (basename($url)) {
            'ping' => '{"ok":true,"supports":["transactions"]}',
            'beginTransaction' => '"t-' . $user . '"',
            'readQuery' => str_contains($body, '"op":"count"') ? '1' : (str_contains($body, '"op":"ask"') ? 'true' : '[]'),
            'deleteQuery' => '{"deleted":[],"count":0}',
            'commit', 'rollback' => 'null',
            default => '{"id":"urn:a"}',
        }, 'OK');
    }

    /**
     * @param \Closure(): mixed $run
     */
    #[Test]
    #[DataProvider('ways')]
    public function each_query_has_the_headers_of_who_asks(\Closure $run, int $requests): void
    {
        $fibers = [];
        foreach (['moa', 'quinn'] as $user) {
            $fiber = new \Fiber($run);
            $this->users[$fiber] = $user;
            $fibers[] = $fiber;
        }
        array_map(static fn(\Fiber $fiber) => $fiber->start(), $fibers);
        while ($fibers !== []) {
            array_map(static fn(\Fiber $fiber) => $fiber->resume(), $fibers);
            $fibers = array_filter($fibers, static fn(\Fiber $fiber) => !$fiber->isTerminated());
        }

        self::assertCount(2 * $requests, $this->sent);
        foreach ($this->sent as [$asked, $sentAs]) {
            self::assertSame($asked, $sentAs);
        }
    }

    /** @return iterable<string, array{\Closure(): mixed, int}> */
    public static function ways(): iterable
    {
        yield 'a select' => [static fn() => Person::select(fn($p) => $p->name)->exec(), 1];
        yield 'a count' => [static fn() => Person::count(), 1];
        yield 'an ask' => [static fn() => Person::select()->exists(), 1];
        yield 'an ask without a shape' => [static fn() => Shape::exists('urn:a'), 1];
        yield 'a create' => [static fn() => Person::create(['name' => 'Moa'])->exec(), 1];
        yield 'an update' => [static fn() => Person::update(['name' => 'Moa'])->for('urn:a')->exec(), 1];
        yield 'an upsert' => [static fn() => Person::upsert(['name' => 'Moa'])->for('urn:a')->exec(), 1];
        yield 'a delete' => [static fn() => Person::deleteAll()->exec(), 1];
        yield 'a transaction' => [static fn() => LinkedStorage::transaction(static fn(Transaction $transaction) => Person::create(['name' => 'Moa'])->exec($transaction)), 4];
        yield 'one that is rolled back' => [static function (): void {
            $transaction = LinkedStorage::begin();
            Person::create(['name' => 'Moa'])->exec($transaction);
            $transaction->rollback();
        }, 4];
    }

    #[Test]
    public function a_later_request_has_the_headers_of_its_own_user(): void
    {
        foreach (['moa', 'quinn', 'moa'] as $user) {
            $fiber = new \Fiber(static fn() => Person::count());
            $this->users[$fiber] = $user;
            $fiber->start();
            $fiber->resume();
        }

        self::assertSame([['moa', 'moa'], ['quinn', 'quinn'], ['moa', 'moa']], $this->sent);
    }

    private function user(): string
    {
        $fiber = \Fiber::getCurrent();

        return $fiber === null ? 'nobody' : $this->users[$fiber] ?? 'nobody';
    }
}

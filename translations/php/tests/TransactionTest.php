<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Exception\LinkedException;
use Linked\Exception\QueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Exception\TransactionEndedException;
use Linked\Graph\DraftGraph;
use Linked\Http\Psr18Transport;
use Linked\LinkedStorage;
use Linked\Query\Query;
use Linked\RemoteDataset;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\Suspending;
use Linked\Tests\Http\Server;
use Linked\Transaction;
use Linked\TransactionState;
use Nyholm\Psr7\Factory\Psr17Factory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestInterface;

/** Transactions where something goes wrong. What the contract has of them is in RoutingTest. */
final class TransactionTest extends TestCase
{
    private const PING = ['status' => 200, 'body' => '{"ok":true,"supports":["transactions"]}'];
    private const BEGUN = ['status' => 200, 'body' => '"t-1"'];
    private const MADE = ['status' => 200, 'body' => '{"id":"urn:a"}'];
    private const DONE = ['status' => 200, 'body' => 'null'];

    protected function tearDown(): void
    {
        LinkedStorage::reset();
    }

    #[Test]
    public function two_stores_work_where_warnings_are_exceptions(): void
    {
        [$people, $metrics] = [new RecordingDataset(), new RecordingDataset()];
        LinkedStorage::setDefaultDataset($people);
        LinkedStorage::setDatasetForShapes($metrics, [Metric::class]);
        $transaction = self::withExceptions(static function (): Transaction {
            $transaction = LinkedStorage::begin();
            Person::create(['name' => 'Moa'])->exec($transaction);
            Metric::create(['count' => 1])->exec($transaction);
            $transaction->commit();

            return $transaction;
        });

        self::assertSame(TransactionState::Committed, $transaction->state());
        self::assertSame([['begin t1', 'commit t1'], ['begin t1', 'commit t1']], [$people->transactions, $metrics->transactions]);
        self::assertCount(1, $transaction->warnings());
        self::assertStringContainsString('together they are not atomic', $transaction->warnings()[0]);
    }

    #[Test]
    public function a_store_without_transactions_does_the_same_each_time(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        $server->answer(['status' => 200, 'body' => '{"ok":true}'], self::MADE, self::MADE);
        for ($i = 0; $i < 2; ++$i) {
            $transaction = self::withExceptions(static function (): Transaction {
                $transaction = LinkedStorage::begin();
                Person::create(['name' => 'Moa'])->exec($transaction);
                $transaction->commit();

                return $transaction;
            });

            self::assertSame(TransactionState::Committed, $transaction->state());
            self::assertCount(1, $transaction->warnings());
            self::assertStringContainsString('does not support transactions', $transaction->warnings()[0]);
        }
        self::assertCount(3, $server->requests());
    }

    #[Test]
    public function a_query_beside_the_transaction_is_noticed(): void
    {
        LinkedStorage::setDefaultDataset($dataset = new RecordingDataset());
        $warnings = [];
        set_error_handler(static function (int $level, string $message) use (&$warnings): bool {
            $warnings[] = $message;

            return true;
        });
        try {
            $transaction = LinkedStorage::transaction(static function (Transaction $transaction) use ($dataset): Transaction {
                Person::create(['name' => 'Moa'])->exec($transaction);
                self::assertSame([], $transaction->warnings());
                Person::create(['name' => 'Moa'])->exec($dataset);
                self::assertSame([], $transaction->warnings());
                Person::create(['name' => 'Jinx'])->exec();
                Person::create(['name' => 'Quinn'])->exec();

                return $transaction;
            });
            Person::create(['name' => 'Moa'])->exec();
        } finally {
            restore_error_handler();
        }

        self::assertSame($warnings, $transaction->warnings());
        self::assertCount(1, $warnings);
        self::assertStringContainsString('on Person ran outside the transaction', $warnings[0]);
    }

    #[Test]
    public function an_unknown_commit_after_another_store_has_committed_is_a_failure(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RecordingDataset());
        LinkedStorage::setDatasetForShapes(new RemoteDataset($server->url()), [Metric::class]);
        $server->answer(self::PING, self::BEGUN, self::MADE, 'closed');
        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        @Metric::create(['count' => 1])->exec($transaction);
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (QueryException $error) {
            self::assertStringContainsString("it is not known whether it was in RemoteDataset {$server->url()}", $error->getMessage());
            self::assertTrue($error->outcomeUnknown);
        }
        self::assertSame(TransactionState::Failed, $transaction->state());
    }

    #[Test]
    public function what_a_store_without_transactions_has_written_is_not_called_undone(): void
    {
        LinkedStorage::setDefaultDataset(new RemoteDataset(($server = new Server())->url()));
        $server->answer(['status' => 200, 'body' => '{"ok":true}'], self::MADE, ['status' => 400, 'body' => '{"error":"no"}']);
        $transaction = LinkedStorage::begin();
        @Person::create(['name' => 'Moa'])->exec($transaction);
        try {
            Person::create(['name' => 'Jinx'])->exec($transaction);
            self::fail('It was carried out.');
        } catch (RemoteDatasetException) {
        }
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (TransactionEndedException $error) {
            self::assertStringContainsString("what it wrote to RemoteDataset {$server->url()} stays", $error->getMessage());
            self::assertStringNotContainsString('rolled back', $error->getMessage());
        }
    }

    /** @return iterable<string, array{array{status: int, body: string}|'closed'|'closed-in-headers'}> */
    public static function lostCommits(): iterable
    {
        yield 'no answer' => ['closed'];
        yield 'a gateway that waited too long' => [['status' => 504, 'body' => 'Gateway Timeout']];
        yield 'a server that waited too long' => [['status' => 408, 'body' => '{"error":"Request Timeout"}']];
        yield 'a gateway of another kind' => [['status' => 524, 'body' => '{"error":"A timeout occurred"}']];
        yield 'an answer that ends in its headers' => ['closed-in-headers'];
        yield 'an answer without a body' => [['status' => 200, 'body' => '']];
        yield 'a failure that is not of the data server' => [['status' => 503, 'body' => '<html>']];
        yield 'something that is no answer' => [['status' => 200, 'body' => '<html>']];
    }

    /** @param array{status: int, body: string}|'closed'|'closed-in-headers' $answer */
    #[Test]
    #[DataProvider('lostCommits')]
    public function a_commit_without_an_answer_is_not_called_rolled_back(array|string $answer): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        $server->answer(self::PING, self::BEGUN, self::MADE, $answer);
        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (RemoteDatasetException $error) {
            self::assertTrue($error->outcomeUnknown);
        }

        self::assertSame(TransactionState::Unknown, $transaction->state());
        self::assertSame(['ping', 'beginTransaction', 'createQuery', 'commit', 'rollback'], array_map(static fn(array $request) => basename($request['path']), $server->requests()));
        // So that a `catch` can always roll back.
        $transaction->rollback();
        self::assertSame(TransactionState::Unknown, $transaction->state());
        $this->expectException(TransactionEndedException::class);
        $this->expectExceptionMessage('not known whether it was committed');
        $transaction->commit();
    }

    #[Test]
    public function what_a_dataset_without_transactions_keeps_is_not_rolled_back(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        $server->answer(['status' => 200, 'body' => '{"ok":true}'], ['status' => 200, 'body' => '[]'], ['status' => 400, 'body' => '{"error":"no"}'], self::MADE);
        $transaction = LinkedStorage::begin();
        @Person::select(fn($p) => $p->name)->exec($transaction);
        $transaction->rollback();
        self::assertSame(TransactionState::RolledBack, $transaction->state());

        $transaction = LinkedStorage::begin();
        try {
            Person::create(['name' => 'Moa'])->exec($transaction);
        } catch (RemoteDatasetException) {
        }
        self::assertSame(TransactionState::RolledBack, $transaction->state());

        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        $transaction->rollback();
        $transaction->rollback();
        self::assertSame(TransactionState::Failed, $transaction->state());
        $this->expectException(TransactionEndedException::class);
        $this->expectExceptionMessage('ended without a commit, and what it wrote to');
        $transaction->commit();
    }

    /** @return iterable<string, array{\Closure(): Query, \Closure(): Query}> */
    public static function invalid(): iterable
    {
        $good = static fn() => Person::create(['name' => 'Moa']);
        yield 'a value of another type' => [$good, static fn() => Person::create(['name' => 7])];
        yield 'a property that is not there' => [$good, static fn() => Person::update(['nmae' => 'Moa'])->for('urn:a')];
        yield 'an upsert without a node' => [$good, static fn() => Person::upsert(['name' => 'Moa'])];
        yield 'a delete without a node' => [$good, static fn() => Person::delete([])];
    }

    /**
     * @param \Closure(): Query $good
     * @param \Closure(): Query $bad
     */
    #[Test]
    #[DataProvider('invalid')]
    public function a_query_that_is_not_valid_ends_it(\Closure $good, \Closure $bad): void
    {
        LinkedStorage::setDefaultDataset($dataset = new RecordingDataset('{"id":"urn:a"}'));
        $transaction = LinkedStorage::begin();
        $good()->exec($transaction);
        try {
            $bad()->exec($transaction);
            self::fail('It was sent.');
        } catch (LinkedException) {
        }
        self::assertSame(TransactionState::RolledBack, $transaction->state());
        self::assertCount(1, $dataset->sent);
        self::assertSame(['begin t1', 'rollback t1'], $dataset->transactions);
        try {
            LinkedStorage::transaction(static function (Transaction $transaction) use ($good, $bad): void {
                $good()->exec($transaction);
                try {
                    $bad()->exec($transaction);
                } catch (LinkedException) {
                }
            });
            self::fail('It was committed.');
        } catch (TransactionEndedException $error) {
            self::assertFalse($error->outcomeUnknown);
        }
        $this->expectException(TransactionEndedException::class);
        $transaction->commit();
    }

    /** @return iterable<string, array{array{status: int, body: string}, bool}> */
    public static function failedWrites(): iterable
    {
        yield 'the server is busy' => [['status' => 503, 'body' => '{"error":"busy"}'], false];
        yield 'something before it is' => [['status' => 503, 'body' => 'busy'], true];
        yield 'JSON of something else' => [['status' => 503, 'body' => '{"message":"busy"}'], true];
        yield 'a code and no words' => [['status' => 500, 'body' => '{"code":"x"}'], true];
        yield 'a gateway, in the words of the server' => [['status' => 504, 'body' => '{"error":"late"}'], true];
        yield 'a refusal' => [['status' => 409, 'body' => 'no'], false];
    }

    /** @param array{status: int, body: string} $answer */
    #[Test]
    #[DataProvider('failedWrites')]
    public function a_write_that_failed_says_whether_it_may_be_done(array $answer, bool $isUnknown): void
    {
        $server = new Server();
        $dataset = new RemoteDataset($server->url());
        $server->answer($answer, $answer, ['status' => 200, 'body' => '{"ok":true}'], $answer);
        foreach ([Person::create(['name' => 'Moa']), DraftGraph::delete('urn:g')] as $write) {
            try {
                $write->exec($dataset);
                self::fail('It was done.');
            } catch (RemoteDatasetException $error) {
                self::assertSame([$isUnknown, $isUnknown], [$error->outcomeUnknown, str_contains($error->getMessage(), 'may have been carried out')], $error->getMessage());
            }
        }

        // The same from a function that keeps the error to itself, in a store without transactions.
        LinkedStorage::setDefaultDataset($dataset);
        try {
            @LinkedStorage::transaction(static function (Transaction $transaction): void {
                try {
                    Person::create(['name' => 'Moa'])->exec($transaction);
                } catch (RemoteDatasetException) {
                }
            });
            self::fail('It was committed.');
        } catch (TransactionEndedException $error) {
            self::assertSame($isUnknown, $error->outcomeUnknown);
        }
    }

    #[Test]
    public function a_commit_is_answered_with_null(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        foreach (['true', '{"error":"gone"}', '"t-1"', ''] as $answer) {
            $server->answer(self::PING, self::BEGUN, self::MADE, ['status' => 200, 'body' => $answer]);
            LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
            $transaction = LinkedStorage::begin();
            Person::create(['name' => 'Moa'])->exec($transaction);
            try {
                $transaction->commit();
                self::fail('It was committed.');
            } catch (RemoteDatasetException $error) {
                self::assertTrue($error->outcomeUnknown);
            }
            self::assertSame(TransactionState::Unknown, $transaction->state());
        }
    }

    #[Test]
    public function a_transaction_inside_another_is_independent_with_a_warning(): void
    {
        LinkedStorage::setDefaultDataset($dataset = new RecordingDataset());
        $warnings = [];
        set_error_handler(static function (int $level, string $message) use (&$warnings): bool {
            $warnings[] = $message;

            return true;
        });
        try {
            LinkedStorage::transaction(static function (Transaction $outer): void {
                Person::create(['name' => 'Moa'])->exec($outer);
                LinkedStorage::transaction(static fn(Transaction $inner) => Person::create(['name' => 'Quinn'])->exec($inner));
                $outer->rollback();
            });
        } finally {
            restore_error_handler();
        }

        self::assertSame(['begin t1', 'begin t2', 'commit t2', 'rollback t1'], $dataset->transactions);
        self::assertCount(1, $warnings);
        self::assertStringContainsString('The two are independent', $warnings[0]);
    }

    #[Test]
    public function a_commit_that_is_refused_is_rolled_back(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        $server->answer(self::PING, self::BEGUN, self::MADE, ['status' => 409, 'body' => '{"error":"gone"}'], self::DONE);
        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (RemoteDatasetException $error) {
            self::assertSame([false, 'gone'], [$error->outcomeUnknown, $error->detail]);
        }

        self::assertSame(TransactionState::RolledBack, $transaction->state());
        self::assertSame('rollback', basename($server->requests()[4]['path']));
    }

    #[Test]
    public function of_a_write_without_an_answer_the_outcome_is_unknown(): void
    {
        $server = new Server();
        $server->answer('closed', 'closed');
        $write = Person::create(['name' => 'Moa']);
        $read = Person::select(fn($p) => $p->name);
        foreach ([[$server->url(), $write, true], [$server->url(), $read, false], [Server::closed(), $write, false]] as [$url, $query, $isUnknown]) {
            try {
                $query->exec(new RemoteDataset($url));
                self::fail('There was an answer.');
            } catch (RemoteDatasetUnreachableException $error) {
                self::assertSame($isUnknown, $error->outcomeUnknown, $error->getMessage());
                self::assertSame($isUnknown, str_contains($error->getMessage(), 'may have been carried out'));
            }
        }
    }

    #[Test]
    public function a_query_in_a_fiber_that_is_dropped_is_not_committed_without(): void
    {
        LinkedStorage::setDefaultDataset($dataset = new Suspending());
        $transaction = LinkedStorage::begin();
        $fiber = new \Fiber(static fn() => Person::create(['name' => 'Moa'])->exec($transaction));
        $fiber->start();
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (QueryException $error) {
            self::assertStringContainsString('has no answer yet', $error->getMessage());
        }
        self::assertSame(TransactionState::Open, $transaction->state());

        unset($fiber);
        gc_collect_cycles();
        self::assertSame(TransactionState::RolledBack, $transaction->state());
        self::assertSame(['begin', 'create', 'rollback'], $dataset->calls);
        $this->expectException(TransactionEndedException::class);
        $this->expectExceptionMessage('given up before its answer');
        $transaction->commit();
    }

    #[Test]
    public function a_function_in_a_fiber_that_is_dropped_is_rolled_back(): void
    {
        LinkedStorage::setDefaultDataset($dataset = new Suspending());
        $fiber = new \Fiber(static fn() => LinkedStorage::transaction(static function (Transaction $transaction): void {
            Person::update(['name' => 'Moa'])->forAll()->exec($transaction);
            \Fiber::suspend();
        }));
        $fiber->start();
        unset($fiber);
        gc_collect_cycles();

        self::assertSame(['begin', 'update', 'rollback'], $dataset->calls);
    }

    #[Test]
    public function a_function_that_does_not_wait_for_a_query_is_rolled_back(): void
    {
        LinkedStorage::setDefaultDataset($dataset = new Suspending());
        $fiber = null;
        try {
            LinkedStorage::transaction(static function (Transaction $transaction) use (&$fiber): void {
                $fiber = new \Fiber(static fn() => Person::create(['name' => 'Moa'])->exec($transaction));
                $fiber->start();
            });
            self::fail('It was committed.');
        } catch (QueryException $error) {
            self::assertStringContainsString('has no answer yet', $error->getMessage());
        }
        self::assertSame(['begin', 'create', 'rollback'], $dataset->calls);
    }

    #[Test]
    public function a_commit_that_is_given_up_is_unknown(): void
    {
        LinkedStorage::setDefaultDataset(new Suspending(waitsForCommit: true));
        $transaction = LinkedStorage::begin();
        Person::update(['name' => 'Moa'])->forAll()->exec($transaction);
        $fiber = new \Fiber($transaction->commit(...));
        $fiber->start();
        unset($fiber);
        gc_collect_cycles();
        self::assertSame(TransactionState::Unknown, $transaction->state());
    }

    #[Test]
    public function a_commit_with_a_client_that_is_cancelled_is_unknown(): void
    {
        $factory = new Psr17Factory();
        $client = $this->createStub(ClientInterface::class);
        $client->method('sendRequest')->willReturnCallback(static fn(RequestInterface $request) => match (basename($request->getUri()->getPath())) {
            'ping' => $factory->createResponse()->withBody($factory->createStream(self::PING['body'])),
            'beginTransaction' => $factory->createResponse()->withBody($factory->createStream(self::BEGUN['body'])),
            'createQuery' => $factory->createResponse()->withBody($factory->createStream(self::MADE['body'])),
            default => throw new \Exception('The operation was cancelled'),
        });
        LinkedStorage::setDefaultDataset(new RemoteDataset('https://data.example.org', transport: new Psr18Transport($client, $factory, $factory)));
        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (RemoteDatasetException $error) {
            self::assertStringContainsString('cancelled', $error->getMessage());
        }
        self::assertSame(TransactionState::Unknown, $transaction->state());
    }

    #[Test]
    public function a_rollback_that_did_not_arrive_is_not_called_done(): void
    {
        $server = new Server();
        LinkedStorage::setDefaultDataset(new RemoteDataset($server->url()));
        $server->answer(self::PING, self::BEGUN, self::MADE, 'closed');
        $transaction = LinkedStorage::begin();
        Person::create(['name' => 'Moa'])->exec($transaction);
        @$transaction->rollback();

        self::assertCount(1, $transaction->warnings());
        try {
            $transaction->commit();
            self::fail('It was committed.');
        } catch (TransactionEndedException $error) {
            self::assertStringContainsString("RemoteDataset {$server->url()} did not confirm the rollback", $error->getMessage());
            self::assertStringNotContainsString('was rolled back', $error->getMessage());
        }
    }

    /**
     * As Laravel runs a program.
     *
     * @template T
     *
     * @param \Closure(): T $run
     *
     * @return T
     */
    private static function withExceptions(\Closure $run): mixed
    {
        set_error_handler(static fn(int $level, string $message, string $file, int $line) => throw new \ErrorException($message, 0, $level, $file, $line));
        try {
            return $run();
        } finally {
            restore_error_handler();
        }
    }
}

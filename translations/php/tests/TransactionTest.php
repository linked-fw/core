<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Exception\QueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Exception\TransactionEndedException;
use Linked\LinkedStorage;
use Linked\RemoteDataset;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Http\Server;
use Linked\Transaction;
use Linked\TransactionState;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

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
        self::assertSame(['ping', 'beginTransaction', 'createQuery', 'commit'], array_map(static fn(array $request) => basename($request['path']), $server->requests()));
        $this->expectException(TransactionEndedException::class);
        $this->expectExceptionMessage('not known whether it was committed');
        $transaction->rollback();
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

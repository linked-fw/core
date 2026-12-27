<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\QueryFeature;
use Linked\TransactionDataset;

/** A store with a client that lets other fibers run while it waits for the answer to a create. */
final class Suspending implements TransactionDataset
{
    /** @var list<string> */
    public array $calls = [];

    public function __construct(private readonly bool $waitsForCommit = false) {}

    public function init(): void {}

    public function supports(): array
    {
        return [QueryFeature::Transactions];
    }

    public function readQuery(Query $query): mixed
    {
        return [];
    }

    public function createQuery(Create $query): mixed
    {
        $this->calls[] = 'create';
        \Fiber::suspend();

        return ['id' => 'urn:a'];
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        $this->calls[] = 'update';

        return ['updated' => [], 'count' => 0];
    }

    public function deleteQuery(Delete $query): mixed
    {
        return ['deleted' => [], 'count' => 0];
    }

    public function graphQuery(Query $query): mixed
    {
        return null;
    }

    public function beginTransaction(): string
    {
        $this->calls[] = 'begin';

        return 't-1';
    }

    public function commit(string $transaction): void
    {
        $this->calls[] = 'commit';
        if ($this->waitsForCommit) {
            \Fiber::suspend();
        }
    }

    public function rollback(string $transaction): void
    {
        $this->calls[] = 'rollback';
    }
}

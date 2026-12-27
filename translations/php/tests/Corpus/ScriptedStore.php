<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Dataset;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\QueryFeature;
use PHPUnit\Framework\Assert;

/**
 * A store that expects certain queries, in order, and gives the answer that the contract has for each.
 *
 * @phpstan-type Exchange array{wire: string, answer?: mixed, fails?: string}
 */
final class ScriptedStore implements Dataset
{
    /** @var list<Exchange> */
    private array $script = [];

    /** @param list<Exchange> $exchanges what comes next */
    public function expect(array $exchanges): void
    {
        $this->script = $exchanges;
    }

    public function supports(): array
    {
        return QueryFeature::cases();
    }

    public function readQuery(Query $query): mixed
    {
        return $this->answer($query);
    }

    public function createQuery(Create $query): mixed
    {
        return $this->answer($query);
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        return $this->answer($query);
    }

    public function deleteQuery(Delete $query): mixed
    {
        return $this->answer($query);
    }

    private function answer(Query $query): mixed
    {
        $next = array_shift($this->script);
        Assert::assertSame($next['wire'] ?? '(nothing more)', $query->toJson());
        if (isset($next['fails'])) {
            throw new \RuntimeException($next['fails']);
        }

        // What a store says to a write is of no interest to a sync, so it may be anything.
        return \array_key_exists('answer', $next ?? []) ? $next['answer'] : 'ok';
    }

    public function assertDone(): void
    {
        Assert::assertSame([], array_column($this->script, 'wire'), 'Queries that should have been sent and were not.');
    }
}

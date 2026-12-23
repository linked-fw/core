<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Dataset;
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

    public function send(string $query): string
    {
        $next = array_shift($this->script);
        Assert::assertSame($next['wire'] ?? '(nothing more)', $query);
        if (isset($next['fails'])) {
            throw new \RuntimeException($next['fails']);
        }

        // What a store says to a write is of no interest to a sync, so it may be anything.
        return \array_key_exists('answer', $next ?? []) ? json_encode($next['answer'], \JSON_THROW_ON_ERROR) : 'ok';
    }

    public function assertDone(): void
    {
        Assert::assertSame([], array_column($this->script, 'wire'), 'Queries that should have been sent and were not.');
    }
}

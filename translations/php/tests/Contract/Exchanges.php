<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use PHPUnit\Framework\Assert;

/** What the datasets of a test are asked next, and what they answer. */
final class Exchanges
{
    /** @var list<array<string, mixed>> */
    public array $expected = [];

    public function ask(string $store, string $method, ?string $wire = null, ?string $transaction = null): mixed
    {
        $next = array_shift($this->expected) ?? [];
        $sent = array_filter(['store' => $store, 'method' => $method, 'wire' => $wire, 'txId' => $transaction], static fn(?string $value) => $value !== null);
        Assert::assertSame(array_diff_key($next, ['answer' => 0, 'fails' => 0]), $sent);

        return isset($next['fails']) && \is_string($next['fails']) ? throw new \RuntimeException($next['fails']) : $next['answer'] ?? null;
    }
}

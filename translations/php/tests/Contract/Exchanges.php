<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\GraphQueryException;
use Linked\Exception\QueryException;
use Linked\Exception\UnresolvedContextException;
use PHPUnit\Framework\Assert;
use PHPUnit\Framework\AssertionFailedError;

/** What the datasets of a test are asked next, and what they answer. */
final class Exchanges
{
    /** @var list<array<string, mixed>> */
    public array $expected = [];

    /** @var array<string, string> the name that a store was tried with: any, but the same throughout */
    private array $tokens = [];

    /** The first that was asked and not expected; a sync may go on after an exception. */
    public ?AssertionFailedError $failure = null;

    public function ask(string $store, string $method, ?string $wire = null, ?string $transaction = null): mixed
    {
        try {
            return $this->answer($store, $method, $wire, $transaction);
        } catch (AssertionFailedError $failure) {
            throw $this->failure ??= $failure;
        }
    }

    private function answer(string $store, string $method, ?string $wire, ?string $transaction): mixed
    {
        if ($wire !== null && preg_match('~inference(?:-p|P)robe[-/]([a-z0-9]{20})\b~', $wire, $found) === 1) {
            Assert::assertSame($found[1], $this->tokens[$store] ??= $found[1]);
            $wire = str_replace($found[1], '{token}', $wire);
        }
        $next = array_shift($this->expected) ?? [];
        $sent = array_filter(['store' => $store, 'method' => $method, 'wire' => $wire, 'txId' => $transaction], static fn(?string $value) => $value !== null);
        Assert::assertSame(array_diff_key($next, ['answer' => 0, 'fails' => 0, 'outcomeUnknown' => 0, 'unset' => 0]), $sent);

        if (\is_string($next['unset'] ?? null)) {
            throw new UnresolvedContextException($next['unset']);
        }
        $fails = $next['fails'] ?? null;
        if (\is_array($fails) && \is_string($fails['message'] ?? null)) {
            throw \is_string($fails['code'] ?? null) ? new GraphQueryException($fails['message'], $fails['code'], '') : new \RuntimeException($fails['message']);
        }

        if (\is_string($fails) && \array_key_exists('outcomeUnknown', $next)) {
            throw new QueryException($fails, outcomeUnknown: $next['outcomeUnknown'] === true);
        }

        return \is_string($fails) ? throw new \RuntimeException($fails) : $next['answer'] ?? null;
    }
}

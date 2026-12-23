<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Dataset;
use Linked\Exception\LinkedException;
use Linked\Query\FieldSet;
use Linked\Query\Query;
use Linked\Query\QueryContext;
use Linked\Tests\Contract;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * Every case of the contract, written in this library.
 *
 * `cases/` has the queries, `refused/` what must fail, `either-order.php` what core refuses for the order only,
 * `not-expressible.php` what PHP has no way to say. The expected JSON is read from the contract, here and nowhere else.
 *
 * @phpstan-type ContractCase array{id: string, wire?: string, error?: array<string, string>}
 */
final class CorpusTest extends TestCase
{
    protected function tearDown(): void
    {
        QueryContext::clear();
    }

    #[Test]
    public function every_case_is_written_down_once(): void
    {
        $written = array_keys(self::written('cases'));
        $refused = array_keys(self::written('refused'));
        $notExpressible = array_keys(self::notExpressible());
        $expected = array_filter(self::contract(), static fn(array $case) => isset($case['wire']));
        $errors = array_filter(self::contract(), static fn(array $case) => isset($case['error']));

        $all = [...$written, ...$notExpressible];
        sort($all);
        $ids = array_keys($expected);
        sort($ids);
        self::assertSame($ids, $all, 'The cases with JSON are not the ones written in cases/.');

        $eitherOrder = array_keys(self::eitherOrder());
        $refused = [...$refused, ...$eitherOrder];
        sort($refused);
        $ids = array_keys($errors);
        sort($ids);
        self::assertSame($ids, $refused, 'The refused cases are not the ones written in refused/ and either-order.php.');

        fwrite(\STDERR, \sprintf(
            "\nContract, layer dsl: %d cases produce the same JSON, %d are refused, %d refusals are met by taking either order, %d not expressible.\n",
            \count($written),
            \count($refused) - \count($eitherOrder),
            \count($eitherOrder),
            \count($notExpressible),
        ));
        foreach (self::notExpressible() as $id => $reason) {
            fwrite(\STDERR, "  not expressible: {$id}: {$reason}\n");
        }
    }

    /** @param \Closure(): mixed $query */
    #[Test]
    #[DataProvider('queries')]
    public function it_writes_the_same_json(string $id, \Closure $query): void
    {
        self::assertSame(self::contract()[$id]['wire'] ?? null, self::json($query()));
    }

    /** @param \Closure(): mixed $query */
    #[Test]
    #[DataProvider('refusals')]
    public function it_refuses(string $id, \Closure $query): void
    {
        try {
            $json = self::json($query());
        } catch (LinkedException|\TypeError $refusal) {
            self::assertNotSame('', $refusal->getMessage());

            return;
        }
        self::fail(\sprintf('%s was written as %s.', $id, $json));
    }

    /** @param \Closure(): mixed $query */
    #[Test]
    #[DataProvider('eitherOrder')]
    public function a_quantifier_may_come_second(string $sameAs, \Closure $query): void
    {
        self::assertSame(self::contract()[$sameAs]['wire'] ?? null, self::json($query()));
    }

    /** @return iterable<string, array{string, \Closure(): mixed}> */
    public static function queries(): iterable
    {
        foreach (self::written('cases') as $id => $query) {
            yield $id => [$id, $query];
        }
    }

    /** @return iterable<string, array{string, \Closure(): mixed}> */
    public static function refusals(): iterable
    {
        foreach (self::written('refused') as $id => $query) {
            yield $id => [$id, $query];
        }
    }

    /** The JSON of a query, or what a call that sends one has sent. */
    private static function json(mixed $query): string
    {
        if ($query instanceof Query || $query instanceof FieldSet) {
            return $query->toJson();
        }
        if (!$query instanceof \Closure) {
            throw new \UnexpectedValueException('A case gives a query, a field set or a call that sends one; this is ' . get_debug_type($query));
        }
        $dataset = new class implements Dataset {
            public string $sent = '';

            public function send(string $query): string
            {
                $this->sent = $query;

                return match (true) {
                    str_contains($query, '"op":"ask"') => 'true',
                    str_contains($query, '"op":"count"') => '1',
                    default => 'null',
                };
            }
        };
        $query($dataset);

        return $dataset->sent;
    }

    /** @return array<string, \Closure(): mixed> by the id of the case */
    private static function written(string $directory): array
    {
        $cases = [];
        foreach (glob(__DIR__ . '/' . $directory . '/*.php') ?: [] as $file) {
            $queries = require $file;
            \assert(\is_array($queries));
            foreach ($queries as $name => $query) {
                \assert($query instanceof \Closure);
                $cases[basename($file, '.php') . '/' . $name] = $query;
            }
        }

        return $cases;
    }

    /** @return array<string, string> the reason, by the id of the case */
    private static function notExpressible(): array
    {
        /** @var array<string, string> */
        return require __DIR__ . '/not-expressible.php';
    }

    /** @return array<string, array{string, \Closure(): mixed}> the case with the same JSON, and the query, by the id of the case */
    public static function eitherOrder(): array
    {
        /** @var array<string, array{string, \Closure(): mixed}> */
        return require __DIR__ . '/either-order.php';
    }

    /** @return array<string, ContractCase> by id */
    private static function contract(): array
    {
        static $cases = null;
        if ($cases === null) {
            $cases = [];
            foreach (glob(Contract::directory() . '/cases/dsl/*.json') ?: [] as $file) {
                /** @var array{cases: list<ContractCase>} $data */
                $data = Contract::read('cases/dsl/' . basename($file));
                foreach ($data['cases'] as $case) {
                    $cases[$case['id']] = $case;
                }
            }
        }

        /** @var array<string, ContractCase> $cases */
        return $cases;
    }
}

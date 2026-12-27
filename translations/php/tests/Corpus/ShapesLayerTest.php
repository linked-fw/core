<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Exception\LinkedException;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\NodeDescription;
use Linked\Shacl;
use Linked\Shacl\ShapeData;
use Linked\Shacl\ShapeHash;
use Linked\Shacl\SyncTask;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * Every case of the contract about shapes themselves, written in this library: `shapes/<feature>.php`.
 *
 * What a case gives is compared with the contract, or has to fail where the contract has an error.
 *
 * @phpstan-import-type Exchange from ScriptedStore
 *
 * @phpstan-type SyncTaskCase array{exchanges: list<Exchange>, rejects?: string}
 * @phpstan-type ContractCase array{
 *     id: string, result?: mixed, turtle?: string|null, canonical?: string, hash?: string, error?: array<string, string>,
 *     registered?: list<string>, plan?: list<Exchange>, tasks?: list<SyncTaskCase>,
 * }
 */
final class ShapesLayerTest extends TestCase
{
    #[Test]
    public function every_case_is_written_down_once(): void
    {
        $written = array_keys(iterator_to_array(self::written()));
        $expected = array_keys(self::contract());
        sort($written);
        sort($expected);

        self::assertSame($expected, $written);
        fwrite(\STDERR, \sprintf("\nContract, layer shapes: %d cases give the same.\n", \count($written)));
    }

    /** @param \Closure(): mixed $case */
    #[Test]
    #[DataProvider('registry')]
    #[DataProvider('turtle')]
    public function it_gives_the_same(string $id, \Closure $case): void
    {
        $expected = self::contract()[$id];
        if (isset($expected['error'])) {
            $this->expectException(LinkedException::class);
        }
        $result = Shapes::with(self::registered($expected), $case);

        self::assertTrue(\array_key_exists('result', $expected) || \array_key_exists('turtle', $expected));
        self::assertSame($expected['result'] ?? $expected['turtle'] ?? null, self::plain($result));
    }

    /** @param \Closure(): (class-string<Shape>|NodeDescription<Shacl\NodeShape>|array<string, mixed>) $case */
    #[Test]
    #[DataProvider('hashes')]
    public function it_has_the_same_hash(string $id, \Closure $case): void
    {
        $expected = self::contract()[$id];
        Shapes::with(self::registered($expected), static function () use ($case, $expected): void {
            $given = $case();
            if (\is_array($given)) {
                $iri = 'https://example.org/T';
                $data = $given;
                $hash = ShapeHash::ofData($given, $iri);
            } else {
                $iri = ShapeData::of($given)->iri;
                $data = ShapeData::of($given)->complete();
                $hash = ShapeHash::of($given);
            }

            self::assertSame($expected['canonical'] ?? null, ShapeHash::canonical($data, $iri));
            self::assertSame($expected['hash'] ?? null, $hash);
        });
    }

    /** @param \Closure(ScriptedStore): (bool|list<SyncTask>) $case */
    #[Test]
    #[DataProvider('syncs')]
    public function it_sends_the_same(string $id, \Closure $case): void
    {
        $expected = self::contract()[$id];
        $store = new ScriptedStore();
        Shapes::with(self::registered($expected), function () use ($case, $store, $expected): void {
            $tasks = $expected['tasks'] ?? [];
            // To sync one shape is one task, that is run at once.
            $isOne = !isset($expected['plan'][0]) && \count($tasks) === 1;
            $store->expect($isOne ? $tasks[0]['exchanges'] : $expected['plan'] ?? []);
            $isRefused = isset($expected['error']) || $isOne && isset($tasks[0]['rejects']);
            $result = $isRefused ? $this->failure($case, $store) : $case($store);
            $store->assertDone();
            if (\is_bool($result)) {
                self::assertTrue($isOne);
                self::assertSame($result, str_contains(implode('', array_column($tasks[0]['exchanges'], 'wire')), '"op":"create"'));
            }
            if (!\is_array($result)) {
                return;
            }
            self::assertCount(\count($tasks), $result);
            foreach ($tasks as $index => $task) {
                $store->expect($task['exchanges']);
                $run = $result[$index]->run(...);
                isset($task['rejects']) ? $this->failure($run, $store) : $run();
                $store->assertDone();
                self::assertStringContainsString('"' . $result[$index]->shape . '"', $task['exchanges'][0]['wire'] ?? '"' . $result[$index]->shape . '"');
                self::assertSame($result[$index]->isDelete, \count($task['exchanges']) === 1 && !isset($task['rejects']));
            }
        });
    }

    /** What the store throws comes through as it is; the rest is refused with an exception of the library. */
    private function failure(\Closure $run, ScriptedStore $store): null
    {
        try {
            $run($store);
        } catch (LinkedException $refusal) {
            self::assertNotSame('', $refusal->getMessage());

            return null;
        } catch (\RuntimeException $failure) {
            self::assertSame('The store is unavailable.', $failure->getMessage());

            return null;
        }
        self::fail('This should have failed.');
    }

    /**
     * @param ContractCase $case
     *
     * @return list<class-string<Shape>>
     */
    private static function registered(array $case): array
    {
        return isset($case['registered']) ? array_map(Fixtures::named(...), $case['registered']) : Fixtures::SHAPES;
    }

    /** Shapes and properties as their IRIs. */
    private static function plain(mixed $value): mixed
    {
        return match (true) {
            $value instanceof NodeShape, $value instanceof PropertyShape => $value->id,
            \is_array($value) => array_map(self::plain(...), $value),
            default => $value,
        };
    }

    /** @return iterable<string, array{string, \Closure}> */
    public static function registry(): iterable
    {
        return self::written('registry.');
    }

    /** @return iterable<string, array{string, \Closure}> */
    public static function turtle(): iterable
    {
        return self::written('turtle.');
    }

    /** @return iterable<string, array{string, \Closure}> */
    public static function hashes(): iterable
    {
        return self::written('shape-hash.');
    }

    /** @return iterable<string, array{string, \Closure}> */
    public static function syncs(): iterable
    {
        return self::written('shape-sync.');
    }

    /** @return \Generator<string, array{string, \Closure}> */
    private static function written(string $features = ''): \Generator
    {
        foreach (glob(__DIR__ . '/shapes/' . $features . '*.php') ?: [] as $file) {
            /** @var array<string, \Closure> $cases */
            $cases = require $file;
            foreach ($cases as $name => $case) {
                $id = basename($file, '.php') . '/' . $name;
                yield $id => [$id, $case];
            }
        }
    }

    /** @return array<string, ContractCase> by id */
    private static function contract(): array
    {
        /** @var array<string, ContractCase>|null $cases */
        static $cases = null;
        if ($cases === null) {
            $cases = [];
            foreach (glob(Contract::directory() . '/cases/shapes/*.json') ?: [] as $file) {
                /** @var array{cases: list<ContractCase>} $data */
                $data = Contract::read('cases/shapes/' . basename($file));
                foreach ($data['cases'] as $case) {
                    $cases[$case['id']] = $case;
                }
            }
        }

        return $cases;
    }
}

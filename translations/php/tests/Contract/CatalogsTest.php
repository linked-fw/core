<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\LinkedException;
use Linked\LinkedStorage;
use Linked\Meta\NodeShape;
use Linked\Query\Condition;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\FieldSet;
use Linked\Query\LiteralExpression;
use Linked\Query\Query;
use Linked\Query\Select;
use Linked\Query\Update;
use Linked\Result\Row;
use Linked\Shape;
use Linked\ShapeCatalog;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Contract;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * Queries on shapes that are not registered. A step that is `in` a catalog of core is one with a shape of that
 * catalog here: there is no scope, so nothing is active, and nothing is registered in one.
 *
 * @phpstan-type Step array{
 *     in: string|null, do: string, shape?: string, fields?: list<string>, where?: array{path: string, equals: string}, for?: string,
 *     data?: array<string, mixed>, ids?: list<string>, send?: bool, from?: int, limit?: int, wire?: string, value?: mixed,
 *     store?: string, error?: array{message: string}, steps?: list<mixed>,
 * }
 */
final class CatalogsTest extends TestCase
{
    /** What there is none of here: a reader of queries, and a scope to look into or to register in. */
    private const WITHOUT = ['decode', 'active', 'register'];

    /** @var array<string, ShapeCatalog> */
    private array $catalogs = [];

    /** @var list<Select<Shape, list<Row<Shape>>>> the queries of the steps so far */
    private array $selects = [];

    protected function tearDown(): void
    {
        LinkedStorage::reset();
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        foreach (Contract::provide('catalogs') as $id => [$case]) {
            /** @var array{steps?: list<Step>} $case */
            if ($case === [] || array_diff(array_column($case['steps'], 'do'), self::WITHOUT) !== []) {
                yield $id => [$case];
            }
        }
    }

    /** @param array{catalogs?: array<string, list<array<mixed>>>, pinned?: array<string, string>, steps?: list<Step>} $case */
    #[Test]
    #[DataProvider('cases')]
    public function queriesUseTheShapesOfTheirCatalog(array $case): void
    {
        if ($case === []) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        foreach ($case['catalogs'] ?? [] as $name => $shapes) {
            $this->catalogs[$name] = ShapeCatalog::from($shapes, $name);
        }
        Shapes::with(Fixtures::DSL, function () use ($case): void {
            $stores = ['default' => new RecordingDataset()];
            LinkedStorage::setDefaultDataset($stores['default']);
            foreach ($case['pinned'] ?? [] as $shape => $name) {
                $stores[$name] ??= new RecordingDataset();
                LinkedStorage::setDatasetForShapes($stores[$name], Shapes::byIri($shape)->class ?? self::fail());
            }
            $this->steps($case['steps'] ?? [], $stores);
        });
    }

    /**
     * @param list<Step>                      $steps
     * @param array<string, RecordingDataset> $stores
     */
    private function steps(array $steps, array $stores): void
    {
        foreach ($steps as $step) {
            if ($step['do'] === 'nest') {
                /** @var list<Step> $inner */
                $inner = $step['steps'] ?? [];
                $this->steps($inner, $stores);
            } elseif (!\in_array($step['do'], self::WITHOUT, true)) {
                $this->step($step, $stores);
            }
        }
    }

    /**
     * @param Step                            $step
     * @param array<string, RecordingDataset> $stores
     */
    private function step(array $step, array $stores): void
    {
        $what = json_encode($step, \JSON_THROW_ON_ERROR);
        try {
            $result = $this->perform($step, $stores);
        } catch (LinkedException $error) {
            self::assertArrayHasKey('error', $step, $what . $error);

            return;
        }
        self::assertArrayNotHasKey('error', $step, $what);
        if (isset($step['store'])) {
            foreach ($stores as $name => $store) {
                self::assertCount($name === $step['store'] ? 1 : 0, $store->sent, "$name: $what");
                $result = $store->sent[0] ?? $result;
                $store->sent = [];
            }
        }
        $expected = $step['wire'] ?? $step['value'] ?? null;
        self::assertSame($expected, $result instanceof Query ? $result->toJson() : $result, $what);
    }

    /**
     * @param Step                            $step
     * @param array<string, RecordingDataset> $stores
     */
    private function perform(array $step, array $stores): mixed
    {
        $catalog = $step['in'] === null ? null : $this->catalogs[$step['in']];
        $iri = $step['shape'] ?? '';
        $shape = static fn(): NodeShape => $catalog?->get($iri) ?? Shapes::byIri($iri);
        $data = array_map(self::node(...), $step['data'] ?? []);
        $query = match ($step['do']) {
            'shapes' => array_map(static fn(NodeShape $shape) => $shape->id, $catalog?->all() ?? Shapes::all()),
            'shape' => self::properties($catalog === null ? Shapes::tryByIri($iri) : $catalog->tryGet($iri)),
            'select' => $this->selects[] = self::where($step, Select::of($shape())->select(FieldSet::for($shape(), $step['fields'] ?? []))),
            'limit' => $this->selects[] = $this->selects[$step['from'] ?? 0]->limit($step['limit'] ?? 0),
            'count' => self::counted(self::where($step, Select::of($shape()))),
            'create' => Create::of($shape())->set($data),
            'update' => Update::of($shape())->set($data)->for($step['for'] ?? ''),
            'delete' => Delete::of($shape(), ...$step['ids'] ?? []),
            default => self::fail('Unknown step: ' . $step['do']),
        };
        if (($step['send'] ?? false) && $query instanceof Query) {
            $query->exec();
        }

        return $query;
    }

    /** @param Select<Shape, list<Row<Shape>>> $select */
    private static function counted(Select $select): string
    {
        $dataset = new RecordingDataset('3');
        self::assertSame(3, $select->count($dataset));

        return $dataset->sent[0];
    }

    /**
     * @param Step                            $step
     * @param Select<Shape, list<Row<Shape>>> $select
     *
     * @return Select<Shape, list<Row<Shape>>>
     */
    private static function where(array $step, Select $select): Select
    {
        $where = $step['where'] ?? null;

        return $where === null ? $select : $select->where(static function (mixed $node) use ($where): Condition {
            foreach (explode('.', $where['path']) as $label) {
                $node = \is_object($node) ? $node->{$label} : self::fail();
            }

            return $node instanceof LiteralExpression ? $node->equals($where['equals']) : self::fail();
        });
    }

    private static function node(mixed $value): mixed
    {
        return \is_array($value) && array_is_list($value) ? array_map(self::node(...), $value) : $value;
    }

    /** @return array<string, string>|null */
    private static function properties(?NodeShape $shape): ?array
    {
        // As the cases have them: of a label that is there twice, the property of the topmost shape.
        return $shape === null ? null : array_column($shape->propertiesOfLineage(), 'id', 'label');
    }
}

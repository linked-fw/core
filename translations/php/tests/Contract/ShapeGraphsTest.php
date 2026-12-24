<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\GraphQueryException;
use Linked\GraphTargets;
use Linked\LinkedStorage;
use Linked\QueryFeature;
use Linked\Shacl\NodeShape;
use Linked\Shacl\PropertyShape;
use Linked\Shacl\ShapeGraphs;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * The shapes of packages written as whole graphs, to one store and along the routing.
 *
 * @phpstan-type Sent array{store?: string, method: string, wire: string, answer?: mixed, fails?: array{message: string, code?: string}}
 * @phpstan-type Run array{
 *     options: array{packages?: list<string>, force?: bool, orphanScope?: string, prune?: bool, appShapes?: array{graph: string, package?: string}},
 *     exchanges: list<Sent>, result?: array<string, mixed>, error?: array{message: string}, warnings?: list<string>,
 * }
 * @phpstan-type SyncCase array{
 *     registered: list<string>, targets?: array{shapeGraph?: string}, stores: array<string, array{graphQueries?: string}>,
 *     routed?: array{default: string|null, pins: array<string, list<string>>}, runs: list<Run>,
 * }
 */
final class ShapeGraphsTest extends TestCase
{
    private Exchanges $exchanges;

    /** @var list<string> */
    private array $warnings = [];

    protected function setUp(): void
    {
        LinkedStorage::reset();
        $this->exchanges = new Exchanges();
        set_error_handler(function (int $level, string $message): bool {
            $this->warnings[] = $message;

            return true;
        }, \E_USER_WARNING);
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        LinkedStorage::reset();
        GraphTargets::set(null);
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        foreach (Contract::provide('sync') as $id => [$case]) {
            if ($case === [] || $case['sync'] === 'shapes') {
                yield $id => [$case];
            }
        }
    }

    /** @param SyncCase|array{} $case */
    #[Test]
    #[DataProvider('cases')]
    public function it_sends_what_core_sends(array $case): void
    {
        if ($case === []) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        GraphTargets::set(new GraphTargets(shapeGraph: $case['targets']['shapeGraph'] ?? ''));
        $stores = [];
        foreach ($case['stores'] as $name => $store) {
            $without = ($store['graphQueries'] ?? null) === 'missing' ? ['graphQuery'] : [];
            $stores[$name] = RoutedStore::named($name, array_column(QueryFeature::cases(), 'value'), $without, $this->exchanges);
        }
        Shapes::with(array_map(Fixtures::named(...), $case['registered']), function () use ($case, $stores): void {
            LinkedStorage::setDefaultDataset($stores[$case['routed']['default'] ?? ''] ?? null);
            foreach ($case['routed']['pins'] ?? [] as $name => $shapes) {
                LinkedStorage::setDatasetForShapes($stores[$name], ...array_map(self::shape(...), $shapes));
            }
            foreach ($case['runs'] as $run) {
                $this->exchanges->expected = array_map(static fn(array $sent) => ['store' => 'main', ...$sent], $run['exchanges']);
                $this->warnings = [];
                $error = $result = null;
                try {
                    $result = isset($case['routed']) ? self::routed($run['options']) : self::single($run['options'], $stores['main']);
                } catch (\PHPUnit\Framework\Exception $failure) {
                    throw $failure;
                } catch (\Exception $error) {
                }
                self::assertSame([], $this->exchanges->expected, 'Was not sent. ' . $error);
                self::assertSame(isset($run['error']), $error !== null, (string) $error);
                if ($error !== null && str_starts_with($run['error']['message'] ?? '', 'The graph')) {
                    self::assertInstanceOf(GraphQueryException::class, $error);
                }
                self::assertEquals(self::withoutTexts($run['result'] ?? null), $result);
                self::assertCount(\count($run['warnings'] ?? []), $this->warnings, implode("\n", $this->warnings));
            }
        });
    }

    /** @param array{packages?: list<string>, force?: bool, orphanScope?: string, appShapes?: array{graph: string, package?: string}, ...} $options */
    private static function single(array $options, RoutedStore $store): mixed
    {
        return self::plain(ShapeGraphs::sync(
            $store,
            $options['packages'] ?? null,
            $options['appShapes']['graph'] ?? null,
            $options['appShapes']['package'] ?? null,
            $options['force'] ?? false,
            ($options['orphanScope'] ?? 'none') === 'all',
        ));
    }

    /** @param array{packages?: list<string>, force?: bool, orphanScope?: string, prune?: bool, appShapes?: array{graph: string, package?: string}} $options */
    private static function routed(array $options): mixed
    {
        $result = ShapeGraphs::syncRouted(
            $options['packages'] ?? null,
            $options['appShapes']['graph'] ?? null,
            $options['appShapes']['package'] ?? null,
            $options['force'] ?? false,
            ($options['orphanScope'] ?? 'none') === 'all',
            $options['prune'] ?? true,
        );

        return self::withoutTexts(self::plain($result));
    }

    /**
     * Without the words of errors, which are core's own, and with the plain names of the stores.
     *
     * @return array<mixed>|null
     */
    private static function withoutTexts(mixed $result): ?array
    {
        if (!\is_array($result)) {
            return null;
        }
        array_walk_recursive($result, static function (mixed &$value, int|string $key): void {
            $value = $key === 'dataset' && \is_string($value) ? preg_replace('/^Store "(.*)"$/', '$1', $value) : $value;
        });
        if (\is_array($result['failed'] ?? null)) {
            $result['failed'] = array_map(static fn(mixed $failure) => \is_array($failure) ? $failure['dataset'] : null, $result['failed']);
        }

        return $result;
    }

    /** @return class-string<Shape> */
    private static function shape(string $name): string
    {
        return ['NodeShape' => NodeShape::class, 'PropertyShape' => PropertyShape::class][$name] ?? Fixtures::named($name);
    }

    private static function plain(mixed $value): mixed
    {
        return json_decode(json_encode($value, \JSON_THROW_ON_ERROR), true);
    }
}

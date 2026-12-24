<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\GraphQueryException;
use Linked\Graph\OntologyGraph;
use Linked\GraphTargets;
use Linked\LinkedStorage;
use Linked\QueryFeature;
use Linked\Shacl\NodeShape;
use Linked\Shacl\PropertyShape;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * A sync of whole graphs, to one store and along the routing.
 *
 * @phpstan-type Sent array{store?: string, method: string, wire: string, answer?: mixed, fails?: array{message: string, code?: string}}
 * @phpstan-type Options array{packages?: list<string>, force?: bool, orphanScope?: string, prune?: bool, appShapes?: array{graph: string, package?: string}}
 * @phpstan-type Run array{
 *     options: Options,
 *     exchanges: list<Sent>, result?: array<string, mixed>, error?: array{message: string}, warnings?: list<string>,
 * }
 * @phpstan-type SyncCase array{
 *     registered?: list<string>, targets?: array{shapeGraph?: string, ontologyGraph?: string}, stores: array<string, array{graphQueries?: string, dataRoot?: string}>,
 *     ontologies?: list<array{package: string, name: string, namespace: string, files?: array<string, string>, unreadable?: bool}>,
 *     routed?: array{default: string|null, pins: array<string, list<string>>}, runs: list<Run>,
 * }
 */
abstract class SyncTestCase extends TestCase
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
    protected static function casesOf(string $sync): iterable
    {
        foreach (Contract::provide('sync') as $id => [$case]) {
            if ($case === [] || $case['sync'] === $sync) {
                yield $id => [$case];
            }
        }
    }

    /** @return iterable<string, array{array<mixed>}> */
    abstract public static function cases(): iterable;

    /** @param Options $options */
    abstract protected function sync(array $options, RoutedStore $store): \JsonSerializable;

    /** @param Options $options */
    abstract protected function syncRouted(array $options): object;

    /** @param SyncCase $case */
    #[Test]
    #[DataProvider('cases')]
    public function it_sends_what_core_sends(array $case): void
    {
        GraphTargets::set(new GraphTargets($case['targets']['ontologyGraph'] ?? '', $case['targets']['shapeGraph'] ?? ''));
        $stores = [];
        foreach ($case['stores'] as $name => $store) {
            $without = ($store['graphQueries'] ?? null) === 'missing' ? ['graphQuery'] : [];
            $stores[$name] = RoutedStore::named($name, array_column(QueryFeature::cases(), 'value'), $without, $this->exchanges, $store['dataRoot'] ?? null);
        }
        Shapes::with(array_map(Fixtures::named(...), $case['registered'] ?? []), function () use ($case, $stores): void {
            LinkedStorage::setDefaultDataset($stores[$case['routed']['default'] ?? ''] ?? null);
            foreach ($case['routed']['pins'] ?? [] as $name => $shapes) {
                LinkedStorage::setDatasetForShapes($stores[$name], array_map(self::shape(...), $shapes));
            }
            foreach ($case['runs'] as $run) {
                $this->exchanges->expected = array_map(static fn(array $sent) => ['store' => 'main', ...$sent], $run['exchanges']);
                $this->warnings = [];
                $error = $result = null;
                try {
                    $result = isset($case['routed']) ? self::withoutTexts(self::plain($this->syncRouted($run['options']))) : self::plain($this->sync($run['options'], $stores['main']));
                } catch (\PHPUnit\Framework\Exception $failure) {
                    throw $failure;
                } catch (\Exception $error) {
                }
                $this->exchanges->failure === null ?: throw $this->exchanges->failure;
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
        return ['NodeShape' => NodeShape::class, 'PropertyShape' => PropertyShape::class, 'OntologyGraph' => OntologyGraph::class][$name] ?? Fixtures::named($name);
    }

    private static function plain(mixed $value): mixed
    {
        return json_decode(json_encode($value, \JSON_THROW_ON_ERROR), true);
    }
}

<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Dispatch;
use Linked\GraphDataset;
use Linked\LinkedStorage;
use Linked\Meta;
use Linked\Warnings;

/**
 * A sync of the graphs of packages to each dataset that should have them.
 *
 * @internal
 *
 * @template Result of object
 *
 * @phpstan-type PackageGraph array{dataset: string, package: string, graph: string}
 */
final class Routed
{
    /** @var list<array{dataset: string, result: Result}> */
    public array $targets = [];

    /** @var list<PackageGraph> */
    public array $pruned = [];

    /** @var list<PackageGraph> */
    public array $leftovers = [];

    /** @var list<array{dataset: string, error: \Exception}> */
    public array $failed = [];

    /** @var array<array-key, Dataset> those that did not fail */
    private array $datasets = [];

    /** @var array<string, list<Dataset>> by package */
    private readonly array $goesTo;

    /**
     * Without a default dataset nothing goes anywhere.
     *
     * @param array<string, list<Dataset>>                   $goesTo by package
     * @param \Closure(Dataset, list<string>): (Result|null) $sync   with the packages that go to the dataset; null when nothing does
     */
    public function __construct(array $goesTo, \Closure $sync)
    {
        $this->goesTo = LinkedStorage::isInitialised() ? $goesTo : [];
        foreach (LinkedStorage::getDatasets() as $id => $dataset) {
            try {
                $result = !LinkedStorage::isInitialised() ? null
                    : $sync($dataset, array_keys(array_filter($goesTo, static fn(array $datasets) => \in_array($dataset, $datasets, true))));
                if ($result !== null) {
                    $this->targets[] = ['dataset' => Dispatch::nameOf($dataset), 'result' => $result];
                }
                $this->datasets[$id] = $dataset;
            } catch (\Exception $error) {
                $this->failed[] = ['dataset' => Dispatch::nameOf($dataset), 'error' => $error];
            }
        }
    }

    /**
     * Drops the graphs of packages that no longer go to the default dataset, and tells of those elsewhere.
     *
     * @param class-string<OntologyGraph>|class-string<ShapesGraph> $shape
     * @param list<string>|null                                     $packages only these
     */
    public function cleanUp(string $shape, ?array $packages): void
    {
        foreach ($this->datasets as $dataset) {
            if (!$dataset instanceof GraphDataset) {
                continue;
            }
            try {
                foreach (Records::of($shape, $dataset) as $graph => $record) {
                    $package = $record['package'] ?? '';
                    if (!isset($this->goesTo[$package]) || $record['packageHashes'] !== [] || $graph !== $shape::iriFor($package)
                        || $packages !== null && !\in_array($package, $packages, true) || \in_array($dataset, $this->goesTo[$package], true)) {
                        continue;
                    }
                    $found = ['dataset' => Dispatch::nameOf($dataset), 'package' => $package, 'graph' => $graph];
                    if ($dataset === LinkedStorage::getDefaultDataset()) {
                        $shape::delete($graph)->exec($dataset);
                        $this->pruned[] = $found;
                    } else {
                        $this->leftovers[] = $found;
                    }
                }
            } catch (\Exception $error) {
                if (!Records::isUnsupported($error)) {
                    $this->failed[] = ['dataset' => Dispatch::nameOf($dataset), 'error' => $error];
                }
            }
        }
        if ($this->leftovers !== []) {
            Warnings::say(\sprintf(
                'These graphs are in a dataset to which their packages no longer go: %s. They stay, for another program may use them there. When none does, drop them: %s::delete($graph)->exec($dataset).',
                implode('; ', array_map(static fn(array $found) => \sprintf('<%s> (%s) in %s', $found['graph'], $found['package'], $found['dataset']), $this->leftovers)),
                (new \ReflectionClass($shape))->getShortName(),
            ));
        }
    }

    /**
     * Where the nodes of these shapes are.
     *
     * @param array<Meta\NodeShape> $shapes
     *
     * @return list<Dataset>
     */
    public static function datasetsOf(array $shapes): array
    {
        $datasets = [];
        foreach ($shapes as $shape) {
            $datasets[] = $shape->class === null ? null : LinkedStorage::getDatasetForShapeClass($shape->class);
        }

        return array_values(array_filter($datasets));
    }
}

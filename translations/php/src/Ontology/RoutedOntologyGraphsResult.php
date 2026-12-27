<?php

declare(strict_types=1);

namespace Linked\Ontology;

/**
 * What {@see OntologyGraphs::syncRouted()} did. It returns also when a dataset failed: look at `$failed`.
 *
 * @phpstan-type PackageGraph array{dataset: string, package: string, graph: string}
 */
final readonly class RoutedOntologyGraphsResult
{
    /** @internal */
    public function __construct(
        /** @var list<array{dataset: string, result: OntologyGraphsResult}> each dataset that was synced, in the order of the routing */
        public array $targets,
        /** @var list<PackageGraph> graphs dropped from the default dataset: their packages go elsewhere now */
        public array $pruned,
        /** @var list<PackageGraph> the same in other datasets, where they stay: another program may use them */
        public array $leftovers,
        /** @var list<array{dataset: string, error: \Exception}> the datasets that failed; the others went on */
        public array $failed,
    ) {}
}

<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Dataset;
use Linked\Dispatch;
use Linked\Exception\GraphQueryException;
use Linked\Exception\ShapeException;
use Linked\Graph\Content;
use Linked\Graph\OntologyGraph;
use Linked\Graph\OntologySync;
use Linked\Graph\Records;
use Linked\Graph\Routed;
use Linked\GraphDataset;
use Linked\GraphTargets;
use Linked\LinkedStorage;
use Linked\Meta\NodeShape;
use Linked\Package;
use Linked\PackageRegistry;
use Linked\Shacl\ShapeGraphs;
use Linked\Shapes;
use Linked\Text\Turtle;
use Linked\Warnings;

/**
 * Writes the Turtle files of the registered ontologies to a store, each package as a whole graph.
 *
 *     OntologyGraphs::sync();
 *
 * With them a store knows which classes are under others, so that a query for a class finds the nodes of those too. With
 * each graph goes a hash of its text, and one that has not changed is not written again. {@see GraphTargets} says which
 * graphs those are.
 *
 * It covers the ontologies that name files, `#[Ontology(data: ['../data/shop.ttl'])]`, and are registered at that moment.
 * {@see ShapeGraphs} does the same for shapes. It needs the Turtle parser `pietercolpaert/hardf`.
 *
 * @phpstan-import-type Record from Records
 */
final class OntologyGraphs
{
    /** The classes of the nodes that are terms of an ontology. */
    private const OF_TERMS = [
        Rdfs::Class_->value, Owl::NS . 'Class', Owl::NS . 'Restriction', Rdf::Property->value,
        Owl::ObjectProperty->value, Owl::DatatypeProperty->value, Owl::NS . 'AnnotationProperty',
    ];

    /**
     * @param array<string, PackageData|null> $data     by package, sorted; null for one that cannot be read
     * @param list<string>|null               $packages
     */
    private function __construct(
        private readonly ?Dataset $dataset,
        private readonly array $data,
        private readonly ?array $packages,
        private readonly bool $force,
        private readonly bool $dropOrphans,
    ) {}

    /**
     * Writes the ontologies that changed to one dataset.
     *
     * An ontology that cannot be read is left as the store has it, with a warning. Before the first write to a dataset it is
     * tried what the store infers from, with two small graphs that are removed again.
     *
     * @param Dataset|null      $dataset     the default one when it is left out
     * @param list<string>|null $packages    only these. One graph for all packages has them all whatever this says.
     * @param bool              $force       write them whatever the hash says
     * @param bool              $dropOrphans also drop the graphs of packages that are not registered in this program. Only for one
     *                                       that registers every package the store should have; does nothing with `packages`.
     */
    public static function sync(?Dataset $dataset = null, ?array $packages = null, bool $force = false, bool $dropOrphans = false): OntologyGraphsResult
    {
        self::check($packages, $dropOrphans);

        return (new self($dataset, PackageData::ofAll(), $packages, $force, $dropOrphans))->run();
    }

    /**
     * Writes the ontologies that changed to every dataset that should have them, by the routing of
     * {@see LinkedStorage}: those of a package go where the nodes of its shapes are, where there are nodes of its
     * classes, and where terms of ontologies themselves are kept, else to the default dataset. Without a default dataset
     * there are none.
     *
     * A dataset that fails does not stop the others: it is in `$failed` of the result.
     *
     * @param list<string>|null $packages as for {@see sync()}, like the others
     * @param bool              $prune    whether to drop, in the default dataset, the graph of a package that no longer goes there
     */
    public static function syncRouted(?array $packages = null, bool $force = false, bool $dropOrphans = false, bool $prune = true): RoutedOntologyGraphsResult
    {
        self::check($packages, $dropOrphans);
        $data = PackageData::ofAll();
        $routed = new Routed(
            self::routes(array_keys($data)),
            static fn(Dataset $dataset, array $members) => $members === []
                ? null
                : (new self($dataset, array_intersect_key($data, array_flip($members)), $packages, $force, $dropOrphans))->run(),
        );
        if ($prune && GraphTargets::get()->ontologyGraph === GraphTargets::PACKAGE) {
            $routed->cleanUp(OntologyGraph::class, $packages);
        }

        return new RoutedOntologyGraphsResult($routed->targets, $routed->pruned, $routed->leftovers, $routed->failed);
    }

    /** @param list<string>|null $packages */
    private static function check(?array $packages, bool $dropOrphans): void
    {
        if (GraphTargets::get()->ontologyGraph === GraphTargets::DEFAULT) {
            throw new ShapeException('Ontologies are to go to the default graph (GraphTargets), and no query can replace only them there. Give each package a graph, which is what happens when nothing is said, or name one graph for all.');
        }
        if ($dropOrphans && $packages === null && array_filter(self::registered(), static fn(string $package) => $package !== PackageRegistry::core()->name) === []) {
            throw new ShapeException('Only the ontology that Linked brings itself is registered, so this would drop those of every other package in the store. Register yours first: Package::register(…)->registerOntologies([…]).');
        }
    }

    /** @return list<string> the packages with ontologies, also those without files */
    private static function registered(): array
    {
        return array_values(array_unique(array_map(static fn(Registration $one) => $one->packageName, Package::getRegisteredOntologies())));
    }

    /**
     * @param list<string> $packages
     *
     * @return array<string, list<Dataset>>
     */
    private static function routes(array $packages): array
    {
        $all = Shapes::all();
        $ofTerms = Routed::datasetsOf(array_filter($all, static fn(NodeShape $shape) => \in_array($shape->targetClass, self::OF_TERMS, true)));
        if ($ofTerms === []) {
            $ofTerms = array_filter([LinkedStorage::getDefaultDataset()]);
        }
        $goesTo = [];
        foreach ($packages as $package) {
            $namespaces = [];
            foreach (Package::getRegisteredOntologies() as $ontology) {
                if ($ontology->packageName === $package && $ontology->files !== []) {
                    $namespaces[] = $ontology->namespace;
                }
            }
            $describing = array_filter($all, static fn(NodeShape $shape) => array_filter($namespaces, static fn(string $namespace) => str_starts_with($shape->targetClass ?? '', $namespace)) !== []);
            $goesTo[$package] = [...Routed::datasetsOf(Shapes::ofPackage($package)), ...Routed::datasetsOf($describing), ...$ofTerms];
        }

        return $goesTo;
    }

    private function run(): OntologyGraphsResult
    {
        $target = GraphTargets::get()->ontologyGraph;
        if ($this->dataset !== null && !$this->dataset instanceof GraphDataset) {
            throw $this->unsupported($target);
        }
        $records = Records::of(OntologyGraph::class, $this->dataset);
        $this->warn($target, $records);

        return $target === GraphTargets::PACKAGE ? $this->toGraphsOfPackages($records) : $this->toSharedGraph($target, $records);
    }

    /** @param array<string, Record> $records */
    private function toGraphsOfPackages(array $records): OntologyGraphsResult
    {
        $data = $this->asked($this->data);
        $changed = array_filter($data, fn(?PackageData $of, string $package) => $of !== null
            && ($this->force || ($records[OntologyGraph::iriFor($package)]['contentHash'] ?? null) !== $of->hash), \ARRAY_FILTER_USE_BOTH);
        if ($changed !== []) {
            $this->probe(GraphTargets::PACKAGE);
        }
        foreach ($changed as $package => $of) {
            $graph = OntologyGraph::iriFor($package);
            Records::write(OntologyGraph::class, $graph, isset($records[$graph]), ['package' => $package], ['sources' => $of->sources], Content::nTriples(Turtle::toNTriples($of->triples)), $of->hash, $this->dataset);
        }
        $pruned = [];
        foreach ($this->dropOrphans && $this->packages === null ? $records : [] as $graph => $record) {
            $package = $record['package'] ?? '';
            if ($package !== '' && $record['packageHashes'] === [] && !\in_array($package, self::registered(), true)) {
                OntologyGraph::delete($graph)->exec($this->dataset);
                $pruned[$package] = true;
            }
        }
        ksort($pruned, \SORT_STRING);

        return new OntologyGraphsResult(GraphTargets::PACKAGE, array_keys($changed), array_keys(array_diff_key($data, $changed)), array_keys($pruned));
    }

    /** @param array<string, Record> $records */
    private function toSharedGraph(string $graph, array $records): OntologyGraphsResult
    {
        $packages = array_keys($this->data);
        $reported = array_keys($this->asked($this->data));
        $data = array_filter($this->data);
        if (\count($data) < \count($this->data)) {
            Warnings::say(\sprintf('The graph <%s> of all ontologies is not written: without those of %s it would lose their terms.', $graph, implode(', ', array_diff($packages, array_keys($data)))));

            return new OntologyGraphsResult($graph, skipped: $reported);
        }
        $lines = array_map(static fn(string $package, PackageData $of) => $package . ' ' . $of->hash, $packages, $data);
        $hash = hash('sha256', "linked-ontology-shared/1\n" . implode("\n", $lines));
        if (!$this->force && ($records[$graph]['contentHash'] ?? null) === $hash) {
            return new OntologyGraphsResult($graph, skipped: $reported);
        }
        $this->probe($graph);
        $sources = [];
        foreach ($data as $package => $of) {
            array_push($sources, ...array_map(static fn(string $source) => $package . '/' . $source, $of->sources));
        }
        $text = Turtle::toNTriples(array_merge(...array_map(static fn(PackageData $of) => $of->triples, array_values($data))));
        Records::write(OntologyGraph::class, $graph, isset($records[$graph]), [], ['sources' => $sources, 'packageHashes' => $lines], Content::nTriples($text), $hash, $this->dataset);

        return new OntologyGraphsResult($graph, $reported, pruned: Records::gone($records[$graph] ?? null, $packages));
    }

    /**
     * @template T
     *
     * @param array<string, T> $byPackage
     *
     * @return array<string, T> those of the packages that were asked for
     */
    private function asked(array $byPackage): array
    {
        return $this->packages === null ? $byPackage : array_intersect_key($byPackage, array_flip($this->packages));
    }

    private function probe(string $target): void
    {
        if (!InferenceProbe::run($this->dataset)) {
            throw $this->unsupported($target);
        }
    }

    private function unsupported(string $target): GraphQueryException
    {
        return new GraphQueryException(\sprintf(
            'Ontologies are written as whole graphs, and %s takes no queries on those. Use a dataset that is a %s.',
            $this->dataset === null ? 'the default dataset' : Dispatch::nameOf($this->dataset),
            GraphDataset::class,
        ), 'unsupported-query-kind', $target);
    }

    /**
     * Tells about ontologies that another setting left in the store. They are not moved.
     *
     * @param array<string, Record> $records
     */
    private function warn(string $target, array $records): void
    {
        $found = [];
        foreach ($records as $graph => $record) {
            $isOfPackage = $record['packageHashes'] === [] && $record['package'] !== null && preg_match('~/pkg/[^/]+/graph/ontology$~D', $graph) === 1;
            if ($graph !== $target && ($record['packageHashes'] !== [] || $isOfPackage && $target !== GraphTargets::PACKAGE)) {
                $found[] = "<$graph>";
            }
        }
        foreach (OntologySync::select(static fn($sync) => $sync->ontologyHash)->exec($this->dataset) as $row) {
            if ($row->iri() === 'https://linked.cm/pkg/core/ontology-sync/default-graph') {
                $found[] = 'the default graph';
            }
        }
        if ($found !== []) {
            Warnings::say(\sprintf('Ontologies go to "%s" (GraphTargets), and the dataset has some elsewhere as well: %s. They stay as they are; remove them once nothing reads them there.', $target, implode(', ', $found)));
        }
    }
}

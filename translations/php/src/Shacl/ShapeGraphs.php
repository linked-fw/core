<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Dataset;
use Linked\Exception\GraphQueryException;
use Linked\Exception\ShapeException;
use Linked\Graph\Content;
use Linked\Graph\Records;
use Linked\Graph\Routed;
use Linked\Graph\ShapesGraph;
use Linked\GraphDataset;
use Linked\GraphTargets;
use Linked\LinkedStorage;
use Linked\Meta;
use Linked\Ontology\Shacl;
use Linked\Shapes;
use Linked\Warnings;

/**
 * Writes the registered shapes to a store, each package as a whole graph, so that others can read them there.
 *
 *     ShapeGraphs::sync();
 *
 * With each graph goes a hash of its text, and one that has not changed is not written again. {@see GraphTargets}
 * says which graphs those are. It works through a data server, which {@see ShapeSync} does not.
 *
 * It covers what is registered at that moment, so register all shapes first: `Shapes::discover()`.
 *
 * @phpstan-import-type Record from Records
 */
final class ShapeGraphs
{
    private const SOURCE = 'data/shapes.ttl';

    /** The shapes that a store has to have shapes for to be asked for shapes. */
    private const OF_SHAPES = [Shacl::NodeShape->value, Shacl::PropertyShape->value];

    private bool $hasWritten = false;

    /**
     * @param \Closure(string): string $turtleOf the shapes of a package as text
     * @param list<string>|null        $packages
     */
    private function __construct(
        private readonly ?Dataset $dataset,
        private readonly \Closure $turtleOf,
        private readonly ?array $packages,
        private readonly ?string $appGraph,
        private readonly ?string $appPackage,
        private readonly bool $force,
        private readonly bool $dropOrphans,
    ) {}

    /**
     * Writes the shapes that changed to one dataset.
     *
     * The shapes made for `contains`, which say that what a node owns has one owner, depend on everything that is
     * registered. They are written when `appGraph` names a graph for them. One graph for all packages has them always.
     *
     * A dataset that takes no queries on whole graphs gets the shapes one by one in its default graph, with
     * {@see ShapeSync}.
     *
     * @param Dataset|null      $dataset     the default one when it is left out
     * @param list<string>|null $packages    only these. With one graph for all packages, these are all that is in it afterwards.
     * @param string|null       $appGraph    the application's own graph, such as `https://bookshop.example/graph/shapes`
     * @param string|null       $appPackage  the package to name in the record of that graph
     * @param bool              $force       write them whatever the hash says
     * @param bool              $dropOrphans also drop the graphs of packages that are not registered in this program. Only for one
     *                                       that registers every package the store should have; does nothing with `packages`.
     */
    public static function sync(
        ?Dataset $dataset = null,
        ?array $packages = null,
        ?string $appGraph = null,
        ?string $appPackage = null,
        bool $force = false,
        bool $dropOrphans = false,
    ): ShapeGraphsResult {
        self::check($packages, $dropOrphans);

        return (new self($dataset, self::turtle(), $packages, $appGraph, $appPackage, $force, $dropOrphans))->run();
    }

    /**
     * Writes the shapes that changed to every dataset that should have them, by the routing of {@see LinkedStorage}: the
     * shapes of a package go where the nodes of any of its shapes are, and where shapes themselves are kept. Without a
     * default dataset there are none.
     *
     * A dataset that fails does not stop the others: it is in `$failed` of the result.
     *
     * @param list<string>|null $packages as for {@see sync()}, like the others
     * @param bool              $prune    whether to drop, in the default dataset, the graph of a package that no longer goes there
     */
    public static function syncRouted(
        ?array $packages = null,
        ?string $appGraph = null,
        ?string $appPackage = null,
        bool $force = false,
        bool $dropOrphans = false,
        bool $prune = true,
    ): RoutedShapeGraphsResult {
        self::check($packages, $dropOrphans);
        [$byPackage, $ofApp] = self::routes();
        $turtleOf = self::turtle();
        $routed = new Routed($byPackage, static function (Dataset $dataset, array $members) use ($byPackage, $ofApp, $turtleOf, $packages, $appGraph, $appPackage, $force, $dropOrphans): ?ShapeGraphsResult {
            $hasApp = \in_array($dataset, $ofApp, true);
            if ($members === [] && !$hasApp) {
                return null;
            }
            $only = $packages !== null ? array_values(array_intersect($members, $packages)) : (\count($members) === \count($byPackage) ? null : $members);

            return (new self($dataset, $turtleOf, $only, $hasApp ? $appGraph : null, $appPackage, $force, $dropOrphans))->run();
        });
        if ($prune && GraphTargets::get()->shapeGraph === GraphTargets::PACKAGE) {
            $routed->cleanUp(ShapesGraph::class, $packages);
        }

        return new RoutedShapeGraphsResult($routed->targets, $routed->pruned, $routed->leftovers, $routed->failed);
    }

    /** @param list<string>|null $packages */
    private static function check(?array $packages, bool $dropOrphans): void
    {
        // A setting that is wrong is wrong for every dataset.
        GraphTargets::get();
        $registered = Shapes::packages();
        $unknown = array_diff($packages ?? [], $registered);
        if ($unknown !== []) {
            throw new ShapeException(\sprintf('No shapes are registered of the package %s. Those that have shapes are: %s.', implode(', ', $unknown), implode(', ', $registered)));
        }
        if ($dropOrphans && $packages === null && \count($registered) < 2) {
            throw new ShapeException('Only the shapes that Linked brings itself are registered, so this would drop those of every other package in the store. Register yours first: Shapes::discover(__DIR__ . \'/Shapes\', namespace: \'Acme\Shapes\').');
        }
    }

    /** @return \Closure(string): string makes the text of each package once */
    private static function turtle(): \Closure
    {
        $made = [];

        return static function (string $package) use (&$made): string {
            return $made[$package] ??= ShapeTurtle::ofPackage($package) ?? '';
        };
    }

    /**
     * Which datasets the shapes of each package go to, and which those made for `contains`.
     *
     * @return array{array<string, list<Dataset>>, list<Dataset>}
     */
    private static function routes(): array
    {
        $all = Shapes::all();
        $ofShapes = Routed::datasetsOf(array_filter($all, static fn(Meta\NodeShape $shape) => \in_array($shape->targetClass, self::OF_SHAPES, true)));
        $byPackage = $owners = [];
        foreach (Shapes::packages() as $package) {
            $shapes = Shapes::ofPackage($package);
            $byPackage[$package] = [...Routed::datasetsOf($shapes), ...$ofShapes];
            foreach ($shapes as $shape) {
                $owners += ShapeData::constraintIris($shape) === [] ? [] : [$shape->id => true];
            }
        }
        $owning = array_filter($all, static fn(Meta\NodeShape $shape) => array_intersect_key(array_column($shape->lineage(), null, 'id'), $owners) !== []);

        return [$byPackage, [...Routed::datasetsOf($owning), ...$ofShapes]];
    }

    private function run(): ShapeGraphsResult
    {
        $target = GraphTargets::get()->shapeGraph;
        if ($target === GraphTargets::DEFAULT) {
            try {
                self::warn($target, Records::of(ShapesGraph::class, $this->dataset));
            } catch (\Exception) {
                // Without records there are no graphs of another setting to tell about.
            }

            return $this->toDefaultGraph($target);
        }
        if ($this->dataset !== null && !$this->dataset instanceof GraphDataset) {
            return $this->toDefaultGraph($target, isFallback: true);
        }
        try {
            return $target === GraphTargets::PACKAGE ? $this->toGraphsOfPackages() : $this->toSharedGraph($target);
        } catch (GraphQueryException $error) {
            // A dataset takes queries on whole graphs or it does not: when the first was refused, nothing is written.
            return !$this->hasWritten && Records::isUnsupported($error) ? $this->toDefaultGraph($target, isFallback: true) : throw $error;
        }
    }

    private function toDefaultGraph(string $target, bool $isFallback = false): ShapeGraphsResult
    {
        $tasks = ShapeSync::all($this->dataset, force: $this->force);
        foreach ($tasks as $task) {
            $task->run();
        }

        return new ShapeGraphsResult($target, defaultGraph: \count($tasks), isFallback: $isFallback);
    }

    private function toGraphsOfPackages(): ShapeGraphsResult
    {
        $records = Records::of(ShapesGraph::class, $this->dataset);
        self::warn(GraphTargets::PACKAGE, $records);
        $written = $skipped = $shapes = [];
        foreach ($this->packages() as $package) {
            $isWritten = $this->write(ShapesGraph::iriFor($package), ($this->turtleOf)($package), ['package' => $package, 'sources' => self::SOURCE], $records);
            $isWritten ? $written[] = $package : $skipped[] = $package;
            array_push($shapes, ...Shapes::ofPackage($package));
        }
        $app = $this->appGraph === null ? null : $this->writeAppGraph($this->appGraph, $records);
        $inDefault = array_keys(ShapeSync::storedHashes($shapes, $this->dataset));
        sort($inDefault, \SORT_STRING);
        foreach ($inDefault as $iri) {
            ShapeSync::deleteKeepingIncoming($iri, $this->dataset);
        }
        $pruned = [];
        foreach ($this->dropOrphans && $this->packages === null ? $records : [] as $graph => $record) {
            $package = $record['package'] ?? '';
            if ($package !== '' && !\in_array($package, Shapes::packages(), true) && $graph !== $this->appGraph && self::isOfPackage($graph, $record)) {
                ShapesGraph::delete($graph)->exec($this->dataset);
                $pruned[] = $package;
            }
        }

        return new ShapeGraphsResult(GraphTargets::PACKAGE, $written, $skipped, $pruned, \count($inDefault), $app);
    }

    /** @param array<string, Record> $records */
    private function writeAppGraph(string $graph, array $records): string
    {
        $text = self::singleOwners();
        if ($text !== null) {
            return $this->write($graph, $text, $this->appPackage === null ? [] : ['package' => $this->appPackage], $records) ? 'written' : 'skipped';
        }
        if (!isset($records[$graph])) {
            return 'skipped';
        }
        ShapesGraph::delete($graph)->exec($this->dataset);
        $this->hasWritten = true;

        return 'dropped';
    }

    /**
     * @param array<string, string> $record
     * @param array<string, Record> $records
     *
     * @return bool whether it had changed
     */
    private function write(string $graph, string $text, array $record, array $records): bool
    {
        $hash = self::hash($text);
        if (!$this->force && ($records[$graph]['contentHash'] ?? null) === $hash) {
            return false;
        }
        if (isset($records[$graph])) {
            ShapesGraph::update(array_diff_key($record, ['package' => 0]))->for($graph)->replaceContent(Content::turtle($text), $hash)->exec($this->dataset);
        } else {
            ShapesGraph::create(['id' => $graph, ...$record])->withContent(Content::turtle($text), $hash)->exec($this->dataset);
        }

        return $this->hasWritten = true;
    }

    private function toSharedGraph(string $graph): ShapeGraphsResult
    {
        $records = Records::of(ShapesGraph::class, $this->dataset);
        $packages = $this->packages();
        $texts = array_map($this->turtleOf, $packages);
        $lines = array_map(static fn(string $package, string $text) => $package . ' ' . self::hash($text), $packages, $texts);
        $owners = self::singleOwners();
        $all = array_merge(...array_map(Shapes::ofPackage(...), Shapes::packages()));
        self::warn($graph, $records, \count(ShapeSync::storedHashes($all, $this->dataset)));

        $hash = hash('sha256', "linked-shape-graph-shared/1\n" . implode("\n", $lines) . ($owners === null ? '' : "\n\n" . self::hash($owners)));
        $app = static fn(string $became) => $owners === null ? 'skipped' : $became;
        if (!$this->force && ($records[$graph]['contentHash'] ?? null) === $hash) {
            return new ShapeGraphsResult($graph, skipped: $packages, appGraph: $this->appGraph === null ? null : 'skipped');
        }
        $content = Content::turtle(implode("\n", [...$texts, ...$owners === null ? [] : [$owners]]));
        $record = ['sources' => array_map(static fn(string $package) => $package . '/' . self::SOURCE, $packages), 'packageHashes' => $lines];
        Records::write(ShapesGraph::class, $graph, isset($records[$graph]), [], $record, $content, $hash, $this->dataset);

        return new ShapeGraphsResult($graph, $packages, pruned: Records::gone($records[$graph] ?? null, $packages), appGraph: $this->appGraph === null ? null : $app('written'));
    }

    /** @return list<string> those to write, sorted */
    private function packages(): array
    {
        $registered = Shapes::packages();

        return $this->packages === null ? $registered : array_values(array_intersect($registered, $this->packages));
    }

    private static function singleOwners(): ?string
    {
        return ShapeTurtle::ofSingleOwners(array_merge(...array_map(Shapes::ofPackage(...), Shapes::packages())));
    }

    private static function hash(string $turtle): string
    {
        return hash('sha256', "linked-shape-graph/1\n" . $turtle);
    }

    /** @param array{packageHashes: list<string>, ...} $record */
    private static function isOfPackage(string $graph, array $record): bool
    {
        return $record['packageHashes'] === [] && preg_match('~/pkg/[^/]+/graph/shapes$~D', $graph) === 1;
    }

    /**
     * Tells about shapes that another setting left in the store. They are not moved.
     *
     * @param array<string, Record> $records
     * @param int                   $inDefault how many of the registered shapes are in the default graph
     */
    private static function warn(string $target, array $records, int $inDefault = 0): void
    {
        $found = [];
        foreach ($records as $graph => $record) {
            if ($graph !== $target && ($target !== GraphTargets::PACKAGE || $record['packageHashes'] !== [])) {
                $found[] = "<$graph>";
            }
        }
        if ($inDefault > 0) {
            $found[] = \sprintf('the default graph, with %d of the registered shapes', $inDefault);
        }
        if ($found !== []) {
            Warnings::say(\sprintf('Shapes go to "%s" (GraphTargets), and the dataset has some elsewhere as well: %s. They stay as they are; remove them once nothing reads them there.', $target, implode(', ', $found)));
        }
    }
}

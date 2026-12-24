<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Dataset;
use Linked\DatasetWithRoot;
use Linked\Dispatch;
use Linked\Exception\QueryException;
use Linked\Graph\ClassAxioms;
use Linked\Graph\Content;
use Linked\Graph\NamedGraph;
use Linked\Graph\OntologyGraph;
use Linked\Graph\Records;
use Linked\LinkedStorage;
use Linked\Package;
use Linked\Warnings;

/**
 * Tries whether a store finds the nodes of a class also when they are of a class under it, by the ontologies in its
 * graphs. For that it writes two small graphs of its own and removes them again. It is done once for each dataset, before
 * the first ontology is written, and changes nothing but whether there is a warning.
 *
 * @internal
 */
final class InferenceProbe
{
    /** Who the graphs belong to; no program registers it. */
    private const PACKAGE = '@_linked/inference-probe';
    private const GRAPH = '~/graph/import/linked-inference-probe-([a-z0-9]+)(?:-data)?$~D';
    /** Seconds after which a graph was left by a probe that did not come to its end. */
    private const LEFT_BEHIND = 300;
    private const IT_IS_FOR = 'A query for a class misses the nodes of the classes under it, unless the store infers from the graphs of ontologies.';

    /** @var \WeakMap<object, true>|null the datasets that were tried */
    private static ?\WeakMap $tried = null;

    /** @var \WeakMap<object, true>|null those that there was a warning about */
    private static ?\WeakMap $warned = null;

    private readonly string $root;
    private readonly string $terms;
    private readonly string $graph;

    private function __construct(private readonly ?Dataset $dataset, private readonly string $token)
    {
        $used = $dataset ?? LinkedStorage::getDefaultDataset();
        $this->root = rtrim($used instanceof DatasetWithRoot ? $used->dataRoot() : Package::DEFAULT_BASE_URI, '/');
        $this->terms = LinkedCore::NS . 'inferenceProbe/' . $token;
        $this->graph = $this->root . '/graph/import/linked-inference-probe-' . $token;
    }

    /** Whether the dataset takes queries on whole graphs. */
    public static function run(?Dataset $dataset): bool
    {
        $key = $dataset ?? LinkedStorage::getDefaultDataset() ?? new \stdClass();
        self::$tried ??= new \WeakMap();
        if (isset(self::$tried[$key])) {
            return true;
        }
        try {
            $found = (new self($dataset, bin2hex(random_bytes(10))))->try();
            self::$tried[$key] = true;
            if ($found !== null) {
                self::warn($key, \sprintf('The store does not infer from the graphs that the ontologies go to%s. %s', $found, self::IT_IS_FOR));
            }
        } catch (\Exception $error) {
            if (Records::isUnsupported($error)) {
                return false;
            }
            self::warn($key, \sprintf('It could not be tried what the store infers from: %s. The ontologies are written all the same. %s', rtrim($error->getMessage(), '.'), self::IT_IS_FOR));
        }

        return true;
    }

    private static function warn(object $dataset, string $warning): void
    {
        self::$warned ??= new \WeakMap();
        if (!isset(self::$warned[$dataset])) {
            self::$warned[$dataset] = true;
            Warnings::say($warning);
        }
    }

    /** @return string|null null when the store infers from the graphs; else what it does instead */
    private function try(): ?string
    {
        $this->sweep();
        $hasAxiom = false;
        try {
            // In a graph that is not itself for classes: what is found has to come from the other one.
            OntologyGraph::create(['id' => $this->graph . '-data', 'package' => self::PACKAGE, 'feedsHierarchy' => false])
                ->withContent(Content::nTriples(
                    \sprintf("<%s/named> <%s> <%1\$s/Named> .\n<%1\$s/default> <%2\$s> <%1\$s/Default> .\n", $this->terms, Rdf::type->value),
                ))->exec($this->dataset);
            OntologyGraph::create(['id' => $this->graph, 'package' => self::PACKAGE])
                ->withContent(Content::nTriples(\sprintf("<%s/Named> <%s> <%s> .\n", $this->terms, Rdfs::subClassOf->value, Sd::NamedGraph->value)))
                ->exec($this->dataset);
            if ($this->finds('named')) {
                return null;
            }
            $hasAxiom = true;
            try {
                $this->axiom('add');
            } catch (QueryException $error) {
                // Refused, there is nothing to take back.
                $hasAxiom = $error->outcomeUnknown;

                throw $error;
            }

            return $this->finds('default') ? ', but from the default graph' : '';
        } finally {
            $isClean = !$hasAxiom || $this->attempt(fn() => $this->axiom('remove'));
            // Else the graphs stay, for by them a later probe finds what is left.
            if ($isClean) {
                $this->attempt(fn() => OntologyGraph::delete($this->graph)->exec($this->dataset));
                $this->attempt(fn() => OntologyGraph::delete($this->graph . '-data')->exec($this->dataset));
            }
        }
    }

    private function finds(string $name): bool
    {
        return NamedGraph::select()->for($this->terms . '/' . $name)->from($this->graph . '-data')->exists($this->dataset);
    }

    /** @param 'add'|'remove' $change of a class to those under it, in the default graph */
    private function axiom(string $change): void
    {
        $update = ClassAxioms::update(['subClassOf' => [$change => Sd::NamedGraph]])->for($this->terms . '/Default');
        // Not with exec(): a store may have nothing to answer for a node without a type.
        $this->dataset === null ? LinkedStorage::send($update) : Dispatch::to($this->dataset, $update);
    }

    /** Removes what a probe left that did not come to its end. */
    private function sweep(): void
    {
        $this->attempt(function (): void {
            foreach (OntologyGraph::select(static fn($graph) => [$graph->package, $graph->modified])->exec($this->dataset) as $row) {
                if ($row->package !== self::PACKAGE || preg_match(self::GRAPH, $row->iri(), $found) !== 1
                    || $row->modified !== null && time() - $row->modified->getTimestamp() < self::LEFT_BEHIND) {
                    continue;
                }
                (new self($this->dataset, $found[1]))->axiom('remove');
                OntologyGraph::delete($row->iri())->exec($this->dataset);
            }
        });
    }

    /** @param \Closure(): mixed $run */
    private function attempt(\Closure $run): bool
    {
        try {
            $run();

            return true;
        } catch (\Exception) {
            return false;
        }
    }
}

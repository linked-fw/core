<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\ShapeException;
use Linked\Ontology\Graphs;

/**
 * Into which graphs of a store the shapes and the ontologies go. One setting for the process, the same for every
 * Linked program that shares a store:
 *
 * - `package`, when nothing is said: each package has a graph of its own;
 * - `default`: the default graph;
 * - an IRI: one graph that has those of all packages.
 *
 * It is read from the environment, `LINKED_SHAPE_GRAPH` and `LINKED_ONTOLOGY_GRAPH`, unless {@see set()} was called.
 */
final readonly class GraphTargets
{
    public const PACKAGE = 'package';
    public const DEFAULT = 'default';

    public string $ontologyGraph;
    public string $shapeGraph;

    /**
     * @param string $ontologyGraph `package`, `default` or an IRI; empty is `package`
     * @param string $shapeGraph    the same
     */
    public function __construct(string $ontologyGraph = self::PACKAGE, string $shapeGraph = self::PACKAGE)
    {
        $this->ontologyGraph = self::checked($ontologyGraph, 'ontologyGraph');
        $this->shapeGraph = self::checked($shapeGraph, 'shapeGraph');
        if ($this->ontologyGraph === $this->shapeGraph && self::isShared($this->shapeGraph)) {
            throw new ShapeException(\sprintf('ontologyGraph and shapeGraph both name <%s>: the ontology data and the shapes each need a graph of their own (each is rebuilt whole).', $this->shapeGraph));
        }
    }

    /** @param array<array-key, mixed>|null $env without it the environment */
    public static function fromEnvironment(?array $env = null): self
    {
        $env ??= $_ENV + getenv();
        $read = static fn(string $name, string $setting) => self::checked(\is_string($env[$name] ?? null) ? $env[$name] : '', $setting, " (from env $name)");

        return new self($read('LINKED_ONTOLOGY_GRAPH', 'ontologyGraph'), $read('LINKED_SHAPE_GRAPH', 'shapeGraph'));
    }

    /** What the process runs with: what was set, or else what the environment says. */
    public static function get(): self
    {
        return GraphTargetsInUse::$targets ?? self::fromEnvironment();
    }

    /** Says it in code, once, where the application starts. With null the environment counts again. */
    public static function set(?self $targets): void
    {
        GraphTargetsInUse::$targets = $targets;
    }

    /** @internal whether a target is the IRI of one graph for all packages */
    public static function isShared(string $target): bool
    {
        return $target !== self::PACKAGE && $target !== self::DEFAULT;
    }

    private static function checked(string $target, string $setting, string $from = ''): string
    {
        if ($target === '') {
            return self::PACKAGE;
        }
        $problem = match (true) {
            !self::isShared($target) => null,
            preg_match('/^[A-Za-z][A-Za-z0-9+.-]*:[^\x00-\x20<>"{}|^`\\\\]+$/D', $target) !== 1 => ' "%s"%s: expected \'package\' (one graph per package, the default), \'default\' (the default graph) or the absolute IRI of one shared graph.',
            Graphs::tryFrom($target) !== null || str_starts_with($target, 'urn:x-arq:') => ' <%s>%s: that name stands for graphs the store resolves itself and cannot be written; name a graph of its own.',
            preg_match('~/pkg/[^/]+/graph/(?:ontology|shapes)$~D', $target) === 1 => ' <%s>%s: that is the name of a package\'s own graph in the \'package\' mode; name a shared graph of its own.',
            default => null,
        };

        return $problem === null ? $target : throw new ShapeException('Invalid ' . $setting . \sprintf($problem, $target, $from));
    }
}

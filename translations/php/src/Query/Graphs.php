<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\Iri;
use Linked\Node;

/** The graphs that every store has, under names that do not depend on the store. */
final class Graphs
{
    public const DEFAULT = 'https://linked.cm/pkg/core/graph/default';
    /** Every graph together. */
    public const UNION = 'https://linked.cm/pkg/core/graph/union';
    public const ALL_ONTOLOGIES = 'https://linked.cm/pkg/core/graph/all-ontologies';
    public const ALL_SHAPES = 'https://linked.cm/pkg/core/graph/all-shapes';
    /** The records of the named graphs themselves. */
    public const REGISTRY = 'https://linked.cm/pkg/core/graph/registry';

    /** @internal */
    public static function isPortable(string $graph): bool
    {
        return \in_array($graph, [self::DEFAULT, self::UNION, self::ALL_ONTOLOGIES, self::ALL_SHAPES, self::REGISTRY], true);
    }

    /**
     * @internal
     *
     * @param array<string|Node> $graphs
     *
     * @return non-empty-list<string> each once
     */
    public static function names(array $graphs): array
    {
        $names = [];
        foreach ($graphs as $graph) {
            $name = $graph instanceof Node ? $graph->id : $graph;
            if (!Iri::isAbsolute($name)) {
                throw new QueryException(\sprintf('A graph name is an absolute IRI; "%s" is none. Prefixes are not expanded here.', $name));
            }
            $names[$name] = $name;
        }

        return $names === [] ? throw new QueryException('from() needs at least one graph name.') : array_values($names);
    }
}

<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\Iri;
use Linked\NodeReference;

/**
 * Checks the names of graphs.
 *
 * @internal
 */
final class GraphNames
{
    /**
     * @param array<string|NodeReference> $graphs
     *
     * @return non-empty-list<string> each once
     */
    public static function of(array $graphs): array
    {
        $names = [];
        foreach ($graphs as $graph) {
            $name = $graph instanceof NodeReference ? $graph->iri() : $graph;
            if (!Iri::isAbsolute($name)) {
                throw new QueryException(\sprintf('A graph name is an absolute IRI; "%s" is none. Prefixes are not expanded here.', $name));
            }
            $names[$name] = $name;
        }

        return $names === [] ? throw new QueryException('from() needs at least one graph name.') : array_values($names);
    }
}

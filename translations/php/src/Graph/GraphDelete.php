<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Node;
use Linked\NodeReference;
use Linked\Query\ContextNode;
use Linked\Query\Delete;
use Linked\Shape;

/**
 * Deletes a graph with its record: `DraftGraph::delete('https://…')`.
 *
 * @template TShape of NamedGraph
 *
 * @extends Delete<TShape>
 */
final class GraphDelete extends Delete
{
    /** @param NodeReference|ContextNode<covariant Shape>|string ...$nodes the graph; a string is its name exactly as given */
    public function nodes(NodeReference|ContextNode|string ...$nodes): static
    {
        return parent::nodes(...array_map(static fn(NodeReference|ContextNode|string $node) => \is_string($node) ? new Node($node) : $node, $nodes));
    }

    public function all(): never
    {
        self::refuse();
    }

    public function where(\Closure $condition): never
    {
        self::refuse();
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return \count($this->ids) === 1 ? GraphEnvelope::write('graph_drop', $this->ids[0], $this->shape, []) : self::refuse();
    }

    private static function refuse(): never
    {
        throw new QueryException('Graphs are deleted one at a time: DraftGraph::delete($graph).');
    }
}

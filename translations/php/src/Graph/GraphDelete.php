<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Node;
use Linked\NodeReference;
use Linked\Query\ContextNode;
use Linked\Query\Delete;
use Linked\Result\GraphResult;
use Linked\Shape;
use Linked\Transaction;

/**
 * Deletes a graph with its record: `DraftGraph::delete('https://…')`.
 *
 * @template TShape of NamedGraph
 *
 * @extends Delete<TShape, GraphResult>
 */
final class GraphDelete extends Delete
{
    use WholeGraph;

    /** @param NodeReference|ContextNode<covariant Shape>|string|list<NodeReference|ContextNode<covariant Shape>|string> $nodes the graph; a string is its name exactly as given */
    public function nodes(NodeReference|ContextNode|string|array $nodes): static
    {
        return \is_array($nodes) ? self::refuse() : parent::nodes(\is_string($nodes) ? new Node($nodes) : $nodes);
    }

    public function all(mixed ...$nodes): never
    {
        self::refuse();
    }

    public function where(\Closure $condition): never
    {
        self::refuse();
    }

    /** The answer: what became of the graph. */
    public function exec(Dataset|Transaction|null $to = null): GraphResult
    {
        return GraphResult::of($this->send($to));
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

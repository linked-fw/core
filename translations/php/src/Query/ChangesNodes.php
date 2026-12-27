<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\ContextId;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Node;
use Linked\Shape;

/**
 * What an update and an upsert share.
 *
 * @template TShape of Shape
 *
 * @internal
 */
trait ChangesNodes
{
    /** @use GivenData<TShape> */
    use GivenData;

    protected NodeId|ContextId|null $target = null;

    /**
     * The properties to change, and only those. Replaces what was set before.
     *
     * A list replaces all values; `['add' => …, 'remove' => …]` changes some of a relation. `null` clears.
     * A closure is given the node, to compute from what it has.
     *
     * @param array<string, mixed>|\Closure(One<TShape>): array<string, mixed> $data
     */
    public function set(array|\Closure $data): static
    {
        return $this->given($data);
    }

    /** @internal */
    protected function check(NodeData $data): void
    {
        if ($data->id !== null) {
            throw new QueryException('The id is not a property that can be changed. Say which node it is about with for($node).');
        }
        Validator::check($data, isComplete: false);
    }

    /**
     * PHP drops an argument that a method does not take, and here everyone would be written then.
     *
     * @param array<mixed> $nodes
     */
    private static function refuseNodes(array $nodes): void
    {
        if ($nodes !== []) {
            throw new QueryException('forAll() of an update takes no nodes: it changes every node of the shape. To change some, use for($node) for each, or where(fn ($p) => $p->oneOf($nodes)).');
        }
    }

    /** Core would forget the first without a word. */
    private function refuseSecond(bool $hasTarget): void
    {
        if ($hasTarget) {
            throw new QueryException('This query already says which nodes to change; a second for() or forAll() would replace that. Say it once, and start from the query without it for other nodes.');
        }
    }
}

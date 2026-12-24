<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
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
    protected ?NodeData $data = null;
    protected NodeId|ContextId|null $target = null;

    /**
     * @internal
     *
     * @param NodeShape<TShape> $shape
     */
    final public function __construct(protected readonly NodeShape $shape) {}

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
        $read = MutationData::read($data, $this->shape);
        if ($read->id !== null) {
            throw new QueryException('The id is not a property that can be changed. Say which node it is about with for($node).');
        }
        Validator::check($read, isComplete: false);
        $next = clone $this;
        $next->data = $read;

        return $next;
    }

    /** Core would forget the first without a word. */
    private function refuseSecond(bool $hasTarget): void
    {
        if ($hasTarget) {
            throw new QueryException('This query already says which nodes to change; a second for() or forAll() would replace that. Say it once, and start from the query without it for other nodes.');
        }
    }

    /** @internal */
    final protected function requireData(): NodeData
    {
        return $this->data ?? throw new QueryException('This query has no data yet. Give it with set([…]).');
    }
}

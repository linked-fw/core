<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\LinkedException;
use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\NodeData;
use Linked\Model\Scope;
use Linked\Shape;

/**
 * The data of a write. What is wrong with it is an exception once the query is sent, or written as JSON, and not before:
 * a transaction that the query is sent in has to end by it, and could not when the query was never made. The
 * exception still names the line where the data was given.
 *
 * @template TShape of Shape
 *
 * @internal
 */
trait GivenData
{
    protected ?NodeData $data = null;
    private ?LinkedException $mistake = null;

    /**
     * @internal
     *
     * @param NodeShape<TShape> $shape
     */
    final public function __construct(
        protected readonly NodeShape $shape,
        protected readonly Scope $scope = new Scope(),
    ) {}

    /** @param array<string, mixed>|\Closure(One<TShape>): array<string, mixed> $data */
    private function given(array|\Closure $data): static
    {
        $next = clone $this;
        $next->data = $next->mistake = null;
        try {
            $read = MutationData::read($data, $this->shape, $this->scope);
            $this->check($read);
            $next->data = $read;
        } catch (LinkedException $mistake) {
            $next->mistake = $mistake;
        }

        return $next;
    }

    /** @internal */
    abstract protected function check(NodeData $data): void;

    /** @internal */
    final protected function refuseMistake(): void
    {
        if ($this->mistake !== null) {
            throw $this->mistake;
        }
    }

    /** @internal */
    final protected function requireData(): NodeData
    {
        $this->refuseMistake();

        return $this->data ?? throw new QueryException('This query has no data yet. Give it with set([…]).');
    }
}

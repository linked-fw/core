<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\MutationEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Extensions;
use Linked\Model\NodeId;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Result\Row;
use Linked\Result\RowReader;
use Linked\Shape;
use Linked\Shapes;
use Linked\Transaction;

/**
 * Changes a node, and makes it when it is not there: `Person::upsert(['name' => 'Moa'])->for($node)`.
 *
 * @template TShape of Shape
 */
final class Upsert extends Query
{
    /** @use ChangesNodes<TShape> */
    use ChangesNodes;

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     *
     * @return self<T>
     */
    public static function of(string|NodeShape $shape): self
    {
        return new self(Members::shape($shape));
    }

    /**
     * The node.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string $node
     *
     * @return self<TShape>
     */
    public function for(NodeReference|ContextNode|string $node): self
    {
        $this->refuseSecond($this->target !== null);
        $next = clone $this;
        $next->target = Ids::ofTarget($node);

        return $next;
    }

    /**
     * The answer: the node, with its `id` and what was set. Whether it was there already is not said.
     *
     * @return Row<TShape>
     */
    public function exec(Dataset|Transaction|null $to = null): Row
    {
        return RowReader::written($this->shape, $this->send($to), $this->target instanceof NodeId ? $this->target->id : null);
    }

    public function shape(): NodeShape
    {
        return $this->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        return $dataset->updateQuery($this);
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return Extensions::calledIn($this->data);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return MutationEncoder::updateOne(
            'upsert',
            $this->requireData(),
            $this->target ?? throw new QueryException('An upsert needs to know which node: for($node).'),
            $this->scope,
        );
    }
}

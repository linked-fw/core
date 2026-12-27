<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\MutationEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Condition as ModelCondition;
use Linked\Model\Conditions;
use Linked\Model\Extensions;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Node;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Result\GraphResult;
use Linked\Result\Row;
use Linked\Result\RowReader;
use Linked\Shape;
use Linked\Shapes;
use Linked\Transaction;

/**
 * Changes nodes: `Person::update(['hobby' => 'Chess'])->for($node)`.
 *
 * @template TShape of Shape
 *
 * @template-covariant TResult of Row<Shape>|GraphResult|null = Row<Shape>|GraphResult|null
 */
class Update extends Query
{
    /** @use ChangesNodes<TShape> */
    use ChangesNodes;

    private ?ModelCondition $where = null;
    private bool $isForAll = false;

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     *
     * @return self<T, Row<T>|null>
     */
    public static function of(string|NodeShape $shape): self
    {
        /** @var self<T, Row<T>|null> */
        return new self(Members::shape($shape));
    }

    /**
     * One node.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string $node
     */
    public function for(NodeReference|ContextNode|string $node): static
    {
        $this->refuseBoth($this->where !== null);
        $this->refuseSecond($this->target !== null || $this->isForAll);
        $next = clone $this;
        $next->target = Ids::ofTarget($node);

        return $next;
    }

    /**
     * Every node of the shape. It takes no nodes: for some, use {@see where()}.
     *
     * @param never ...$nodes
     */
    public function forAll(mixed ...$nodes): static
    {
        self::refuseNodes($nodes);
        $this->refuseBoth($this->where !== null);
        $this->refuseSecond($this->target !== null || $this->isForAll);
        $next = clone $this;
        $next->isForAll = true;

        return $next;
    }

    /**
     * Every node that meets a condition, written like {@see Select::where()}. With several calls, all have to hold.
     * After {@see forAll()} it is those of all nodes.
     *
     * @param \Closure(One<TShape>): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        $this->refuseBoth($this->target !== null);
        $next = clone $this;
        $next->isForAll = false;
        $next->where = Conditions::and($this->where, Callbacks::condition($condition, new One(new Path(scope: $this->scope), $this->shape), 'where()'));

        return $next;
    }

    /**
     * The answer: of an update for one node, that node with its `id` and what was set. Null for one of all nodes, or of
     * those that meet a condition: which they were is not said.
     *
     * @return TResult
     */
    public function exec(Dataset|Transaction|null $to = null): Row|GraphResult|null
    {
        $answer = $this->send($to);

        // @phpstan-ignore return.type (the queries on graphs have an exec() of their own)
        return $this->target === null ? null : RowReader::written($this->shape, $answer, $this->target instanceof NodeId ? $this->target->id : null);
    }

    public function shape(): ?NodeShape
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
        return [...QueryFeature::ofAggregates(Conditions::aggregates($this->where)), ...Extensions::calledIn($this->data, $this->where)];
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $data = $this->requireData();

        return match (true) {
            $this->target !== null => MutationEncoder::updateOne('update', $data, $this->target, $this->scope),
            $this->where !== null => MutationEncoder::updateWhere($data, $this->where, $this->scope),
            $this->isForAll => MutationEncoder::updateAll($data, $this->scope),
            default => throw new QueryException('An update needs to know which nodes: for($node), where(…) or forAll().'),
        };
    }

    /** Core would leave out the target or the condition without a word. */
    private function refuseBoth(bool $hasOther): void
    {
        if ($hasOther) {
            throw new QueryException('An update is either for the nodes named with for() or forAll(), or for those that meet a where(); not both. For one node, if it meets a condition: where(fn ($p) => $p->equals($node)->and(…)).');
        }
    }
}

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
use Linked\Model\Path;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;
use Linked\Shapes;

/**
 * Changes nodes: `Person::update(['hobby' => 'Chess'])->for($node)`.
 *
 * @template TShape of Shape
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
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}
     *
     * @return self<T>
     */
    public static function of(string|NodeShape $shape): self
    {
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

    /** Every node of the shape. */
    public function forAll(): static
    {
        $this->refuseBoth($this->where !== null);
        $this->refuseSecond($this->target !== null || $this->isForAll);
        $next = clone $this;
        $next->isForAll = true;

        return $next;
    }

    /**
     * Every node that meets a condition, written like {@see Select::where()}. With several calls, all have to hold.
     *
     * @param \Closure(One<TShape>): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        $this->refuseBoth($this->target !== null || $this->isForAll);
        $next = clone $this;
        $next->where = Conditions::and($this->where, OuterPaths::refuse(Callbacks::condition($condition, new One(new Path(), $this->shape), 'where()')));

        return $next;
    }

    /** The answer: what was changed. */
    public function exec(?Dataset $dataset = null): mixed
    {
        return $this->send($dataset);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $data = $this->requireData();

        return match (true) {
            $this->target !== null => MutationEncoder::updateOne('update', $data, $this->target),
            $this->where !== null => MutationEncoder::updateWhere($data, $this->where),
            $this->isForAll => MutationEncoder::updateAll($data),
            default => throw new QueryException('An update needs to know which nodes: for($node), where(…) or forAll().'),
        };
    }

    /** Core would leave out the target or the condition without a word. */
    private function refuseBoth(bool $hasOther): void
    {
        if ($hasOther) {
            throw new QueryException('An update is either for the nodes named with for() or forAll(), or for those that meet a where(); not both. For one node under a condition, look first whether it meets it.');
        }
    }
}

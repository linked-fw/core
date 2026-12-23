<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\MutationEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Condition as ModelCondition;
use Linked\Node;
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
     * @param Node|ContextNode<covariant Shape>|string $node
     */
    public function for(Node|ContextNode|string $node): static
    {
        $next = $this->withoutTarget();
        $next->target = Ids::ofTarget($node);

        return $next;
    }

    /** Every node of the shape. */
    public function forAll(): static
    {
        $next = $this->withoutTarget();
        $next->isForAll = true;

        return $next;
    }

    /**
     * Every node that meets a condition; written like {@see Select::where()}.
     *
     * @param \Closure(One<TShape>): Condition|string $condition
     */
    public function where(\Closure|string $condition, mixed ...$comparison): static
    {
        $next = $this->withoutTarget();
        $next->where = Comparison::condition($condition, array_values($comparison), $this->shape);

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

    private function withoutTarget(): static
    {
        $next = clone $this;
        $next->target = null;
        $next->where = null;
        $next->isForAll = false;

        return $next;
    }
}

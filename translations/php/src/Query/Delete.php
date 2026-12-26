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
use Linked\Model\ContextId;
use Linked\Model\Extensions;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Model\Scope;
use Linked\Node;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Result\DeleteResult;
use Linked\Result\GraphResult;
use Linked\Shape;
use Linked\Shapes;
use Linked\Transaction;

/**
 * Deletes nodes: `Person::delete($node)`, `Person::deleteWhere(…)`, `Person::deleteAll()`.
 *
 * @template TShape of Shape
 *
 * @template-covariant TResult of DeleteResult|GraphResult = DeleteResult|GraphResult
 */
class Delete extends Query
{
    /** @var list<NodeId|ContextId> */
    protected array $ids = [];

    private ?ModelCondition $where = null;
    private bool $isAll = false;
    private bool $keepsIncoming = false;

    /**
     * @internal
     *
     * @param NodeShape<TShape> $shape
     */
    final public function __construct(
        protected readonly NodeShape $shape,
        private readonly Scope $scope = new Scope(),
    ) {}

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T>                                                                              $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     * @param NodeReference|ContextNode<covariant Shape>|string|list<NodeReference|ContextNode<covariant Shape>|string> $nodes
     *
     * @return self<T, DeleteResult>
     */
    public static function of(string|NodeShape $shape, NodeReference|ContextNode|string|array $nodes = []): self
    {
        /** @var self<T, DeleteResult> $delete */
        $delete = new self(Members::shape($shape));

        return $delete->nodes($nodes);
    }

    /**
     * This node, or these.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string|list<NodeReference|ContextNode<covariant Shape>|string> $nodes
     */
    public function nodes(NodeReference|ContextNode|string|array $nodes): static
    {
        $this->refuseBoth($this->where !== null);
        $this->refuseSecond();
        $next = clone $this;
        $next->ids = array_map(Ids::toDelete(...), \is_array($nodes) ? $nodes : [$nodes]);

        return $next;
    }

    /**
     * Every node of the shape. It takes no nodes: for some, use {@see nodes()}.
     *
     * @param never ...$nodes
     */
    public function all(mixed ...$nodes): static
    {
        if ($nodes !== []) {
            throw new QueryException('Deleting all takes no nodes: it deletes every node of the shape. To delete some: Person::delete($nodes).');
        }
        $this->refuseWithoutShape('all()');
        $this->refuseBoth($this->where !== null);
        $this->refuseSecond();
        $next = clone $this;
        $next->isAll = true;

        return $next;
    }

    /**
     * Every node that meets a condition, written like {@see Select::where()}. With several calls, all have to hold.
     * After {@see all()} it is those of all nodes.
     *
     * @param \Closure(One<TShape>): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        $this->refuseWithoutShape('where()');
        $this->refuseBoth($this->ids !== []);
        $next = clone $this;
        $next->isAll = false;
        $next->where = Conditions::and($this->where, Callbacks::condition($condition, new One(new Path(scope: $this->scope), $this->shape), 'where()'));

        return $next;
    }

    /**
     * Leaves the links that other nodes have to these: they are written anew right after.
     *
     * @internal
     */
    final public function keepingIncoming(): static
    {
        $next = clone $this;
        $next->keepsIncoming = true;

        return $next;
    }

    /**
     * The answer: the nodes that were named, whether they were there or not. Which nodes a delete by a condition
     * took, or one of all, is not said: then there are none.
     *
     * @return TResult
     */
    public function exec(Dataset|Transaction|null $to = null): DeleteResult|GraphResult
    {
        // @phpstan-ignore return.type (the queries on graphs have an exec() of their own)
        return DeleteResult::of($this->send($to), $this->ids === [] ? null : array_map(static fn(NodeId|ContextId $node) => $node instanceof NodeId ? $node->id : QueryContext::idOf($node->name) ?? $node->name, $this->ids));
    }

    public function shape(): ?NodeShape
    {
        return $this->shape->isRoot() ? null : $this->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        return $dataset->deleteQuery($this);
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return [...$this->shape->isRoot() ? [QueryFeature::ShapelessDelete] : [], ...QueryFeature::ofAggregates(Conditions::aggregates($this->where)), ...Extensions::calledIn($this->where)];
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return match (true) {
            $this->where !== null => MutationEncoder::deleteWhere($this->shape, $this->where, $this->scope),
            $this->isAll => MutationEncoder::deleteAll($this->shape),
            $this->ids !== [] => MutationEncoder::deleteIds($this->shape, $this->ids, $this->keepsIncoming),
            default => throw new QueryException('A delete needs to know which nodes: delete($node), deleteWhere(…) or deleteAll().'),
        };
    }

    /** Core would forget the first without a word. */
    private function refuseSecond(): void
    {
        if ($this->ids !== [] || $this->isAll) {
            throw new QueryException('This query already says which nodes to delete; a second time would replace that. Name all of them at once: delete([$a, $b]).');
        }
    }

    /** Core would leave out the nodes or the condition without a word. */
    private function refuseBoth(bool $hasOther): void
    {
        if ($hasOther) {
            throw new QueryException('A delete is either of the nodes it is given (or all of them), or of those that meet a where(); not both. For one node, if it meets a condition: where(fn ($p) => $p->equals($node)->and(…)).');
        }
    }

    private function refuseWithoutShape(string $method): void
    {
        if ($this->shape->isRoot()) {
            throw new QueryException(\sprintf('Shape::delete() deletes the nodes it is given, whatever their type; %s needs a shape, like Person.', $method));
        }
    }
}

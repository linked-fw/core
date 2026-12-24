<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\MutationEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\NodeData;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;
use Linked\Shapes;

/**
 * Makes a node: `Person::create(['name' => 'Moa'])`.
 *
 * @template TShape of Shape
 */
class Create extends Query
{
    protected ?NodeData $data = null;

    /**
     * @internal
     *
     * @param NodeShape<TShape> $shape
     */
    final public function __construct(protected readonly NodeShape $shape) {}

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
     * The properties of the node. Replaces what was set before.
     *
     * A value is a scalar, a date, a node, a list of these, or an array that describes a new node. `null`
     * is no value.
     *
     * @param array<string, mixed>|\Closure(One<TShape>): array<string, mixed> $data
     */
    public function set(array|\Closure $data): static
    {
        $read = MutationData::read($data, $this->shape);
        $this->check($read);
        $next = clone $this;
        $next->data = $read;

        return $next;
    }

    /** The IRI of the new node, exactly as given: for a prefixed name, `Node::of('ex:moa')`. Without it, the store makes one. */
    public function withId(NodeReference|string $id): static
    {
        $next = clone $this;
        $next->data = $this->requireData()->withId($id instanceof NodeReference ? $id->iri() : $id);

        return $next;
    }

    /** The answer: the new node with what was set. */
    public function exec(?Dataset $dataset = null): mixed
    {
        return $this->send($dataset);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return MutationEncoder::create($this->requireData());
    }

    /** @internal */
    protected function check(NodeData $data): void
    {
        Validator::check($data, isComplete: true);
    }

    /** @internal */
    final protected function requireData(): NodeData
    {
        return $this->data ?? throw new QueryException('This create has no data yet. Give it with set([…]).');
    }
}

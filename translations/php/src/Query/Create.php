<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\MutationEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Extensions;
use Linked\Model\NodeData;
use Linked\Node;
use Linked\NodeReference;
use Linked\Result\GraphResult;
use Linked\Result\Row;
use Linked\Result\RowReader;
use Linked\Shape;
use Linked\Shapes;
use Linked\Transaction;

/**
 * Makes a node: `Person::create(['name' => 'Moa'])`.
 *
 * @template TShape of Shape
 *
 * @template-covariant TResult of Row<Shape>|GraphResult = Row<Shape>|GraphResult
 */
class Create extends Query
{
    /** @use GivenData<TShape> */
    use GivenData;

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     *
     * @return self<T, Row<T>>
     */
    public static function of(string|NodeShape $shape): self
    {
        /** @var self<T, Row<T>> */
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
        return $this->given($data);
    }

    /** The IRI of the new node, exactly as given: for a prefixed name, `Node::of('ex:moa')`. Without it, the store makes one. */
    public function withId(NodeReference|string $id): static
    {
        if ($this->mistake !== null) {
            return $this;
        }
        $next = clone $this;
        $next->data = $this->requireData()->withId($id instanceof NodeReference ? $id->iri() : $id);

        return $next;
    }

    /**
     * The answer: the new node, with its `id` and what was set.
     *
     * @return TResult
     */
    public function exec(Dataset|Transaction|null $to = null): Row|GraphResult
    {
        // @phpstan-ignore return.type (the queries on graphs have an exec() of their own)
        return RowReader::written($this->shape, $this->send($to), $this->data?->id);
    }

    public function shape(): ?NodeShape
    {
        return $this->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        return $dataset->createQuery($this);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $data = $this->requireData();
        $extensions = Extensions::calledIn($data);
        if ($extensions !== []) {
            // A create has no place to say so, and a store without the extension would not know.
            throw new QueryException(\sprintf('A create cannot call the functions of a query extension, and this one calls "%s". Create the node, then update it.', implode('" and "', $extensions)));
        }

        return MutationEncoder::create($data, $this->scope);
    }

    /** @internal */
    protected function check(NodeData $data): void
    {
        Validator::check($data, isComplete: true);
    }
}

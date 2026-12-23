<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\ContextId;
use Linked\Model\Value;
use Linked\Shape;

/**
 * A node that a query calls by name; see {@see QueryContext}.
 *
 * @template TShape of Shape
 */
final class ContextNode implements Operand
{
    use ExplainsMistakes;

    /**
     * @internal
     *
     * @param NodeShape<TShape>|null $shape
     */
    public function __construct(
        private readonly string $context,
        private readonly ?NodeShape $shape,
        private readonly ?string $label = null,
    ) {}

    /**
     * A property of the node.
     *
     * Only the last name of a path reaches the wire: `$user->bestFriend->name` is written as the name of
     * the user. That is how core writes it.
     */
    public function __get(string $name): Operand
    {
        if ($this->shape === null) {
            throw new QueryException(\sprintf(
                'To read "%s" off the context "%s", say what it is: QueryContext::get(\'%2$s\', Person::class).',
                $name,
                $this->context,
            ));
        }
        $property = Members::property($this->shape, $name);

        return $property->isRelation()
            ? new self($this->context, $property->valueNodeShape(), $property->label)
            : LiteralExpression::typed($property->literalType, new ContextId($this->context, $property->label));
    }

    public function __isset(string $name): bool
    {
        return $this->shape?->member($name) !== null;
    }

    /**
     * @internal
     *
     * @return NodeShape<TShape>|null
     */
    public function toShape(): ?NodeShape
    {
        return $this->shape;
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->toContext();
    }

    /** @internal */
    public function toContext(): ContextId
    {
        return new ContextId($this->context, $this->label);
    }

    protected function describe(): string
    {
        return \sprintf('the context "%s"', $this->context);
    }
}

<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\ContextId;
use Linked\Model\Value;
use Linked\Shape;

/**
 * What one and many nodes read off a context share.
 *
 * @template TShape of Shape
 *
 * @internal
 */
trait ReadsContext
{
    use ExplainsMistakes;

    /**
     * @internal
     *
     * @param NodeShape<TShape>|null $queryShape
     */
    public function __construct(
        private readonly ContextId $queryContext,
        private readonly ?NodeShape $queryShape,
    ) {}

    /**
     * A property of the node.
     *
     * Only the last name of a path reaches the wire: `$user->bestFriend->name` is written as the name of
     * the user. That is how core writes it.
     */
    public function __get(string $name): Operand
    {
        if ($this->queryShape === null) {
            throw new QueryException(\sprintf(
                'To read "%s" off the context "%s", say what it is: QueryContext::get(\'%2$s\', Person::class).',
                $name,
                $this->queryContext->name,
            ));
        }
        $property = Members::property($this->queryShape, $name);
        // Core cannot write a property of a node it does not have yet.
        $id = $this->queryContext->id ?? QueryContext::idOf($this->queryContext->name) ?? throw new QueryException(\sprintf(
            'To read "%s" off the context "%s", it has to have a value. Set it first: QueryContext::set(\'%2$s\', …).',
            $name,
            $this->queryContext->name,
        ));
        $value = new ContextId($this->queryContext->name, $property->label, $id, $property->datatype);
        $isMany = $this instanceof ContextNodes || $property->isMany();

        return match (true) {
            $property->isRelation() => $isMany ? new ContextNodes($value, $property->valueNodeShape()) : new ContextNode($value, $property->valueNodeShape()),
            default => $isMany ? new ContextLiterals($value) : LiteralExpression::typed($property->literalType, $value),
        };
    }

    public function __isset(string $name): bool
    {
        return $this->queryShape?->member($name) !== null;
    }

    /**
     * @internal
     *
     * @return NodeShape<TShape>|null
     */
    public function toShape(): ?NodeShape
    {
        return $this->queryShape;
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->queryContext;
    }

    protected function describe(): string
    {
        return \sprintf($this->queryContext->label === null ? 'the context "%s"' : 'the property "%2$s" of the context "%1$s"', $this->queryContext->name, $this->queryContext->label);
    }
}

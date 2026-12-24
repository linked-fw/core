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

    /** A property of the node. One of a node further on is not to be had: the wire format has one step here. */
    public function __get(string $name): Operand
    {
        if ($this->queryContext->property !== null) {
            throw new QueryException(\sprintf('"%s" cannot be read off %s: only the properties of the context itself can. Set another context for the node in between.', $name, $this->describe()));
        }
        if ($this->queryShape === null) {
            throw new QueryException(\sprintf(
                'To read "%s" off the context "%s", say what it is: QueryContext::get(\'%2$s\', Person::class).',
                $name,
                $this->queryContext->name,
            ));
        }
        $property = Members::property($this->queryShape, $name);
        $value = new ContextId($this->queryContext->name, $property, $this->queryContext->id);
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
        return \sprintf($this->queryContext->property?->label === null ? 'the context "%s"' : 'the property "%2$s" of the context "%1$s"', $this->queryContext->name, $this->queryContext->property?->label);
    }
}

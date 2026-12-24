<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\ContextId;
use Linked\Model\Operation;
use Linked\Model\Value;
use Linked\NodeReference;

/** The literals of a property of a context that has many. */
final class ContextLiterals implements Operand
{
    use ExplainsMistakes;

    /** @internal */
    public function __construct(private readonly ContextId $context) {}

    /** Whether one of them is the given value. */
    public function equals(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression(new Operation('=', Days::together([$this->context, Values::besideComputed($value, 'equals() on ' . $this->describe())])));
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->context;
    }

    protected function describe(): string
    {
        return \sprintf('the property "%s" of the context "%s" (many literals)', $this->context->label, $this->context->name);
    }
}

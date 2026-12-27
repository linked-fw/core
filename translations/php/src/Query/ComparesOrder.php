<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Operation;
use Linked\TypedLiteral;

/**
 * What values with an order have.
 *
 * @template TValue
 *
 * @internal
 */
trait ComparesOrder
{
    /** @param TValue|TypedLiteral|Operand $value */
    public function gt(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('>', 'gt', $value));
    }

    /** @param TValue|TypedLiteral|Operand $value */
    public function gte(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('>=', 'gte', $value));
    }

    /** @param TValue|TypedLiteral|Operand $value */
    public function lt(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('<', 'lt', $value));
    }

    /** @param TValue|TypedLiteral|Operand $value */
    public function lte(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('<=', 'lte', $value));
    }

    abstract private function operation(string $operation, string $method, mixed ...$arguments): Operation;
}

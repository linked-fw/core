<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\NodeReference;
use Linked\TypedLiteral;

/**
 * What gives a value of the type that a literal has itself.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|NodeReference
 *
 * @internal
 */
trait KeepsType
{
    /**
     * This value, or the given one where there is none.
     *
     * @param TValue|TypedLiteral|\BackedEnum|Operand $value
     */
    public function defaultTo(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $value): static
    {
        return $this->replacedBy($this->operation('COALESCE', 'defaultTo', $value));
    }

    /** The least value, over all results. */
    public function min(): static
    {
        return $this->replacedBy($this->operation('min', 'min'));
    }

    /** The greatest value, over all results. */
    public function max(): static
    {
        return $this->replacedBy($this->operation('max', 'max'));
    }

    /**
     * The value only where it meets a condition; for what is selected or sorted by.
     *
     * @param \Closure(static): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        return $this->filtered($condition, $this->replacedBy(...));
    }
}

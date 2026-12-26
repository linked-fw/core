<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\NodeReference;
use Linked\Query\BooleanExpression;
use Linked\Query\NumberExpression;
use Linked\Query\Operand;
use Linked\Query\TypedExpression;
use Linked\TypedLiteral;

/** What a property that is a {@see Span} can be asked in a query. */
final class SpanExpression extends TypedExpression
{
    public function overlaps(TypedLiteral|Operand $other): BooleanExpression
    {
        return $this->call(BooleanExpression::class, 'span.overlaps', $other);
    }

    public function measure(): NumberExpression
    {
        return $this->call(NumberExpression::class, 'span.measure');
    }

    public function widen(int|Operand $by): self
    {
        return $this->call(self::class, 'span.widen', $by);
    }

    public function hull(): self
    {
        return $this->call(self::class, 'span.hull');
    }

    /** Spans are the same when their numbers are, however they are written. */
    public function equals(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return $this->call(BooleanExpression::class, 'span.same', $value);
    }
}

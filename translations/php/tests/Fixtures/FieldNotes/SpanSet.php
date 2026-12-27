<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Query\LiteralSet;
use Linked\Query\TypedExpression;
use Linked\TypedLiteral;

/**
 * What a property with several values that are a {@see Span} can be asked.
 *
 * @extends LiteralSet<TypedLiteral, TypedExpression>
 */
final class SpanSet extends LiteralSet
{
    public function hull(): TypedExpression
    {
        return $this->call(TypedExpression::class, 'span.hull');
    }
}

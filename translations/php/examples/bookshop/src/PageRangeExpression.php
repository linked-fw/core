<?php

declare(strict_types=1);

namespace Bookshop;

use Linked\Query\BooleanExpression;
use Linked\Query\NumberExpression;
use Linked\Query\Operand;
use Linked\Query\TypedExpression;

/** What a query can ask of a property that is a {@see PageRange}. */
final class PageRangeExpression extends TypedExpression
{
    public function overlaps(PageRange|Operand $other): BooleanExpression
    {
        return $this->call(BooleanExpression::class, 'pages.overlaps', $other);
    }

    public function length(): NumberExpression
    {
        return $this->call(NumberExpression::class, 'pages.length');
    }
}

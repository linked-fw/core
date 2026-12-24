<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Count;
use Linked\Shape;

/**
 * The nodes that a relation of a context leads to: to count, or to compare something with.
 *
 * @template TShape of Shape
 */
final class ContextNodes implements Operand
{
    /** @use ReadsContext<TShape> */
    use ReadsContext;

    /** How many there are, in a condition. */
    public function size(): NumberExpression
    {
        return new NumberExpression(new Count($this->queryContext));
    }
}

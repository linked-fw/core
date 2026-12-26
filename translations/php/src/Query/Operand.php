<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Value;

/**
 * What can stand in an expression: a property, a computed value, a context.
 *
 * A loop over it is an error, not a loop over nothing.
 *
 * @extends \IteratorAggregate<never, never>
 */
interface Operand extends \IteratorAggregate
{
    /** @internal */
    public function toValue(): Value;
}

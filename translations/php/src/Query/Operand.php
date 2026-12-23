<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Value;

/** What can stand in an expression: a property, a computed value, a context. */
interface Operand
{
    /** @internal */
    public function toValue(): Value;
}

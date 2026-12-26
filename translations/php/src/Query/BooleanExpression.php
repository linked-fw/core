<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Meta\LiteralType;

/**
 * True or false: a boolean property, a comparison, or several joined.
 *
 * @extends LiteralExpression<bool>
 */
final class BooleanExpression extends LiteralExpression implements Condition
{
    /** @use KeepsType<bool> */
    use KeepsType;
    use BooleanMethods;

    /** @internal */
    public function toCondition(): \Linked\Model\Condition
    {
        return $this->value;
    }

    protected function type(): LiteralType
    {
        return LiteralType::Boolean;
    }
}

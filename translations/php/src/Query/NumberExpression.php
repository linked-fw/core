<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Meta\LiteralType;

/** @extends LiteralExpression<int|float> */
final class NumberExpression extends LiteralExpression
{
    /** @use KeepsType<int|float> */
    use KeepsType;
    /** @use ComparesOrder<int|float|\BackedEnum> */
    use ComparesOrder;
    use NumberMethods;

    protected function type(): LiteralType
    {
        return LiteralType::Number;
    }
}

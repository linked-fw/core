<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Meta\LiteralType;

/** @extends LiteralExpression<string> */
final class StringExpression extends LiteralExpression
{
    /** @use KeepsType<string> */
    use KeepsType;
    /** @use ComparesOrder<string|\BackedEnum> */
    use ComparesOrder;
    use StringMethods;

    protected function type(): LiteralType
    {
        return LiteralType::String;
    }
}

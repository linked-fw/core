<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\LiteralType;
use Linked\Model\Value;

/** @extends LiteralExpression<\DateTimeInterface> */
final class DateExpression extends LiteralExpression
{
    /** @use KeepsType<\DateTimeInterface> */
    use KeepsType;
    /** @use ComparesOrder<\DateTimeInterface> */
    use ComparesOrder;
    use DateMethods;

    protected function type(): LiteralType
    {
        return LiteralType::Date;
    }

    protected function operand(mixed $value, string $method): Value
    {
        if (\is_scalar($value)) {
            throw new QueryException(\sprintf('%s takes a DateTimeInterface, not %s: new \DateTimeImmutable(\'2020-01-31\').', $method, get_debug_type($value)));
        }

        return parent::operand($value, $method);
    }
}

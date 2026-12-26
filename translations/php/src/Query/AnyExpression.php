<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Meta\LiteralType;
use Linked\NodeReference;

/**
 * A literal of which the shape does not say the datatype. It has the methods of all of them.
 *
 * @extends LiteralExpression<scalar|\DateTimeInterface|NodeReference>
 */
final class AnyExpression extends LiteralExpression
{
    /** @use KeepsType<scalar|\DateTimeInterface|NodeReference> */
    use KeepsType;
    /** @use ComparesOrder<scalar|\DateTimeInterface|\BackedEnum> */
    use ComparesOrder;
    use BooleanMethods;
    use DateMethods;
    use NumberMethods;
    use StringMethods;

    protected function type(): LiteralType
    {
        return LiteralType::Any;
    }
}

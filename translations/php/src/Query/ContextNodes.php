<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Shape;

/**
 * The nodes that a relation of a context leads to: to compare something with, not to compare them.
 *
 * @template TShape of Shape
 */
final class ContextNodes implements Operand
{
    /** @use ReadsContext<TShape> */
    use ReadsContext;
}

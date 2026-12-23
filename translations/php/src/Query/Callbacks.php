<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Path;

/**
 * Runs the closures of a query.
 *
 * @internal
 */
final class Callbacks
{
    public static function condition(\Closure $callback, mixed $argument, string $method): \Linked\Model\Condition
    {
        return self::toCondition($callback($argument), $method);
    }

    public static function toCondition(mixed $result, string $method): \Linked\Model\Condition
    {
        if (!$result instanceof Condition) {
            throw new QueryException(\sprintf(
                '%s needs a condition, like $p->name->equals(\'Semmy\') or $p->friends->some(…); it got %s.',
                $method,
                get_debug_type($result),
            ));
        }
        $condition = $result->toCondition();
        if ($condition instanceof Path) {
            throw new QueryException(\sprintf('%s: "%s" alone is no condition. Write ->equals(true).', $method, $condition->labels()));
        }

        return $condition;
    }
}

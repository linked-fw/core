<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;

/**
 * Runs the closures of a query.
 *
 * @internal
 */
final class Callbacks
{
    /** @var list<mixed> what the closures that run now are given, the innermost last */
    private static array $open = [];

    public static function run(\Closure $callback, mixed $argument): mixed
    {
        self::$open[] = $argument;
        try {
            return $callback($argument);
        } finally {
            array_pop(self::$open);
        }
    }

    /**
     * What the closure around is given: a node, but of groups a field.
     *
     * @param string $method what is refused outside a closure
     */
    public static function around(string $method): mixed
    {
        return self::$open === [] ? throw new QueryException(\sprintf(
            '%s is a set inside the closure of another query: Person::select(fn($p) => [\'articles\' => Article::match(fn($a) => $a->author->equals($p))]). On its own, use select() and where().',
            $method,
        )) : self::$open[array_key_last(self::$open)];
    }

    public static function condition(\Closure $callback, mixed $argument, string $method): \Linked\Model\Condition
    {
        return self::toCondition(self::run($callback, $argument), $method);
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
        Values::refuseNoCondition($condition, $method);

        return $condition;
    }
}

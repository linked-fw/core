<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Count;
use Linked\Model\Literal;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\Node;

/**
 * Turns what a developer writes into values of the query model.
 *
 * @internal
 */
final class Values
{
    public static function of(mixed $value, string $method): Value
    {
        return match (true) {
            $value instanceof Operand => self::usable($value->toValue(), $method),
            $value instanceof Node => new NodeId($value->id),
            $value instanceof \BackedEnum => new Literal($value->value),
            \is_float($value) && !is_finite($value) => throw new QueryException(\sprintf('%s: %s is no number that can be written.', $method, var_export($value, true))),
            \is_scalar($value), $value instanceof \DateTimeInterface => new Literal($value),
            $value === null => throw new QueryException(\sprintf('%s does not take null. To ask whether there is a value, use isDefined() or isNotDefined().', $method)),
            $value instanceof QuantifierCondition => throw new QueryException(\sprintf(
                '%s does not take a condition on related nodes (some, every, none). Such a one can only be joined to others, with and() and or(), or turned around with not().',
                $method,
            )),
            default => throw new QueryException(\sprintf('%s does not take %s.', $method, get_debug_type($value))),
        };
    }

    /**
     * @param iterable<mixed> $values
     *
     * @return list<Value>
     */
    public static function each(iterable $values, string $method): array
    {
        $result = [];
        foreach ($values as $value) {
            $result[] = self::of($value, $method);
        }

        return $result;
    }

    /** Refuses a node where a string was given for it. */
    public static function node(mixed $value, string $method): Value
    {
        if (\is_scalar($value) || $value instanceof \DateTimeInterface) {
            throw new QueryException(\sprintf(
                '%s compares nodes, and %s is none. Write new Node(\'https://…\'), or Node::of(\'ex:name\') for a prefixed name.',
                $method,
                \is_string($value) ? '"' . $value . '"' : get_debug_type($value),
            ));
        }

        return self::of($value, $method);
    }

    /** A filter inside a path has no place in an expression; writing it without would change the question. */
    public static function usable(Value $value, string $method): Value
    {
        $path = $value instanceof Count ? $value->path : $value;
        if ($path instanceof Path && $path->filter !== null) {
            throw new QueryException(\sprintf(
                '%s cannot work on the filtered path "%s": where() inside a path is for what is selected or sorted by. Use some() with both conditions.',
                $method,
                $path->labels(),
            ));
        }

        return $value;
    }
}

<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\Condition;
use Linked\Model\Path;

/**
 * Conditions written without a closure: `where('name', 'Semmy')`, `where('birthDate', '<', $date)`.
 *
 * @internal
 */
final class Comparison
{
    private const METHODS = [
        '=' => 'equals',
        '!=' => 'notEquals',
        '<>' => 'notEquals',
        '<' => 'lt',
        '<=' => 'lte',
        '>' => 'gt',
        '>=' => 'gte',
        'in' => 'oneOf',
        'not in' => 'notOneOf',
    ];

    /** @param list<mixed> $comparison an operator and a value, or a value */
    public static function condition(\Closure|string $condition, array $comparison, NodeShape $shape): Condition
    {
        if ($condition instanceof \Closure) {
            return $comparison === []
                ? Callbacks::condition($condition, new One(new Path(), $shape), 'where()')
                : throw new QueryException('A condition written as a closure takes no operator or value beside it.');
        }

        return self::compare(Members::path($shape, $condition), $comparison, \sprintf('where(\'%s\', …)', $condition));
    }

    /** @param list<mixed> $comparison an operator and a value, or a value */
    public static function compare(object $left, array $comparison, string $where): Condition
    {
        [$operator, $value] = match (\count($comparison)) {
            1 => ['=', $comparison[0]],
            2 => $comparison,
            default => throw new QueryException(\sprintf('%s needs a value, or an operator and a value.', $where)),
        };
        $method = \is_string($operator) ? self::METHODS[strtolower($operator)] ?? null : null;
        if ($method === null) {
            throw new QueryException(\sprintf('%s: the operator is one of %s.', $where, implode(', ', array_keys(self::METHODS))));
        }
        $compare = [$left, $method];
        // A method that is not there explains itself, and so can always be called.
        \assert(\is_callable($compare));

        return Callbacks::toCondition($compare($value), $where);
    }
}

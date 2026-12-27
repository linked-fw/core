<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\NodeReference;
use Linked\TypedLiteral;

/** Values that do not start from a property. */
final class Expr
{
    /** The moment the query runs. */
    public static function now(): DateExpression
    {
        return new DateExpression(new Operation('NOW'));
    }

    /** How many nodes there are; in a grouped select, in each group. */
    public static function count(): NumberExpression
    {
        return new NumberExpression(new Operation('count', [new Path()]));
    }

    public static function concat(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand ...$parts): StringExpression
    {
        return new StringExpression(self::ofSeveral('CONCAT', 'Expr::concat()', array_values($parts)));
    }

    /** The first of the values that is there. */
    public static function firstDefined(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand ...$values): AnyExpression
    {
        return new AnyExpression(self::ofSeveral('COALESCE', 'Expr::firstDefined()', array_values($values)));
    }

    /** One value where a condition holds, another where it does not. */
    public static function ifThen(
        BooleanExpression|QuantifierCondition $condition,
        string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand $then,
        string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand $else,
    ): AnyExpression {
        Values::refuseNoCondition($condition, 'Expr::ifThen()', isPart: true);

        return new AnyExpression(new Operation('IF', Days::together(self::values([$condition, $then, $else], 'Expr::ifThen()'))));
    }

    /**
     * The opposite of a condition, the same as `$condition->not()`.
     *
     * @template T of BooleanExpression|QuantifierCondition
     *
     * @param T $condition
     *
     * @return T
     */
    public static function not(BooleanExpression|QuantifierCondition $condition): BooleanExpression|QuantifierCondition
    {
        Values::refuseNoCondition($condition, 'Expr::not()', isPart: true);

        // @phpstan-ignore return.type (each kind gives its own)
        return $condition->not();
    }

    /** @param list<mixed> $values */
    private static function ofSeveral(string $operation, string $method, array $values): Operation
    {
        if (\count($values) < 2) {
            throw new QueryException(\sprintf('%s needs at least two values.', $method));
        }

        return new Operation($operation, $operation === 'COALESCE' ? Days::together(self::values($values, $method)) : self::values($values, $method));
    }

    /**
     * @param list<mixed> $values
     *
     * @return list<Value>
     */
    private static function values(array $values, string $method): array
    {
        return array_map(static fn(mixed $value) => Values::of($value, $method), $values);
    }
}

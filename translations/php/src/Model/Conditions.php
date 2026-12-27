<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Extension\QueryExtensions;

/** Operations on conditions as data. */
final class Conditions
{
    /** The opposite, as the methods of the query language write it. */
    public static function not(Condition $condition): Condition
    {
        return match (true) {
            $condition instanceof Quantifier => $condition->not(),
            $condition instanceof Chain => self::notChain($condition),
            $condition instanceof Value => new Operation('not', [$condition]),
            default => throw new \LogicException('Unknown condition ' . $condition::class),
        };
    }

    private static function notChain(Chain $chain): Chain
    {
        return $chain->with(
            $chain->first->not(),
            static fn(Link $link) => new Link($link->operator === 'and' ? 'or' : 'and', self::unwrapNot($link->condition) ?? self::not($link->condition)),
        );
    }

    /** What is negated, for a value that is `not x`. */
    public static function unwrapNot(Condition $condition): ?Value
    {
        return $condition instanceof Operation && $condition->name === 'not' ? $condition->arguments[0] : null;
    }

    /** A condition added to what has to hold already. */
    public static function and(?Condition $already, Condition $condition): Condition
    {
        return $already === null ? $condition : self::join('and', $already, $condition);
    }

    /** `a and b` or `a or b`; a quantifier among them comes first, as the wire format needs. */
    public static function join(string $operator, Condition $a, Condition $b): Condition
    {
        \assert($operator === 'and' || $operator === 'or');
        if ($a instanceof Value) {
            return $b instanceof Value ? new Operation($operator, [$a, $b]) : self::join($operator, $b, $a);
        }

        return match (true) {
            $a instanceof Quantifier => Chain::of($a, new Link($operator, $b)),
            $a instanceof Chain => $a->to(new Link($operator, $b)),
            default => throw new \LogicException('Unknown condition ' . $a::class),
        };
    }

    /**
     * The aggregates that a condition uses, those of extensions and in quantifiers included.
     *
     * @return array<string, true>
     */
    public static function aggregates(?Condition $condition): array
    {
        // With a loop, not a callback for each level: conditions can be nested thousands deep.
        $found = [];
        $open = [$condition];
        while ($open !== []) {
            $next = array_pop($open);
            if ($next instanceof Operation) {
                $found += self::isAggregate($next) ? [$next->name => true] : [];
                array_push($open, ...$next->arguments);
            } elseif ($next instanceof Count) {
                $found += ['count' => true];
            } elseif ($next instanceof Quantifier) {
                $open[] = $next->condition;
            } elseif ($next instanceof Chain) {
                array_push($open, $next->first, ...array_column($next->links, 'condition'));
            }
        }

        return $found;
    }

    public static function isAggregate(Operation $operation): bool
    {
        return \in_array($operation->name, ['min', 'max', 'count'], true) || QueryExtensions::hasAggregate($operation->name);
    }
}

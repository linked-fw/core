<?php

declare(strict_types=1);

namespace Linked\Model;

/** Operations on conditions as data. */
final class Conditions
{
    /** The opposite, as the methods of the query language write it. */
    public static function not(Condition $condition): Condition
    {
        return match (true) {
            $condition instanceof Quantifier => new Quantifier($condition->path, $condition->member, $condition->condition, !$condition->negated),
            $condition instanceof Chain => self::notChain($condition),
            $condition instanceof Value => new Operation('not', [$condition]),
            default => throw new \LogicException('Unknown condition ' . $condition::class),
        };
    }

    private static function notChain(Chain $chain): Chain
    {
        return new Chain(
            new Quantifier($chain->first->path, $chain->first->member, $chain->first->condition, !$chain->first->negated),
            array_map(
                static fn(Link $link) => new Link($link->operator === 'and' ? 'or' : 'and', self::unwrapNot($link->condition) ?? self::not($link->condition)),
                $chain->links,
            ),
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
            $a instanceof Quantifier => new Chain($a, [new Link($operator, $b)]),
            $a instanceof Chain => new Chain($a->first, [...$a->links, new Link($operator, $b)]),
            default => throw new \LogicException('Unknown condition ' . $a::class),
        };
    }

    /**
     * The aggregates of the given names that a condition uses, quantifiers included.
     *
     * @param list<string> $names
     *
     * @return array<string, true>
     */
    public static function aggregates(?Condition $condition, array $names = ['min', 'max', 'count']): array
    {
        // With a loop, not a callback for each level: conditions can be nested thousands deep.
        $found = [];
        $open = [$condition];
        while ($open !== []) {
            $next = array_pop($open);
            if ($next instanceof Operation) {
                $found += \in_array($next->name, $names, true) ? [$next->name => true] : [];
                array_push($open, ...$next->arguments);
            } elseif ($next instanceof Count) {
                $found += \in_array('count', $names, true) ? ['count' => true] : [];
            } elseif ($next instanceof Quantifier) {
                $open[] = $next->condition;
            } elseif ($next instanceof Chain) {
                array_push($open, $next->first, ...array_column($next->links, 'condition'));
            }
        }

        return $found;
    }
}

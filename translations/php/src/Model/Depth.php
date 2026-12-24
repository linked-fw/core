<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Exception\QueryException;

/**
 * How deep a query is nested.
 *
 * PHP frees nested objects with a call for each level, on the stack of the process. Some ten thousands of
 * levels end that stack, and the process with it; so there is a limit before.
 */
final class Depth
{
    public const MOST = 20_000;

    /** The depth of what holds these parts. */
    public static function above(Condition|Value|Field|Selection|NodeData|ListValue|SetChange|Cleared|null ...$parts): int
    {
        $depth = 1;
        foreach ($parts as $part) {
            $depth = max($depth, self::of($part) + 1);
        }

        return self::checked($depth);
    }

    public static function checked(int $depth): int
    {
        return $depth <= self::MOST ? $depth : throw new QueryException(\sprintf(
            'This is nested more than %d deep, which can end the PHP process. For many values of one property use oneOf(), and split what is left into several queries.',
            self::MOST,
        ));
    }

    private static function of(Condition|Value|Field|Selection|NodeData|ListValue|SetChange|Cleared|null $part): int
    {
        return match (true) {
            $part instanceof Operation, $part instanceof Quantifier, $part instanceof Chain,
            $part instanceof Path, $part instanceof Selection, $part instanceof NodeData => $part->depth,
            $part instanceof Count => self::of($part->path),
            $part instanceof ComputedField => self::of($part->value),
            $part instanceof PathField => max($part->path->depth, self::of($part->selection)),
            $part instanceof ListValue => self::deepest($part->items),
            $part instanceof SetChange => self::deepest($part->add ?? []),
            default => 0,
        };
    }

    /** @param list<Value|NodeData> $items */
    private static function deepest(array $items): int
    {
        $depth = 0;
        foreach ($items as $item) {
            $depth = max($depth, self::of($item));
        }

        return $depth;
    }
}

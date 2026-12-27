<?php

declare(strict_types=1);

namespace Linked\Model;

/** The query extensions that a query calls. */
final class Extensions
{
    /**
     * @param Condition|Value|Field|Selection|NodeData|ListValue|SetChange|Cleared|null ...$parts of a query
     *
     * @return list<string> their names, sorted
     */
    public static function calledIn(Condition|Value|Field|Selection|NodeData|ListValue|SetChange|Cleared|null ...$parts): array
    {
        // With a loop, not a call for each level: conditions can be nested thousands deep.
        $found = [];
        while ($parts !== []) {
            $part = array_pop($parts);
            if ($part instanceof Operation && str_contains($part->name, '.')) {
                $found[explode('.', $part->name)[0]] = true;
            }
            array_push($parts, ...match (true) {
                $part instanceof Operation => $part->arguments,
                $part instanceof Path => [$part->filter?->condition],
                $part instanceof Count => [$part->path],
                $part instanceof Quantifier => [$part->path, $part->condition],
                $part instanceof Chain => [$part->first, ...array_column($part->links, 'condition')],
                $part instanceof ComputedField => [$part->value],
                $part instanceof PathField => [$part->path, $part->selection],
                $part instanceof Selection => $part->fields,
                $part instanceof NodeData => array_column($part->values, 1),
                $part instanceof ListValue => $part->items,
                $part instanceof SetChange => $part->add ?? [],
                default => [],
            });
        }
        ksort($found, \SORT_STRING);

        return array_map(strval(...), array_keys($found));
    }
}

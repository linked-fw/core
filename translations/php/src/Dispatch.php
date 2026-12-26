<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;
use Linked\Query\Query;

/**
 * Sends a query to a dataset, unless it needs what that does not support.
 *
 * @internal
 */
final class Dispatch
{
    public static function to(Dataset $dataset, Query $query): mixed
    {
        self::check($dataset, $query);

        return $query->sendTo($dataset);
    }

    public static function check(Dataset $dataset, Query $query): void
    {
        $supported = $dataset->supports();
        $missing = array_filter($query->features(), static fn(QueryFeature|string $feature) => !\in_array($feature, $supported, true));
        if ($missing !== []) {
            throw new QueryException(\sprintf(
                'This query needs %s, which %s does not say it supports. It was not sent: an answer without that would look real. Use a dataset that has it, or name it in supports() once this one does.',
                implode(' and ', array_map(static fn(string $name) => "'$name'", QueryFeature::names(array_values($missing)))),
                self::nameOf($dataset),
            ));
        }
    }

    /** What to call a dataset in messages. */
    public static function nameOf(Dataset $dataset): string
    {
        return $dataset instanceof \Stringable ? (string) $dataset : (new \ReflectionClass($dataset))->getShortName();
    }
}

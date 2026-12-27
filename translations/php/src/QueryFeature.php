<?php

declare(strict_types=1);

namespace Linked;

/** What a dataset may or may not be able to answer. It says so in {@see Dataset::supports()}. */
enum QueryFeature: string
{
    case GroupBy = 'groupBy';
    case Min = 'min';
    case Max = 'max';
    /** Paths of a selection that end at the same node: `sharedAs()`. */
    case SharedNodes = 'sharedNodes';
    /** Deleting nodes whatever their shape: `Shape::delete($node)`. */
    case ShapelessDelete = 'shapelessDelete';
    /** Reading triples by predicate or by the node they point to. */
    case TriplesPattern = 'triplesPattern';
    /** Without it, a question is sent as a select of one row. */
    case Ask = 'ask';
    case Triples = 'triples';
    /** Which terms of a list occur. */
    case TriplesTerms = 'triplesTerms';
    case Transactions = 'transactions';

    /**
     * What a query needs that uses these aggregates. A count needs nothing.
     *
     * @internal
     *
     * @param array<string, true> $aggregates by name
     *
     * @return list<self>
     */
    public static function ofAggregates(array $aggregates): array
    {
        return array_values(array_filter([self::Min, self::Max], static fn(self $feature) => isset($aggregates[$feature->value])));
    }

    /**
     * As the wire and messages have them.
     *
     * @internal
     *
     * @param list<self|string> $features
     *
     * @return list<string>
     */
    public static function names(array $features): array
    {
        return array_map(static fn(self|string $feature) => $feature instanceof self ? $feature->value : $feature, $features);
    }
}

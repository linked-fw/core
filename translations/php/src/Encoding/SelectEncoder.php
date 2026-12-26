<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Condition;
use Linked\Model\Conditions;
use Linked\Model\ContextId;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Model\SelectQuery;
use Linked\Model\Value;
use Linked\Query\Ids;
use Linked\QueryFeature;
use Linked\Wire;

/**
 * Selects, grouped selects, counts and asks as JSON.
 *
 * @internal
 */
final class SelectEncoder
{
    public static function select(SelectQuery $query): JsonObject
    {
        $fields = [...($query->fields ?? []), ...$query->preloads];
        $computed = array_column(QueryFeature::ofAggregates([
            ...SelectionEncoder::aggregates($fields),
            ...Conditions::aggregates($query->where),
        ]), 'value');
        $operation = ['op' => 'select', 'requires' => $query->groupBy === null ? $computed : [QueryFeature::GroupBy->value, ...$computed]];
        $where = self::target($query);
        $at = self::start($query);

        return JsonObject::ofPresent([
            'v' => Wire::VERSION,
            'shape' => $query->shape->id,
            ...($computed === [] ? [] : $operation),
            'fields' => $query->fields === null && $fields === [] ? null : SelectionEncoder::fields($fields, $at),
            'limit' => $query->limit,
            'offset' => $query->offset,
            'subject' => $where['subject'],
            'subjects' => $where['subjects'],
            'one' => $query->isOne ? true : null,
            'where' => $where['where'],
            'sortBy' => $query->orderBy === null ? null : self::sortKeys($query->orderBy, $query),
            'minusEntries' => $where['minusEntries'],
            'nullSubject' => $where['nullSubject'],
            'graphs' => $where['graphs'],
            ...($query->groupBy !== null && $computed === [] ? $operation : []),
            'groupBy' => $query->groupBy,
            'having' => $query->having === null ? null : ExpressionEncoder::condition($query->having, $at),
            'groupOrderBy' => $query->groupOrderBy === [] ? null : array_map(
                static fn(array $key) => new JsonObject(['field' => $key[0], 'direction' => $key[1]]),
                $query->groupOrderBy,
            ),
        ]);
    }

    /** @return list<QueryFeature> what a dataset needs to support to answer it */
    public static function features(SelectQuery $query): array
    {
        return [
            ...$query->groupBy === null ? [] : [QueryFeature::GroupBy],
            ...QueryFeature::ofAggregates([
                ...SelectionEncoder::aggregates([...($query->fields ?? []), ...$query->preloads]),
                ...Conditions::aggregates($query->where),
                ...Conditions::aggregates($query->having),
            ]),
        ];
    }

    public static function count(SelectQuery $query): JsonObject
    {
        return self::summary('count', $query, $query->shape->id);
    }

    public static function ask(SelectQuery $query): JsonObject
    {
        // On the root shape: whether the node is there at all, of whatever type.
        return self::summary('ask', $query, $query->shape->isRoot() ? null : $query->shape->id);
    }

    private static function summary(string $operation, SelectQuery $query, ?string $shape): JsonObject
    {
        // Neither says which aggregates its `where` uses.
        return JsonObject::ofPresent([
            'v' => Wire::VERSION,
            'op' => $operation,
            'shape' => $shape,
            ...self::target($query),
        ]);
    }

    /**
     * What says which nodes a query is about.
     *
     * @return array{subject: mixed, subjects: mixed, where: mixed, minusEntries: mixed, nullSubject: mixed, graphs: mixed}
     */
    private static function target(SelectQuery $query): array
    {
        $at = self::start($query);

        return [
            'subject' => $query->subject === null ? null : self::subject($query->subject),
            'subjects' => $query->subjects === null ? null : array_map(Ids::text(...), $query->subjects),
            'where' => $query->where === null ? null : ExpressionEncoder::condition($query->where, $at),
            'minusEntries' => $query->minus === [] ? null : array_map(static fn(mixed $entry) => self::minus($entry, $at), $query->minus),
            'nullSubject' => $query->isForNobody || $query->subjects === [] ? true : null,
            'graphs' => $query->graphs === [] ? null : $query->graphs,
        ];
    }

    private static function start(SelectQuery $query): Scopes
    {
        return Scopes::of($query->shape, $query->scopes);
    }

    public static function subject(NodeId|ContextId $subject): string|JsonObject
    {
        return $subject instanceof NodeId ? $subject->id : new JsonObject(['@ctx' => $subject->name]);
    }

    /**
     * @param list<Value> $keys
     *
     * @return list<JsonObject>
     */
    private static function sortKeys(array $keys, SelectQuery $query): array
    {
        $at = self::start($query);

        return array_map(static function (Value $key) use ($query, $at): JsonObject {
            if (!$key instanceof Path) {
                return new JsonObject(['value' => ExpressionEncoder::value($key, $at), 'direction' => $query->direction]);
            }
            $filter = SelectionEncoder::filter($key, $at, isOrder: true);

            return new JsonObject([
                ExpressionEncoder::path($key, $at) => $filter === [] ? $query->direction : new JsonObject(['direction' => $query->direction, ...$filter]),
            ]);
        }, $keys);
    }

    /** @param NodeShape|Condition|list<Path> $entry */
    private static function minus(NodeShape|Condition|array $entry, Scopes $at): JsonObject
    {
        return match (true) {
            $entry instanceof NodeShape => new JsonObject(['shapeId' => $entry->id]),
            $entry instanceof Condition => new JsonObject(['where' => ExpressionEncoder::condition($entry, $at)]),
            default => new JsonObject(['propertyPaths' => array_map(
                static fn(Path $path) => [...$at->start($path)[0], ...array_map(static fn($segment) => $segment->id, $path->segments)],
                $entry,
            )]),
        };
    }
}

<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Condition;
use Linked\Model\Conditions;
use Linked\Model\ContextId;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Model\SelectQuery;
use Linked\Model\Value;
use Linked\Query\QueryContext;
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
        $aggregates = [
            ...SelectionEncoder::aggregates($fields),
            ...Conditions::aggregates($query->where),
        ];
        $computed = array_values(array_filter(['min', 'max'], static fn(string $name) => isset($aggregates[$name])));
        $operation = ['op' => 'select', 'requires' => $query->groupBy === null ? $computed : ['groupBy', ...$computed]];
        $where = self::target($query);

        return JsonObject::ofPresent([
            'v' => Wire::VERSION,
            'shape' => $query->shape->id,
            ...($computed === [] ? [] : $operation),
            'fields' => $query->fields === null && $fields === [] ? null : SelectionEncoder::fields($fields, $query->shape),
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
            'having' => $query->having === null ? null : ExpressionEncoder::condition($query->having, $query->shape),
            'groupOrderBy' => $query->groupOrderBy === [] ? null : array_map(
                static fn(array $key) => new JsonObject(['field' => $key[0], 'direction' => $key[1]]),
                $query->groupOrderBy,
            ),
        ]);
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
        return [
            'subject' => $query->subject === null ? null : self::subject($query->subject),
            'subjects' => $query->subjects === [] ? null : array_map(self::idOf(...), $query->subjects),
            'where' => $query->where === null ? null : ExpressionEncoder::condition($query->where, $query->shape),
            'minusEntries' => $query->minus === [] ? null : array_map(static fn(mixed $entry) => self::minus($entry, $query->shape), $query->minus),
            'nullSubject' => $query->isForNobody ? true : null,
            'graphs' => $query->graphs === [] ? null : $query->graphs,
        ];
    }

    /** A context that has a value is written as that node, one that has none by its name. */
    public static function subject(NodeId|ContextId $subject): string|JsonObject
    {
        return $subject instanceof NodeId
            ? $subject->id
            : QueryContext::idOf($subject->name) ?? new JsonObject(['@ctx' => $subject->name]);
    }

    /** The IRI of one of several subjects: there a context that has no value yet has no form. */
    public static function idOf(NodeId|ContextId $node): string
    {
        return $node instanceof NodeId ? $node->id : QueryContext::idOf($node->name) ?? throw new QueryException(\sprintf(
            'The context "%s" has no value yet, and this place needs its IRI. Set it first: QueryContext::set(\'%1$s\', …).',
            $node->name,
        ));
    }

    /**
     * @param list<Value> $keys
     *
     * @return list<JsonObject>
     */
    private static function sortKeys(array $keys, SelectQuery $query): array
    {
        return array_map(static function (Value $key) use ($query): JsonObject {
            if (!$key instanceof Path) {
                return new JsonObject(['value' => ExpressionEncoder::value($key, null), 'direction' => $query->direction]);
            }
            $filter = SelectionEncoder::filter($key, $query->shape);

            return new JsonObject([
                ExpressionEncoder::path($key, $query->shape) => $filter === [] ? $query->direction : new JsonObject(['direction' => $query->direction, ...$filter]),
            ]);
        }, $keys);
    }

    /** @param NodeShape|Condition|list<Path> $entry */
    private static function minus(NodeShape|Condition|array $entry, NodeShape $shape): JsonObject
    {
        return match (true) {
            $entry instanceof NodeShape => new JsonObject(['shapeId' => $entry->id]),
            $entry instanceof Condition => new JsonObject(['where' => ExpressionEncoder::condition($entry, $shape)]),
            default => new JsonObject(['propertyPaths' => array_map(
                static fn(Path $path) => array_map(static fn($segment) => $segment->id, $path->segments),
                $entry,
            )]),
        };
    }
}

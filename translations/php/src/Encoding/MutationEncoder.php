<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Cleared;
use Linked\Model\Condition;
use Linked\Model\ContextId;
use Linked\Model\ListValue;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Model\SetChange;
use Linked\Model\Value;
use Linked\Query\Ids;
use Linked\Wire;

/**
 * Creates, updates, upserts and deletes as JSON.
 *
 * @internal
 */
final class MutationEncoder
{
    public static function create(NodeData $data): JsonObject
    {
        return self::envelope('create', $data->shape, ['data' => self::node($data, $data->shape)]);
    }

    /** @param 'update'|'upsert' $operation */
    public static function updateOne(string $operation, NodeData $data, NodeId|ContextId $target): JsonObject
    {
        return self::envelope($operation, $data->shape, ['mode' => 'for', 'data' => self::node($data, $data->shape), 'targetId' => SelectEncoder::subject($target)]);
    }

    public static function updateWhere(NodeData $data, Condition $where): JsonObject
    {
        return self::envelope('update', $data->shape, ['mode' => 'where', 'data' => self::node($data, $data->shape), 'where' => ExpressionEncoder::condition($where, $data->shape)]);
    }

    public static function updateAll(NodeData $data): JsonObject
    {
        return self::envelope('update', $data->shape, ['mode' => 'forAll', 'data' => self::node($data, $data->shape)]);
    }

    /** @param list<NodeId|ContextId> $ids */
    public static function deleteIds(NodeShape $shape, array $ids, bool $keepsIncoming = false): JsonObject
    {
        // On the root shape: nodes of whatever type.
        return self::envelope('delete', $shape->isRoot() ? null : $shape, [
            'mode' => $shape->isRoot() ? 'shapeless' : 'ids',
            'ids' => array_map(static fn(NodeId|ContextId $id) => $id instanceof NodeId ? $id->id : ExpressionEncoder::value($id, $shape), $ids),
            'keepIncoming' => $keepsIncoming ?: null,
        ]);
    }

    public static function deleteWhere(NodeShape $shape, Condition $where): JsonObject
    {
        return self::envelope('delete', $shape, ['mode' => 'where', 'where' => ExpressionEncoder::condition($where, $shape)]);
    }

    public static function deleteAll(NodeShape $shape): JsonObject
    {
        return self::envelope('delete', $shape, ['mode' => 'all']);
    }

    /** @param array<string, mixed> $rest */
    private static function envelope(string $operation, ?NodeShape $shape, array $rest): JsonObject
    {
        return JsonObject::ofPresent(['v' => Wire::VERSION, 'op' => $operation, 'shape' => $shape?->id, ...$rest]);
    }

    /** @param NodeShape $start the shape of the node that is changed, where the paths start */
    private static function node(NodeData $node, NodeShape $start): JsonObject
    {
        $members = [];
        if ($node->id !== null) {
            $members['__id'] = $node->id;
        }
        if ($node->namesShape) {
            $members['__shape'] = $node->shape->id;
        }
        foreach ($node->values as [$property, $value]) {
            $members[$property->label] = self::value($value, $start);
        }

        return new JsonObject($members);
    }

    /**
     * @param list<Value|NodeData> $values
     *
     * @return list<mixed>
     */
    private static function values(array $values, NodeShape $start): array
    {
        $result = [];
        foreach ($values as $value) {
            $result[] = self::value($value, $start);
        }

        return $result;
    }

    private static function value(Value|NodeData|ListValue|SetChange|Cleared $value, NodeShape $start): mixed
    {
        return match (true) {
            $value instanceof NodeData => self::node($value, $start),
            $value instanceof ListValue => new JsonObject(['@list' => self::values($value->items, $start)]),
            $value instanceof Cleared => new JsonObject(['@unset' => true]),
            $value instanceof SetChange => JsonObject::ofPresent([
                '@add' => $value->add === null ? null : self::values($value->add, $start),
                '@remove' => $value->remove === null ? null : array_map(Ids::text(...), $value->remove),
            ]),
            default => ExpressionEncoder::value($value, $start),
        };
    }
}

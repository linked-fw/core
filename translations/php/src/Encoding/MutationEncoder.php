<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Cleared;
use Linked\Model\Condition;
use Linked\Model\ContextId;
use Linked\Model\Extensions;
use Linked\Model\ListValue;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Model\Scope;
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
    public static function create(NodeData $data, Scope $scope): JsonObject
    {
        return self::envelope('create', $data->shape, ['data' => self::data($data, $scope)]);
    }

    /** @param 'update'|'upsert' $operation */
    public static function updateOne(string $operation, NodeData $data, NodeId|ContextId $target, Scope $scope): JsonObject
    {
        return self::envelope($operation, $data->shape, ['mode' => 'for', 'data' => self::data($data, $scope), 'targetId' => SelectEncoder::subject($target)], Extensions::calledIn($data));
    }

    public static function updateWhere(NodeData $data, Condition $where, Scope $scope): JsonObject
    {
        return self::envelope('update', $data->shape, ['mode' => 'where', 'data' => self::data($data, $scope), 'where' => ExpressionEncoder::condition($where, Scopes::of($data->shape, [$scope]))], Extensions::calledIn($data, $where));
    }

    public static function updateAll(NodeData $data, Scope $scope): JsonObject
    {
        return self::envelope('update', $data->shape, ['mode' => 'forAll', 'data' => self::data($data, $scope)], Extensions::calledIn($data));
    }

    /** @param list<NodeId|ContextId> $ids */
    public static function deleteIds(NodeShape $shape, array $ids, bool $keepsIncoming = false): JsonObject
    {
        // On the root shape: nodes of whatever type.
        return self::envelope('delete', $shape->isRoot() ? null : $shape, [
            'mode' => $shape->isRoot() ? 'shapeless' : 'ids',
            'ids' => array_map(static fn(NodeId|ContextId $id) => $id instanceof NodeId ? $id->id : ExpressionEncoder::value($id, Scopes::of($shape)), $ids),
            'keepIncoming' => $keepsIncoming ?: null,
        ]);
    }

    public static function deleteWhere(NodeShape $shape, Condition $where, Scope $scope): JsonObject
    {
        return self::envelope('delete', $shape, ['mode' => 'where', 'where' => ExpressionEncoder::condition($where, Scopes::of($shape, [$scope]))], Extensions::calledIn($where));
    }

    public static function deleteAll(NodeShape $shape): JsonObject
    {
        return self::envelope('delete', $shape, ['mode' => 'all']);
    }

    /**
     * @param array<string, mixed> $rest
     * @param list<string>         $extensions those it calls
     */
    private static function envelope(string $operation, ?NodeShape $shape, array $rest, array $extensions = []): JsonObject
    {
        return JsonObject::ofPresent([
            'v' => Wire::VERSION,
            'op' => $operation,
            'requires' => $extensions === [] ? null : $extensions,
            'shape' => $shape?->id,
            ...$rest,
        ]);
    }

    private static function data(NodeData $data, Scope $scope): JsonObject
    {
        return self::node($data, Scopes::of($data->shape, [$scope]));
    }

    /** @param Scopes $at the node that is changed, where the paths start */
    private static function node(NodeData $node, Scopes $at): JsonObject
    {
        $members = [];
        if ($node->id !== null) {
            $members['__id'] = $node->id;
        }
        if ($node->namesShape) {
            $members['__shape'] = $node->shape->id;
        }
        foreach ($node->values as [$property, $value]) {
            $members[$property->label] = self::value($value, $at);
        }

        return new JsonObject($members);
    }

    /**
     * @param list<Value|NodeData> $values
     *
     * @return list<mixed>
     */
    private static function values(array $values, Scopes $at): array
    {
        $result = [];
        foreach ($values as $value) {
            $result[] = self::value($value, $at);
        }

        return $result;
    }

    private static function value(Value|NodeData|ListValue|SetChange|Cleared $value, Scopes $at): mixed
    {
        return match (true) {
            $value instanceof NodeData => self::node($value, $at),
            $value instanceof ListValue => new JsonObject(['@list' => self::values($value->items, $at)]),
            $value instanceof Cleared => new JsonObject(['@unset' => true]),
            $value instanceof SetChange => JsonObject::ofPresent([
                '@add' => $value->add === null ? null : self::values($value->add, $at),
                '@remove' => $value->remove === null ? null : array_map(Ids::text(...), $value->remove),
            ]),
            default => ExpressionEncoder::value($value, $at),
        };
    }
}

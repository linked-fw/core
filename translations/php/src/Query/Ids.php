<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\ContextId;
use Linked\Model\NodeId;
use Linked\Node;
use Linked\NodeReference;
use Linked\Prefix;
use Linked\Shape;

/**
 * The nodes a query is for.
 *
 * @internal
 */
final class Ids
{
    /**
     * The one node of a query: that of a context that has a value, and the context itself while it has none.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string $node a string is an IRI or a prefixed name
     */
    public static function of(NodeReference|ContextNode|string $node): NodeId|ContextId
    {
        return $node instanceof ContextNode ? self::known(self::context($node)) : self::named($node);
    }

    /**
     * The one node that a mutation is for. There a string may also be a blank node (`_:b1`) or a plain name.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string $node
     */
    public static function ofTarget(NodeReference|ContextNode|string $node): NodeId|ContextId
    {
        return $node instanceof ContextNode ? self::of($node) : self::toDelete($node);
    }

    /**
     * A node to delete. There a context is always sent by its name.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string $node
     */
    public static function toDelete(NodeReference|ContextNode|string $node): NodeId|ContextId
    {
        return match (true) {
            $node instanceof ContextNode => self::context($node),
            \is_string($node) && (!str_contains($node, ':') || str_starts_with($node, '_:')) => new NodeId($node),
            default => self::named($node),
        };
    }

    /** The node of a context, where the wire has no form for one without a value. */
    public static function needed(ContextId $context, string $method): NodeId
    {
        $id = $context->id ?? QueryContext::idOf($context->name);

        return $id !== null ? new NodeId($id) : throw new QueryException(\sprintf(
            '%s needs the node itself, and the context "%s" has no value. Set it first: QueryContext::set(\'%2$s\', …).',
            $method,
            $context->name,
        ));
    }

    /**
     * @param iterable<mixed> $nodes
     *
     * @return list<NodeId>
     */
    public static function each(iterable $nodes, string $method): array
    {
        $ids = [];
        foreach ($nodes as $node) {
            $ids[] = match (true) {
                $node instanceof ContextNode => self::needed(self::context($node), $method),
                $node instanceof NodeReference, \is_string($node) => self::named($node),
                default => throw new QueryException(\sprintf(
                    '%s takes nodes: new Node(\'https://…\') or a string; it got %s.',
                    $method,
                    get_debug_type($node),
                )),
            };
        }

        return $ids;
    }

    private static function named(NodeReference|string $node): NodeId
    {
        return new NodeId($node instanceof NodeReference ? $node->iri() : Prefix::toFull($node));
    }

    private static function known(ContextId $context): NodeId|ContextId
    {
        return $context->id === null ? $context : new NodeId($context->id);
    }

    /** @param ContextNode<covariant Shape> $node */
    private static function context(ContextNode $node): ContextId
    {
        $context = $node->toContext();
        if ($context->label !== null) {
            throw new QueryException(\sprintf('A query can be for the context "%s", not for a property of it.', $context->name));
        }

        return $context;
    }
}

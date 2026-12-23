<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\ContextId;
use Linked\Model\NodeId;
use Linked\Node;
use Linked\Prefixes;
use Linked\Shape;

/**
 * The nodes a query is for.
 *
 * @internal
 */
final class Ids
{
    /** @param Node|ContextNode<covariant Shape>|string $node a string is an IRI or a prefixed name */
    public static function of(Node|ContextNode|string $node): NodeId|ContextId
    {
        return match (true) {
            \is_string($node) => new NodeId(Prefixes::resolve($node)),
            $node instanceof Node => new NodeId($node->id),
            default => self::context($node),
        };
    }

    /**
     * A node that a mutation is for. There a string may also be a blank node (`_:b1`) or a plain name.
     *
     * @param Node|ContextNode<covariant Shape>|string $node
     */
    public static function ofTarget(Node|ContextNode|string $node): NodeId|ContextId
    {
        return \is_string($node) && (!str_contains($node, ':') || str_starts_with($node, '_:')) ? new NodeId($node) : self::of($node);
    }

    /**
     * @param iterable<mixed> $nodes
     *
     * @return list<NodeId|ContextId>
     */
    public static function each(iterable $nodes, string $method): array
    {
        $ids = [];
        foreach ($nodes as $node) {
            $ids[] = $node instanceof Node || $node instanceof ContextNode || \is_string($node) ? self::of($node) : throw new QueryException(\sprintf(
                '%s takes nodes: new Node(\'https://…\') or a string; it got %s.',
                $method,
                get_debug_type($node),
            ));
        }

        return $ids;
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

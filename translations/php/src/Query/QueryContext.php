<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Node;
use Linked\Shape;
use Linked\Shapes;

/**
 * Nodes that queries call by a name, such as the user who is signed in.
 *
 * A query holds the name, not the node, so it can be written before the node is known, and be sent to a
 * place that has its own node by that name.
 */
final class QueryContext
{
    /** @var array<string, array{Node, NodeShape|null}> */
    private static array $nodes = [];

    /**
     * @param Node|string              $node  a string is the IRI, exactly as given
     * @param class-string<Shape>|null $shape what the node is, to read its properties in queries
     */
    public static function set(string $name, Node|string $node, ?string $shape = null): void
    {
        self::$nodes[$name] = [\is_string($node) ? new Node($node) : $node, $shape === null ? null : Shapes::of($shape)];
    }

    public static function clear(?string $name = null): void
    {
        if ($name === null) {
            self::$nodes = [];
        } else {
            unset(self::$nodes[$name]);
        }
    }

    /**
     * The node of a name in a query, whether it has a value by now or not.
     *
     * @template TShape of Shape
     *
     * @param class-string<TShape>|null $shape what the node is, when it was not set with one
     *
     * @return ContextNode<TShape>
     */
    public static function get(string $name, ?string $shape = null): ContextNode
    {
        if ($name === '') {
            throw new QueryException('A context needs a name.');
        }

        /** @var NodeShape<TShape>|null $known without a class, TShape is no more than Shape */
        $known = $shape === null ? self::$nodes[$name][1] ?? null : Shapes::of($shape);

        return new ContextNode($name, $known);
    }

    /** The IRI of the node a name has now. */
    public static function idOf(string $name): ?string
    {
        return (self::$nodes[$name] ?? null)[0]->id ?? null;
    }
}

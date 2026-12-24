<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\ContextId;
use Linked\Node;
use Linked\NodeReference;
use Linked\RemoteDataset;
use Linked\Shape;

/**
 * Nodes that queries call by a name, such as the user who is signed in.
 *
 * In conditions and data a query holds the name, so it can be written before the node is known. A
 * {@see RemoteDataset} puts in the node that the context has when it sends the query. `for()` and `forAll()` hold the node that
 * the context was when they got it, `for()` the name while there was none. `remove` takes the node that the
 * context is when the query is sent.
 *
 * The contexts are static: they last as long as the PHP process. That is one request in a classic setup, but
 * a worker (FrankenPHP, RoadRunner, Swoole, a queue) serves many. There, use {@see with()} for each request
 * or job, or {@see clear()} at its end; and where requests run at the same time in one process, in
 * coroutines, pass the node itself instead.
 */
final class QueryContext
{
    /** @var array<string, array{Node, NodeShape|null}> */
    private static array $nodes = [];

    /**
     * @param NodeReference|string               $node  a string is the IRI, exactly as given
     * @param class-string<Shape>|NodeShape|null $shape what the node is, to read its properties in queries
     */
    public static function set(string $name, NodeReference|string $node, string|NodeShape|null $shape = null): void
    {
        self::$nodes[$name] = [new Node(\is_string($node) ? $node : $node->iri()), $shape === null ? null : Members::shape($shape)];
    }

    /**
     * Runs a function in which a name stands for a node, as after {@see set()}, and puts back what there was before.
     *
     * ```php
     * QueryContext::with('user', $user, Person::class, fn() => $kernel->handle($request));
     * ```
     *
     * @template T
     *
     * @param NodeReference|string               $node  a string is the IRI, exactly as given
     * @param class-string<Shape>|NodeShape|null $shape what the node is, to read its properties in queries; null when none are read
     * @param \Closure(): T                      $run
     *
     * @return T
     */
    public static function with(string $name, NodeReference|string $node, string|NodeShape|null $shape, \Closure $run): mixed
    {
        $before = self::$nodes;
        try {
            self::set($name, $node, $shape);

            return $run();
        } finally {
            self::$nodes = $before;
        }
    }

    /** Forgets the node of a name, or of every name. */
    public static function clear(?string $name = null): void
    {
        if ($name === null) {
            self::$nodes = [];
        } else {
            unset(self::$nodes[$name]);
        }
    }

    /**
     * The node of a name for in a query, whether it has a value by now or not.
     *
     * @template TShape of Shape
     *
     * @param class-string<TShape>|NodeShape<TShape>|null $shape what the node is, when it was not set with one
     *
     * @return ContextNode<TShape>
     */
    public static function get(string $name, string|NodeShape|null $shape = null): ContextNode
    {
        if ($name === '') {
            throw new QueryException('A context needs a name.');
        }

        /** @var NodeShape<TShape>|null $known without a class, TShape is no more than Shape */
        $known = $shape === null ? self::$nodes[$name][1] ?? null : Members::shape($shape);

        return new ContextNode(new ContextId($name, id: self::idOf($name)), $known);
    }

    /** The IRI of the node a name has now. */
    public static function idOf(string $name): ?string
    {
        return (self::$nodes[$name] ?? null)[0]->id ?? null;
    }
}

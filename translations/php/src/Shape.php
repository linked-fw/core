<?php

declare(strict_types=1);

namespace Linked;

use Linked\Query\Condition;
use Linked\Query\ContextNode;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\FieldSet;
use Linked\Query\One;
use Linked\Query\Select;
use Linked\Query\Update;
use Linked\Query\Upsert;

/**
 * The base of every shape. A shape is declared once, as a class with attributes, and never instantiated:
 * its typed properties say what its nodes look like, its static methods start queries.
 *
 *     #[LinkedShape(targetClass: 'https://schema.org/Person')]
 *     final class Person extends Shape
 *     {
 *         #[Property(path: 'https://schema.org/name')]
 *         public string $name;
 *     }
 *
 * In a query every shape also has `label` (`rdfs:label`) and `type` (`rdf:type`).
 */
abstract class Shape
{
    /** A shape describes nodes; it is not one. */
    final private function __construct() {}

    /**
     * Reads nodes; see {@see Select::select()}.
     *
     * @param \Closure(One<static>): mixed|FieldSet<static>|array<mixed>|string ...$fields
     *
     * @return Select<static>
     */
    final public static function select(\Closure|FieldSet|array|string ...$fields): Select
    {
        return Select::of(static::class)->select(...$fields);
    }

    /**
     * Reads nodes with every property of the shape.
     *
     * @return Select<static>
     */
    final public static function selectAll(): Select
    {
        return Select::of(static::class)->selectAll();
    }

    /** How many nodes of the shape there are. */
    final public static function count(?Dataset $dataset = null): int
    {
        return Select::of(static::class)->count($dataset);
    }

    /**
     * Whether a node is there, and of this shape. On `Shape` itself: whether it is there at all.
     *
     * @param Node|ContextNode<covariant Shape>|string|null $node
     */
    final public static function exists(Node|ContextNode|string|null $node, ?Dataset $dataset = null): bool
    {
        return Select::of(static::class)->for($node)->exists($dataset);
    }

    /**
     * Makes a node; see {@see Create::set()}.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return Create<static>
     */
    public static function create(array|\Closure $data): Create
    {
        return Create::of(static::class)->set($data);
    }

    /**
     * Changes nodes; see {@see Update::set()}. Follow it with `for($node)`, `where(…)` or `forAll()`.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return Update<static>
     */
    public static function update(array|\Closure $data): Update
    {
        return Update::of(static::class)->set($data);
    }

    /**
     * Changes a node, or makes it when it is not there. Follow it with `for($node)`.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return Upsert<static>
     */
    public static function upsert(array|\Closure $data): Upsert
    {
        return Upsert::of(static::class)->set($data);
    }

    /**
     * Deletes nodes. On `Shape` itself: whatever their type.
     *
     * @param Node|ContextNode<covariant Shape>|string ...$nodes
     *
     * @return Delete<static>
     */
    public static function delete(Node|ContextNode|string ...$nodes): Delete
    {
        return Delete::of(static::class, ...$nodes);
    }

    /**
     * Deletes every node of the shape.
     *
     * @return Delete<static>
     */
    public static function deleteAll(): Delete
    {
        return Delete::of(static::class)->all();
    }

    /**
     * Deletes the nodes that meet a condition; written like {@see Select::where()}.
     *
     * @param \Closure(One<static>): Condition|string $condition
     *
     * @return Delete<static>
     */
    public static function deleteWhere(\Closure|string $condition, mixed ...$comparison): Delete
    {
        return Delete::of(static::class)->where($condition, ...$comparison);
    }

    /**
     * A node of this shape inside the data of a mutation: `['pets' => [Dog::node(['name' => 'Rex'])]]`.
     *
     * @param array<string, mixed> $data
     *
     * @return NodeDescription<static>
     */
    final public static function node(array $data = []): NodeDescription
    {
        return new NodeDescription(static::class, $data);
    }
}

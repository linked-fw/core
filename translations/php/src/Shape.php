<?php

declare(strict_types=1);

namespace Linked;

use Linked\Query\Condition;
use Linked\Query\ContextNode;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\FieldSet;
use Linked\Query\Many;
use Linked\Query\One;
use Linked\Query\Select;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\Result\DeleteResult;
use Linked\Result\Row;

/**
 * The base of every shape. A shape is declared once, as a class with attributes, and never instantiated:
 * its typed properties say what its nodes look like, its static methods start queries.
 *
 *     #[LinkedShape(targetClass: Schema::Person)]
 *     final class Person extends Shape
 *     {
 *         #[LiteralProperty(path: Schema::name)]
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
     * @param \Closure(One<static>): mixed|FieldSet<static>|null $fields
     *
     * @return Select<static, list<Row<static>>>
     */
    final public static function select(\Closure|FieldSet|null $fields = null): Select
    {
        return Select::of(static::class)->select($fields);
    }

    /**
     * Reads nodes with every property of the shape.
     *
     * @return Select<static, list<Row<static>>>
     */
    final public static function selectAll(): Select
    {
        return Select::of(static::class)->selectAll();
    }

    /** How many nodes of the shape there are. */
    final public static function count(Dataset|Transaction|null $to = null): int
    {
        return Select::of(static::class)->count($to);
    }

    /**
     * Whether a node is there, and of this shape. On `Shape` itself: whether it is there at all.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string|null $node
     */
    final public static function exists(NodeReference|ContextNode|string|null $node, Dataset|Transaction|null $to = null): bool
    {
        return Select::of(static::class)->for($node)->exists($to);
    }

    /**
     * Makes a node; see {@see Create::set()}.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return Create<static, Row<static>>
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
     * @return Update<static, Row<static>|null>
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
     * Deletes a node, or all of a list. On `Shape` itself: whatever their type.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string|list<NodeReference|ContextNode<covariant Shape>|string> $nodes
     *
     * @return Delete<static, DeleteResult>
     */
    public static function delete(NodeReference|ContextNode|string|array $nodes): Delete
    {
        return Delete::of(static::class, $nodes);
    }

    /**
     * Deletes every node of the shape. It takes no nodes: for some, use {@see delete()}.
     *
     * @param never ...$nodes
     *
     * @return Delete<static, DeleteResult>
     */
    public static function deleteAll(mixed ...$nodes): Delete
    {
        return Delete::of(static::class)->all(...$nodes);
    }

    /**
     * Deletes the nodes that meet a condition; written like {@see Select::where()}.
     *
     * @param \Closure(One<static>): Condition $condition
     *
     * @return Delete<static, DeleteResult>
     */
    public static function deleteWhere(\Closure $condition): Delete
    {
        return Delete::of(static::class)->where($condition);
    }

    /**
     * Every node of this shape, or those that meet a condition, inside the closure of another query. No relation has to
     * lead to them; the condition says how they belong to the nodes around:
     *
     *     Person::select(fn($p) => ['articles' => Article::match(fn($a) => $a->author->equals($p))->select(fn($a) => $a->title)])
     *
     * @param \Closure(One<static>): Condition|null $condition
     *
     * @return Many<static>
     */
    final public static function match(?\Closure $condition = null): Many
    {
        return Many::match(static::class, $condition);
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

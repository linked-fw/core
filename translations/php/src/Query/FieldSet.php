<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Encoding\Scopes;
use Linked\Encoding\SelectionEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Scope;
use Linked\Model\Selection;
use Linked\Shape;
use Linked\Shapes;

/**
 * A selection on its own, to share between queries and to put together. It does not change: every method
 * gives a new one.
 *
 * @template TShape of Shape
 */
final class FieldSet
{
    /**
     * @param Selection<TShape> $selection
     */
    private function __construct(private readonly Selection $selection) {}

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T>         $shape  a shape class or its IRI, or a shape found with {@see Shapes}
     * @param \Closure(One<T>): mixed|array<mixed> $fields a closure as for {@see Select::select()}, or names for fields that are only known
     *                                                     at run time: `['name', 'friends.name', 'friends' => ['name'], 'hobby as mine', $otherSet]`
     *
     * @return self<T>
     */
    public static function for(string|NodeShape $shape, \Closure|array $fields): self
    {
        $shape = Members::shape($shape);

        return new self(Fields::from($fields, $shape));
    }

    /**
     * Every property of a shape. With a depth of 2 or more, relations have the properties of their own shape,
     * and so on; each shape is opened once.
     *
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     *
     * @return self<T>
     */
    public static function all(string|NodeShape $shape, int $depth = 1): self
    {
        if ($depth < 1) {
            throw new QueryException('FieldSet::all() needs a depth of 1 or more.');
        }
        $shape = Members::shape($shape);
        $opened = [$shape->id => true];

        return new self(new Selection($shape, self::open($shape, $depth, $opened)));
    }

    /**
     * The fields of several sets, each once. Two are the same when all of it is: the path, a filter, the name, what is
     * computed. Of two selections of the same related nodes comes one, with the fields of both.
     *
     * @template T of Shape
     *
     * @param list<self<T>> $sets
     *
     * @return self<T>
     */
    public static function merge(array $sets): self
    {
        $shape = ($sets[0] ?? throw new QueryException('FieldSet::merge() needs at least one set.'))->selection->shape;
        foreach ($sets as $set) {
            if ($set->selection->shape->id !== $shape->id) {
                throw new QueryException(\sprintf('Field sets of different shapes cannot be merged: %s and %s.', $shape->name, $set->selection->shape->name));
            }
        }

        return new self(self::union($shape, array_map(static fn(self $set) => $set->selection, $sets)));
    }

    /**
     * Other fields instead of these.
     *
     * @param \Closure(One<TShape>): mixed|array<mixed> $fields
     *
     * @return self<TShape>
     */
    public function select(\Closure|array $fields): self
    {
        return new self(Fields::from($fields, $this->selection->shape));
    }

    /**
     * These fields and others, except those that are here already; see {@see merge()}.
     *
     * @param \Closure(One<TShape>): mixed|array<mixed> $fields
     *
     * @return self<TShape>
     */
    public function add(\Closure|array $fields): self
    {
        return new self(self::union($this->selection->shape, [$this->selection, Fields::from($fields, $this->selection->shape)]));
    }

    /**
     * Without the fields whose last property has one of the names: `name` also removes `friends.name`.
     *
     * @param list<string> $names
     *
     * @return self<TShape>
     */
    public function remove(array $names): self
    {
        return $this->filter(static fn(?PropertyShape $last) => $last === null || !\in_array($last->label, $names, true) && !\in_array($last->member, $names, true));
    }

    /**
     * Only the fields whose last property has one of the names, in the order they have here.
     *
     * @param list<string> $names
     *
     * @return self<TShape>
     */
    public function pick(array $names): self
    {
        return $this->filter(static fn(?PropertyShape $last) => $last !== null && (\in_array($last->label, $names, true) || \in_array($last->member, $names, true)));
    }

    /** @return list<string> the paths of the fields, as names joined by dots; computed fields have none */
    public function paths(): array
    {
        return array_values(array_map(
            static fn(PathField $field) => $field->path->labels(),
            array_filter($this->selection->fields, static fn(Field $field) => $field instanceof PathField),
        ));
    }

    /** The set as DSL-JSON. */
    public function toJson(): string
    {
        return JsonWriter::write(new JsonObject([
            'shape' => $this->selection->shape->id,
            'fields' => SelectionEncoder::fields($this->selection->fields, Scopes::of($this->selection->shape, $this->selection->scopes)),
        ]));
    }

    /**
     * @internal
     *
     * @return list<Field>
     */
    public function fields(): array
    {
        return $this->selection->fields;
    }

    /**
     * @internal
     *
     * @return Selection<TShape>
     */
    public function selection(): Selection
    {
        return $this->selection;
    }

    /**
     * @param \Closure(PropertyShape|null): bool $keep given the last property of a field
     *
     * @return self<TShape>
     */
    private function filter(\Closure $keep): self
    {
        return new self(new Selection($this->selection->shape, array_values(array_filter(
            $this->selection->fields,
            static fn(Field $field) => $keep($field instanceof PathField ? $field->path->last() : null),
        )), scopes: $this->selection->scopes));
    }

    /**
     * @template T of Shape
     *
     * @param NodeShape<T>    $shape
     * @param list<Selection> $selections
     * @param Scopes|null     $around     where related nodes are
     *
     * @return Selection<T>
     */
    private static function union(NodeShape $shape, array $selections, ?Scopes $around = null): Selection
    {
        $scopes = Scope::union(...array_column($selections, 'scopes'));
        $at = $around?->inside($shape, $scopes) ?? Scopes::loose($shape, $scopes);
        $fields = [];
        foreach (array_merge(...array_column($selections, 'fields')) as $field) {
            if (!$field instanceof PathField) {
                $fields[Fields::text($field, $at)] ??= $field;
                continue;
            }
            // What is selected of the related nodes does not count: they are the same nodes.
            $key = Fields::text($field->selecting(null), $at) . ' ' . ($field->selection->shape ?? $field->path->last()?->valueNodeShape())?->id;
            $same = $fields[$key] ?? null;
            $fields[$key] = $same instanceof PathField ? $same->selecting(self::both($same->selection, $field->selection, $field, $at)) : $field;
        }

        return Fields::selection($shape, array_values($fields), $scopes, $at);
    }

    /**
     *
     */
    private static function both(?Selection $a, ?Selection $b, PathField $field, Scopes $at): ?Selection
    {
        if ($a === null || $b === null) {
            return $a ?? $b;
        }
        if ([$a->limit, $a->offset, $a->orderBy, $a->isOfComponent] !== [$b->limit, $b->offset, $b->orderBy, $b->isOfComponent]) {
            throw new QueryException(\sprintf('These field sets cannot be put together: both select of "%s", with another order, limit or offset. Give the two a name each.', $field->path->labels()));
        }
        $union = self::union($a->shape, [$a, $b], $at);

        return new Selection($a->shape, $union->fields, $a->limit, $a->offset, $a->orderBy, $a->isOfComponent, $union->scopes);
    }

    /**
     * @param array<string, true> $opened the shapes opened so far, by IRI
     *
     * @return list<Field>
     */
    private static function open(NodeShape $shape, int $depth, array &$opened): array
    {
        $fields = [];
        foreach ($shape->allProperties() as $property) {
            $valueShape = $depth > 1 ? $property->namedShape() : null;
            $selection = null;
            if ($valueShape !== null && !isset($opened[$valueShape->id])) {
                $opened[$valueShape->id] = true;
                $selection = new Selection($valueShape, self::open($valueShape, $depth - 1, $opened));
            }
            $fields[] = new PathField(new Path([$property]), selection: $selection);
        }

        return $fields;
    }
}

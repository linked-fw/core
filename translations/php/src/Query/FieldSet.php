<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Encoding\SelectionEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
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
     * @param NodeShape<TShape> $shape
     * @param list<Field>       $fields
     */
    private function __construct(
        private readonly NodeShape $shape,
        private readonly array $fields,
    ) {}

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T>         $shape  a shape class or its IRI, or a shape found with {@see Shapes}
     * @param \Closure(One<T>): mixed|array<mixed> $fields a closure as for {@see Select::select()}, or names for fields that are only known
     *                                                     at run time: `['name', 'friends.name', 'friends' => ['name'], $otherSet]`
     *
     * @return self<T>
     */
    public static function for(string|NodeShape $shape, \Closure|array $fields): self
    {
        $shape = Members::shape($shape);

        return new self($shape, Fields::from($fields, $shape));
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

        return new self($shape, self::open($shape, $depth, $opened));
    }

    /**
     * The fields of several sets, each once.
     *
     * @template T of Shape
     *
     * @param list<self<T>> $sets
     *
     * @return self<T>
     */
    public static function merge(array $sets): self
    {
        $first = array_shift($sets) ?? throw new QueryException('FieldSet::merge() needs at least one set.');
        $fields = [];
        foreach ([$first, ...$sets] as $set) {
            if ($set->shape->id !== $first->shape->id) {
                throw new QueryException(\sprintf('Field sets of different shapes cannot be merged: %s and %s.', $first->shape->name, $set->shape->name));
            }
            foreach ($set->fields as $field) {
                $key = self::key($field) . ($field instanceof PathField && $field->isCount ? ':count' : '');
                self::refuseLoss($fields[$key] ?? null, $field, $first->shape);
                $fields[$key] ??= $field;
            }
        }

        return new self($first->shape, Fields::refuseSameNames(array_values($fields), $first->shape));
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
        return new self($this->shape, Fields::from($fields, $this->shape));
    }

    /**
     * These fields and others, except those whose path is here already.
     *
     * @param \Closure(One<TShape>): mixed|array<mixed> $fields
     *
     * @return self<TShape>
     */
    public function add(\Closure|array $fields): self
    {
        $known = [];
        foreach ($this->fields as $field) {
            $known[self::key($field)] ??= $field;
        }
        $added = [];
        foreach (Fields::from($fields, $this->shape) as $field) {
            $same = $known[self::key($field)] ?? null;
            self::refuseLoss($same, $field, $this->shape);
            if ($same === null) {
                $added[] = $field;
            }
        }

        return new self($this->shape, Fields::refuseSameNames([...$this->fields, ...$added], $this->shape));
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
            array_filter($this->fields, static fn(Field $field) => $field instanceof PathField),
        ));
    }

    /** The set as DSL-JSON. */
    public function toJson(): string
    {
        return JsonWriter::write(new JsonObject([
            'shape' => $this->shape->id,
            'fields' => SelectionEncoder::fields($this->fields, $this->shape),
        ]));
    }

    /**
     * @internal
     *
     * @return list<Field>
     */
    public function fields(): array
    {
        return $this->fields;
    }

    /**
     * @internal
     *
     * @return Selection<TShape>
     */
    public function selection(): Selection
    {
        return new Selection($this->shape, $this->fields);
    }

    /**
     * @param \Closure(PropertyShape|null): bool $keep given the last property of a field
     *
     * @return self<TShape>
     */
    private function filter(\Closure $keep): self
    {
        return new self($this->shape, array_values(array_filter(
            $this->fields,
            static fn(Field $field) => $keep($field instanceof PathField ? $field->path->last() : null),
        )));
    }

    /** By what a field is known to be here already. */
    private static function key(Field $field): string
    {
        return $field instanceof PathField ? $field->path->labels() : '';
    }

    /**
     * Core knows fields by their path, which says nothing of a filter, and computed ones have none: of two, it
     * keeps the first without a word. Here that is an error.
     */
    private static function refuseLoss(?Field $kept, Field $dropped, NodeShape $shape): void
    {
        $isFiltered = static fn(Field $field) => $field instanceof PathField && $field->path->filter !== null;
        if ($kept === null || $kept instanceof PathField && $dropped instanceof PathField && !$isFiltered($kept) && !$isFiltered($dropped)) {
            return;
        }
        if (JsonWriter::write(SelectionEncoder::fields([$kept], $shape)) !== JsonWriter::write(SelectionEncoder::fields([$dropped], $shape))) {
            throw new QueryException(\sprintf(
                'These field sets of %s cannot be put together: of two computed fields, or two fields with one path of which one has a where(), only the first would be kept. Select them in one closure: fn ($p) => [\'a\' => …, \'b\' => …].',
                $shape->name,
            ));
        }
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

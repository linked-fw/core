<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\ComputedField;
use Linked\Model\Field;
use Linked\Model\PathField;
use Linked\Model\Selection;

/**
 * Which fields the rows of an answer have, and what is in each. Rows are nested by the relations of the
 * selected paths: `bestFriend.name` is `name` in the row that is `bestFriend`.
 *
 * @internal
 */
final class RowShape
{
    /** What core calls a computed field that was given no name. */
    private const COMPUTED = 'expr';

    /** @var array<array-key, \Closure(mixed, string): mixed> */
    private array $values = [];

    /** @var array<array-key, array{self, bool}> the rows below this one, and whether there can be several */
    private array $rows = [];

    /** @var array<array-key, true> fields of a nested selection that core does not answer there: a computed one, and the node itself */
    private array $uncertain = [];

    /** @var array<array-key, string> */
    private array $names = [];

    private function __construct(private readonly NodeShape $shape, private readonly bool $isNested = false) {}

    /** @param list<Field> $fields */
    public static function of(NodeShape $shape, array $fields): self
    {
        $row = new self($shape);
        $row->addAll($fields);

        return $row;
    }

    /**
     * The fields of a grouped select. They are all in one row, and a group has one value of its key.
     *
     * @param list<Field> $fields
     */
    public static function ofGroups(NodeShape $shape, array $fields): self
    {
        $row = new self($shape);
        foreach ($fields as $field) {
            $last = $field instanceof PathField && !$field->isCount ? $field->path->last() : null;
            if ($last !== null) {
                $row->values[$row->nameOf($field) ?? $last->label] = Property::one($last);
            } else {
                $row->addAll([$field]);
            }
        }

        return $row;
    }

    /** @param string $where the fields it is in, each with a dot after it */
    public function read(mixed $answer, string $where = ''): Row
    {
        if (!\is_array($answer) || array_is_list($answer) && $answer !== []) {
            throw Values::misfit($answer, 'a node', rtrim($where, '.'));
        }
        $id = $answer['id'] ?? null;

        return $this->fill($answer, $where, ['id' => \is_string($id) && $id !== '' ? $id : throw Values::misfit($id, 'the IRI of a node', $where . 'id')]);
    }

    /** One row of a grouped select. */
    public function readGroup(mixed $answer): Row
    {
        if ($answer instanceof \stdClass) {
            // Without a value for any of its fields.
            $answer = (array) $answer;
        }

        return \is_array($answer) ? $this->fill($answer, '', []) : throw Values::misfit($answer, 'a row', '');
    }

    /**
     * @param array<array-key, mixed> $answer
     * @param array<array-key, mixed> $values
     */
    private function fill(array $answer, string $where, array $values): Row
    {
        foreach ($this->values as $key => $read) {
            if (!isset($this->uncertain[$key]) || \array_key_exists($key, $answer)) {
                $values[$key] = $read($answer[$key] ?? null, $where . $key);
            }
        }
        foreach ($this->rows as $key => [$row, $isMany]) {
            if (isset($this->uncertain[$key]) && !\array_key_exists($key, $answer)) {
                continue;
            }
            $given = $answer[$key] ?? null;
            $values[$key] = $isMany
                ? array_map(static fn(mixed $one) => $row->read($one, $where . $key . '.'), Property::list($given, $where . $key))
                : ($given === null ? null : $row->read($given, $where . $key . '.'));
        }

        return new Row($this->shape->name, $values, $this->names);
    }

    /** @param list<Field> $fields */
    private function addAll(array $fields): void
    {
        foreach ($fields as $field) {
            if ($field instanceof ComputedField) {
                $key = $this->nameOf($field) ?? self::COMPUTED;
                $this->values[$key] = Property::computed($field);
                if ($this->isNested) {
                    $this->uncertain[$key] = true;
                }
            } elseif ($field instanceof PathField) {
                $this->add($field, $field->path->segments);
            }
        }
    }

    /** @param list<PropertyShape> $segments */
    private function add(PathField $field, array $segments): void
    {
        $last = array_pop($segments);
        if ($last === null) {
            $this->addItself($field);

            return;
        }
        if ($field->isCount) {
            // Core has the number in the row of the selection, also when the path goes further.
            $this->values[$this->nameOf($field) ?? $last->label] = Property::count(...);

            return;
        }
        $row = $this;
        foreach ($segments as $segment) {
            $row = $row->rowOf($segment);
        }
        if ($field->selection instanceof Selection || $field->path->filter?->index === \count($segments) && $last->isRelation()) {
            // Core names a selection of related nodes by the property, whatever the query calls it.
            $row->rowOf($last, $field->selection?->shape)->addAll($field->selection->fields ?? []);
            if ($field->name !== null && $field->name !== $last->label) {
                $row->names[$field->name] = $last->label;
            }

            return;
        }
        $key = $row->nameOf($field);
        if ($key === null) {
            $key = $last->label;
            $row->rename($last);
        }
        $row->values[$key] = $field->path->filter?->index === \count($segments) ? Property::one($last) : Property::reader($last);
    }

    /** The node itself, selected under a name. */
    private function addItself(PathField $field): void
    {
        $key = $this->nameOf($field);
        if ($key !== null && $key !== 'id') {
            if ($this->isNested) {
                $this->uncertain[$key] = true;
            }
            $this->rows[$key] = [new self($this->shape), false];
        }
    }

    private function rowOf(PropertyShape $relation, ?NodeShape $shape = null): self
    {
        unset($this->values[$relation->label]);
        $this->rename($relation);
        [$row] = $this->rows[$relation->label] ??= [new self($shape ?? $relation->valueNodeShape(), isNested: true), $relation->isMany()];

        return $row;
    }

    /** The key of a field that was given a name. Core keeps what is after the last dot. */
    private function nameOf(Field $field): ?string
    {
        if ($field->name === null) {
            return null;
        }
        $dot = strrpos($field->name, '.');
        $key = $dot === false ? $field->name : substr($field->name, $dot + 1);
        if ($key !== $field->name) {
            $this->names[$field->name] = $key;
        }

        return $key;
    }

    private function rename(PropertyShape $property): void
    {
        if ($property->member !== $property->label) {
            $this->names[$property->member] = $property->label;
        }
    }
}

<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Meta\NodeShape;
use Linked\Model\SelectQuery;
use Linked\Shape;

/**
 * Turns the answers to queries into rows.
 *
 * @internal
 */
final class RowReader
{
    /** @return Row<Shape>|list<Row<Shape>>|null */
    public static function select(SelectQuery $query, mixed $answer): Row|array|null
    {
        $shape = RowShape::of($query->shape, [...($query->fields ?? []), ...$query->preloads]);
        if ($query->isOne) {
            return $answer === null ? null : $shape->read($answer);
        }

        return array_map(static fn(mixed $row) => $shape->read($row), self::rows($answer));
    }

    /** @return list<Row<Shape>> */
    public static function groups(SelectQuery $query, mixed $answer): array
    {
        $shape = RowShape::ofGroups($query->shape, $query->fields ?? []);

        return array_map($shape->readGroup(...), self::rows($answer));
    }

    /**
     * @template TShape of Shape
     *
     * @param NodeShape<TShape> $shape
     *
     * @return Row<TShape>
     */
    public static function written(NodeShape $shape, mixed $answer): Row
    {
        /** @var Row<TShape> */
        return self::ofWritten($shape, $answer, '');
    }

    /** The node of a mutation, or one that was made with it. It has what the answer has, under the names of the shape. */
    public static function ofWritten(NodeShape $shape, mixed $answer, string $where): Row
    {
        $row = RowShape::of($shape, [])->read($answer, $where);
        \assert(\is_array($answer));
        $values = ['id' => $row->iri()];
        $names = [];
        foreach ($shape->allProperties() as $property) {
            if (\array_key_exists($property->label, $answer)) {
                $values[$property->label] = Property::written($property, $answer[$property->label], $where . $property->label);
                $names[$property->member] = $property->label;
            }
        }

        return new Row($shape->name, $values, $names);
    }

    /** @return list<mixed> */
    private static function rows(mixed $answer): array
    {
        return \is_array($answer) && array_is_list($answer) ? $answer : throw Values::misfit($answer, 'a list of rows', 'the answer');
    }
}

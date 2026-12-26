<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Meta\NodeShape;
use Linked\Model\NodeId;
use Linked\Model\SelectQuery;
use Linked\Query\Ids;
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
        $asked = array_map(Ids::text(...), $query->subject instanceof NodeId ? [$query->subject] : $query->subjects ?? []);
        $read = static function (mixed $row) use ($shape, $asked): Row {
            $row = $shape->read($row);
            $asked === [] || Values::asked($asked, $row, 'id');

            return $row;
        };

        return $query->isOne ? ($answer === null ? null : $read($answer)) : array_map($read, self::rows($answer));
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
     * @param string|null       $asked the node the query named
     *
     * @return Row<TShape>
     */
    public static function written(NodeShape $shape, mixed $answer, ?string $asked): Row
    {
        $row = self::ofWritten($shape, $answer, '');
        $asked === null || Values::asked([$asked], $row, 'id');

        /** @var Row<TShape> */
        return $row;
    }

    /**
     * The node of a mutation, or one that was made with it. It has what the answer has, under the names of the shape.
     */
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

        return new Row($shape->name, $shape->id, $values, $names);
    }

    /** @return list<mixed> */
    private static function rows(mixed $answer): array
    {
        return \is_array($answer) && array_is_list($answer) ? $answer : throw Values::misfit($answer, 'a list of rows', '');
    }
}

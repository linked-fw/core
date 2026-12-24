<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\ComputedField;
use Linked\Model\Conditions;
use Linked\Model\Field;
use Linked\Model\Filter;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Selection;
use Linked\Shapes;

/**
 * The fields of a query as JSON.
 *
 * @internal
 */
final class SelectionEncoder
{
    /**
     * @param list<Field> $fields
     *
     * @return list<mixed>
     */
    public static function fields(array $fields, NodeShape $shape): array
    {
        $result = [];
        foreach ($fields as $field) {
            $result[] = self::field($field, $shape);
        }

        return $result;
    }

    private static function field(Field $field, NodeShape $shape): mixed
    {
        if ($field instanceof ComputedField) {
            // Casts are left out of computed values, so a reader cannot tell which shape was meant.
            return JsonObject::ofPresent(['value' => ExpressionEncoder::value($field->value, null), 'customKey' => $field->name]);
        }
        \assert($field instanceof PathField);
        $path = ExpressionEncoder::path($field->path, $shape);
        // A count is one of all values: the filter of its path is not written.
        $filter = $field->isCount ? [] : self::filter($field->path, $shape);
        $selection = $field->selection;
        $fields = $selection === null || $selection->fields === [] ? null : self::fields($selection->fields, $selection->shape);
        $orderBy = array_map(static fn(array $key) => new JsonObject([$key[0] => $key[1]]), $selection->orderBy ?? []);
        $options = JsonObject::ofPresent([
            'shape' => $fields === null ? null : self::shapeToName($field->path, $selection),
            'aggregation' => $field->isCount ? 'count' : null,
            'customKey' => $field->name,
            ...$filter,
            'limit' => $selection?->limit,
            'offset' => $selection?->offset,
            'orderBy' => $orderBy === [] ? null : $orderBy,
            'fields' => $fields,
        ]);

        return match (array_keys($options->members)) {
            [] => $path,
            ['fields'] => new JsonObject([$path => $fields]),
            default => new JsonObject([$path => $options]),
        };
    }

    /** The shape of a sub-selection, when it is not the one its property gives. */
    private static function shapeToName(Path $path, Selection $selection): ?string
    {
        $expected = $path->last()?->valueShape;

        return $expected !== null && Shapes::of($expected)->id === $selection->shape->id ? null : $selection->shape->id;
    }

    /**
     * @param NodeShape $shape   the shape that the condition starts at when the relation names none
     * @param bool      $isOrder whether it is of a sort key; there the shape for the relation's class comes first
     *
     * @return array{where?: mixed, whereIndex?: int}
     */
    public static function filter(Path $path, NodeShape $shape, bool $isOrder = false): array
    {
        if (!$path->filter instanceof Filter) {
            return [];
        }
        $property = $path->segments[$path->filter->index];
        $start = $property->valueShape !== null || $isOrder ? $property->describedShape() : null;

        return [
            'where' => ExpressionEncoder::condition($path->filter->condition, $start ?? $shape),
            'whereIndex' => $path->filter->index,
        ];
    }

    /**
     * The aggregates that computed fields use, those of sub-selections included. Core does not count those of
     * a component.
     *
     * @param list<Field> $fields
     *
     * @return array<string, true>
     */
    public static function aggregates(array $fields): array
    {
        $found = [];
        foreach ($fields as $field) {
            $found += match (true) {
                $field instanceof ComputedField => Conditions::aggregates($field->value),
                $field instanceof PathField && $field->selection !== null && !$field->selection->isOfComponent => self::aggregates($field->selection->fields),
                default => [],
            };
        }

        return $found;
    }
}

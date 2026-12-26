<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Model\ComputedField;
use Linked\Model\Conditions;
use Linked\Model\Field;
use Linked\Model\Filter;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Selection;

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
    public static function fields(array $fields, Scopes $at): array
    {
        $result = [];
        foreach ($fields as $field) {
            $result[] = self::field($field, $at);
        }

        return $result;
    }

    private static function field(Field $field, Scopes $at): mixed
    {
        if ($field instanceof ComputedField) {
            return JsonObject::ofPresent(['value' => ExpressionEncoder::value($field->value, $at), 'customKey' => $field->name]);
        }
        \assert($field instanceof PathField);
        $path = ExpressionEncoder::path($field->path, $at);
        $selection = $field->selection;
        $fields = $selection === null || $selection->fields === [] ? null : self::fields($selection->fields, $at->inside($selection->shape, $selection->scopes));
        $orderBy = array_map(static fn(array $key) => new JsonObject([$key[0] => $key[1]]), $selection->orderBy ?? []);
        $options = JsonObject::ofPresent([
            'shape' => $fields === null ? null : self::shapeToName($field->path, $selection),
            'aggregation' => $field->isCount ? 'count' : null,
            'customKey' => $field->name,
            'sharedAs' => $field->path->shared?->name,
            ...self::filter($field->path, $at),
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
        return $path->last()?->valueShapeIri() === $selection->shape->id ? null : $selection->shape->id;
    }

    /**
     * @param Scopes $at      where the path stands; the condition starts at that shape when the relation names none
     * @param bool   $isOrder whether it is of a sort key; there the shape for the relation's class comes first
     *
     * @return array{where?: mixed, whereIndex?: int}
     */
    public static function filter(Path $path, Scopes $at, bool $isOrder = false): array
    {
        if (!$path->filter instanceof Filter) {
            return [];
        }
        $property = $path->segments[$path->filter->index];
        $start = $property->valueShape !== null || $isOrder ? $property->describedShape() : null;

        return [
            'where' => ExpressionEncoder::condition($path->filter->condition, $at->inside($start ?? $at->shape, [$path->filter->scope])),
            'whereIndex' => $path->filter->index,
        ];
    }

    /**
     * Whether paths among them have to end at the same node, also those of sub-selections and of components.
     *
     * @param list<Field> $fields
     */
    public static function shareNodes(array $fields): bool
    {
        foreach ($fields as $field) {
            if ($field instanceof PathField && ($field->path->shared !== null || self::shareNodes($field->selection->fields ?? []))) {
                return true;
            }
        }

        return false;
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

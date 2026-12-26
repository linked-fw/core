<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Clear;
use Linked\Exception\QueryException;
use Linked\Json\JsonWriter;
use Linked\Meta;
use Linked\Node;
use Linked\NodeDescription;
use Linked\Shape;
use Linked\Shapes;
use Linked\Text\CodeUnits;

/**
 * The hash that a sync stores with a shape, to know later whether it changed.
 *
 * It is the same in every Linked library, or each would write again what another one stored.
 */
final class ShapeHash
{
    /** Version of the text that is hashed. */
    private const VERSION = 6;

    /** The properties of nodes whose items are written without their shape: it is always the same. */
    private const OF_KNOWN_SHAPE = ['properties', 'generatedShapes'];

    /** @param class-string<Shape>|Meta\NodeShape|NodeDescription<NodeShape> $shape */
    public static function of(string|Meta\NodeShape|NodeDescription $shape): string
    {
        $data = ShapeData::of($shape);

        return self::ofData($data->complete(), $data->iri);
    }

    /**
     * @internal
     *
     * @param array<string, mixed> $data
     */
    public static function ofData(array $data, string $iri): string
    {
        return hash('sha256', self::canonical($data, $iri));
    }

    /**
     * The text that is hashed. It is the same however the keys are ordered, and the values of a property that
     * has no order.
     *
     * @internal
     *
     * @param array<string, mixed> $data
     */
    public static function canonical(array $data, string $iri): string
    {
        return 'linked-shape-sync/' . self::VERSION . "\n" . '{"data":' . self::members($data) . ',"iri":' . JsonWriter::write($iri) . '}';
    }

    private static function value(mixed $value): string
    {
        return match (true) {
            $value === null, $value instanceof Clear => 'null',
            \is_string($value) => JsonWriter::write($value),
            \is_int($value), \is_float($value) => 'n:' . JsonWriter::write($value),
            \is_bool($value) => $value ? 'b:true' : 'b:false',
            $value instanceof \DateTimeInterface => 'd:' . JsonWriter::date($value),
            $value instanceof Node => self::members(['id' => $value->id]),
            $value instanceof NodeDescription => self::members([...$value->data, 'shape' => $value->shape]),
            \is_array($value) => array_is_list($value) ? '[' . implode(',', CodeUnits::sort(array_map(self::value(...), $value))) . ']' : self::members($value),
            default => throw new QueryException(\sprintf('%s cannot be part of a stored shape.', get_debug_type($value))),
        };
    }

    /** @param array<array-key, mixed> $members */
    private static function members(array $members): string
    {
        if (isset($members['id']) && \count($members) > 1) {
            // A node that is described has its name under another key than one that is only named.
            $members['__id'] = $members['id'] instanceof Node ? $members['id']->id : $members['id'];
            unset($members['id']);
        }
        $texts = [];
        foreach (CodeUnits::sort(array_map(strval(...), array_keys($members))) as $key) {
            $value = $members[$key];
            if ($value instanceof Clear) {
                continue;
            }
            $texts[] = JsonWriter::write($key) . ':' . match (true) {
                $key === 'shape' && \is_string($value) && is_a($value, Shape::class, true) => 'c:' . JsonWriter::write(Shapes::iriOf($value)),
                \is_array($value) && \in_array($key, self::orderedLists(), true) => '(' . implode(',', array_map(self::value(...), $value)) . ')',
                \is_array($value) && \in_array($key, self::OF_KNOWN_SHAPE, true) => self::value(array_map(static fn(mixed $item) => $item instanceof NodeDescription ? $item->data : $item, $value)),
                default => self::value($value),
            };
        }

        return '{' . implode(',', $texts) . '}';
    }

    /** @return list<string> the names of the properties of stored shapes whose value is an ordered list */
    private static function orderedLists(): array
    {
        /** @var list<string>|null $labels */
        static $labels = null;

        return $labels ??= array_column(array_filter(
            [...Shapes::of(NodeShape::class)->properties, ...Shapes::of(PropertyShape::class)->properties],
            static fn(Meta\PropertyShape $property) => $property->list !== null,
        ), 'label');
    }
}

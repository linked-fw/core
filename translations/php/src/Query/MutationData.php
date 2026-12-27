<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Clear;
use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Meta\ValueKind;
use Linked\Model\Cleared;
use Linked\Model\ContextId;
use Linked\Model\Count;
use Linked\Model\ListValue;
use Linked\Model\Literal;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Model\Path;
use Linked\Model\Scope;
use Linked\Model\SetChange;
use Linked\Model\Value;
use Linked\NodeDescription;
use Linked\NodeReference;
use Linked\Ontology\Xsd;
use Linked\Result\Row;
use Linked\Shape;
use Linked\Shapes;

/**
 * Reads the array that a mutation is given.
 *
 * @internal
 */
final class MutationData
{
    private const ID_KEYS = ['id', '__id'];
    private const CHANGES = ['add' => true, 'remove' => true];

    /** @param array<array-key, mixed>|\Closure $data */
    public static function read(array|\Closure $data, NodeShape $shape, Scope $scope = new Scope()): NodeData
    {
        if ($data instanceof \Closure) {
            $data = Callbacks::run($data, new One(new Path(scope: $scope), $shape));
        }
        if (!\is_array($data) || $data !== [] && array_is_list($data)) {
            throw new QueryException(\sprintf('The data of a %s is an array of its properties: [\'%s\' => …].', $shape->name, $shape->allProperties()[0]->member));
        }

        return self::node($data, $shape, null);
    }

    /**
     * @param array<array-key, mixed> $data
     * @param NodeShape|null          $expected the shape the place asks for; null at the top
     */
    private static function node(array $data, NodeShape $shape, ?NodeShape $expected, bool $isNested = false): NodeData
    {
        $ids = array_intersect_key($data, array_flip(self::ID_KEYS));
        if (\count($ids) > 1) {
            throw new QueryException('Give a node either `id` or `__id`, not both.');
        }
        $id = $ids === [] ? null : self::id(reset($ids));
        $values = [];
        foreach (array_diff_key($data, $ids) as $name => $value) {
            $property = Members::property($shape, (string) $name);
            $values[] = [$property, self::value($value, $property)];
        }

        return new NodeData($shape, $id, $isNested && $shape->id !== $expected?->id, $values);
    }

    private static function id(mixed $id): string
    {
        return match (true) {
            \is_string($id) => $id,
            $id instanceof NodeReference => $id->iri(),
            default => throw new QueryException(\sprintf('An id is an IRI, not %s.', get_debug_type($id))),
        };
    }

    private static function value(mixed $value, PropertyShape $property): Value|NodeData|ListValue|SetChange|Cleared
    {
        if ($value === null || $value instanceof Clear) {
            return new Cleared($value === Clear::EvenIfRequired);
        }
        if ($property->list !== null) {
            return self::orderedList($value, $property);
        }
        if (!\is_array($value)) {
            return self::item($value, $property);
        }
        if (array_is_list($value)) {
            return self::items($value, $property);
        }
        $isChange = array_intersect_key($value, self::CHANGES) !== [];
        if ($isChange && array_diff_key($value, self::CHANGES) === []) {
            return self::change($value, $property);
        }
        if ($isChange && $property->valueShape !== null && $property->valueNodeShape()->member((string) array_key_first(array_intersect_key($value, self::CHANGES))) === null) {
            throw new QueryException(\sprintf('%s: `add` and `remove` stand alone; "%s" cannot be beside them.', $property->describe(), array_key_first(array_diff_key($value, self::CHANGES))));
        }

        return self::item($value, $property);
    }

    /** @param list<mixed> $items */
    private static function items(array $items, PropertyShape $property): ListValue
    {
        $values = [];
        foreach ($items as $item) {
            $values[] = self::item($item, $property);
        }

        return new ListValue($values);
    }

    private static function item(mixed $item, PropertyShape $property): Value|NodeData
    {
        $name = $property->describe();
        if ($item instanceof NodeDescription) {
            return self::nested($item->data, $property->shape($item->shape), $property);
        }
        if (\is_array($item)) {
            if (array_is_list($item)) {
                throw new QueryException(\sprintf(
                    $item === [] ? '%s: a list inside a list has no meaning. For a node without properties, write %s::node().' : '%s: a list inside a list has no meaning.',
                    $name,
                    $property->valueNodeShape()->name,
                ));
            }
            $class = $item['shape'] ?? null;
            unset($item['shape']);
            if ($class === null && \count($item) === 1 && \in_array(array_key_first($item), self::ID_KEYS, true)) {
                return new NodeId(self::id(reset($item)));
            }
            if ($class !== null && !$class instanceof NodeShape && (!\is_string($class) || !is_a($class, Shape::class, true))) {
                throw new QueryException(\sprintf('%s: `shape` is a shape class, like Person::class, or a shape of a catalog.', $name));
            }

            return self::nested($item, $class === null ? null : $property->shape($class), $property);
        }
        self::refuseOther($item, $property);
        $value = $item instanceof Operand ? $item->toValue() : Values::of($item, $name);
        $read = match (true) {
            $value instanceof Path => $value->labels(),
            $value instanceof ContextId => $value->property?->label,
            default => null,
        };
        if ($read !== null) {
            throw new QueryException(\sprintf(
                '%s cannot be given a property as it is ("%s"). Make it a value first: ->str(), or another method.',
                $name,
                $read,
            ));
        }
        if ($value instanceof Count) {
            throw new QueryException(\sprintf('%s cannot be given a count: that is for reading.', $name));
        }

        $value = Values::usable($value, $name);

        return $property->datatype === Xsd::date->value ? Days::in($value) : $value;
    }

    /** A row or a context is of a shape. When that has nothing to do with the shape of the values, the node is another than was meant. */
    private static function refuseOther(mixed $item, PropertyShape $property): void
    {
        $expected = $property->namedShape();
        $shape = match (true) {
            $item instanceof Row => Shapes::tryByIri($item->shapeIri()),
            $item instanceof ContextNode => $item->toShape(),
            default => null,
        };
        if ($expected !== null && $shape !== null && !$shape->isSameOrSubShapeOf($expected) && !$expected->isSameOrSubShapeOf($shape)) {
            throw new QueryException(\sprintf(
                'The values of %s are of shape %s, and this node is a %s. If it is both, give the node without its shape: %s.',
                $property->describe(),
                $expected->name,
                $shape->name,
                $item instanceof Row ? 'new Node($row->iri())' : \sprintf('QueryContext::get($name, %s::class)', $expected->name),
            ));
        }
    }

    /** @param array<array-key, mixed> $data */
    private static function nested(array $data, ?NodeShape $shape, PropertyShape $property): NodeData
    {
        $expected = $property->namedShape();
        $shape ??= $expected;
        if ($shape === null) {
            throw new QueryException(\sprintf(
                '%s does not say which shape its values have, so a new one has to: Topic::node([…]), or \'shape\' => Topic::class in the array.',
                $property->describe(),
            ));
        }
        if ($expected !== null && !$shape->isSameOrSubShapeOf($expected)) {
            throw new QueryException(\sprintf('The values of %s are of shape %s, and %s is not that or a sub-shape of it.', $property->describe(), $expected->name, $shape->name));
        }

        return self::node($data, $shape, $expected, isNested: true);
    }

    /** @param array<array-key, mixed> $value */
    private static function change(array $value, PropertyShape $property): SetChange
    {
        if ($property->valueShape === null) {
            throw new QueryException(\sprintf('%s cannot be changed with `add` and `remove`: that is for relations with a `shape`. Give all its values.', $property->describe()));
        }
        $add = null;
        if (\array_key_exists('add', $value)) {
            $items = \is_array($value['add']) && array_is_list($value['add']) ? $value['add'] : [$value['add']];
            $add = self::items($items, $property)->items;
        }

        return new SetChange($add, \array_key_exists('remove', $value) ? self::removed($value['remove'], $property) : null);
    }

    /** @return list<NodeId|ContextId> */
    private static function removed(mixed $nodes, PropertyShape $property): array
    {
        $removed = [];
        foreach (\is_array($nodes) && array_is_list($nodes) ? $nodes : [$nodes] as $node) {
            $value = $node === null || \is_scalar($node) ? null : self::item($node, $property);
            // A context stays one until the query is written.
            if (!$value instanceof NodeId && !$value instanceof ContextId) {
                throw new QueryException(\sprintf('`remove` on %s takes the nodes to take away: new Node(\'https://…\').', $property->describe()));
            }
            $removed[] = $value;
        }

        return $removed;
    }

    private static function orderedList(mixed $value, PropertyShape $property): ListValue
    {
        if (!\is_array($value) || !array_is_list($value)) {
            throw new QueryException(\sprintf('%s is an ordered list: give it an array with all its members, in order.', $property->describe()));
        }
        $items = [];
        foreach ($value as $member) {
            $item = \is_array($member) || $member === null ? null : self::item($member, $property);
            $fits = match ($property->list) {
                ValueKind::Literals => $item instanceof Literal,
                ValueKind::Nodes => $item instanceof NodeId,
                default => $item instanceof Literal || $item instanceof NodeId,
            };
            $items[] = $fits && $item !== null ? $item : throw new QueryException(\sprintf(
                'A member of the list %s must be %s, not %s.',
                $property->describe(),
                match ($property->list) {
                    ValueKind::Literals => 'a literal',
                    ValueKind::Nodes => 'a node, like new Node(\'https://…\')',
                    default => 'a literal or a node',
                },
                get_debug_type($member),
            ));
        }

        return new ListValue($items);
    }
}

<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\Path;
use Linked\Shape;
use Linked\Shapes;

/**
 * Finds the properties of nodes for queries.
 *
 * @internal
 */
final class Members
{
    /** What reading a property off a path gives. */
    public static function read(NodeShape $shape, Path $path, string $name): Selectable
    {
        return self::proxy(self::property($shape, $name), $path);
    }

    public static function proxy(PropertyShape $property, Path $path): Selectable
    {
        $path = $path->to($property);

        return match (true) {
            $property->list !== null => new ListValue($path),
            $property->isRelation() => $path->isMany() ? new Many($path, $property->valueNodeShape()) : new One($path, $property->valueNodeShape()),
            $path->isMany() => new LiteralSet($path, $property->literalType),
            default => LiteralExpression::typed($property->literalType, $path),
        };
    }

    public static function property(NodeShape $shape, string $name): PropertyShape
    {
        return $shape->member($name) ?? throw new QueryException(\sprintf(
            '%s has no property "%s". It has: %s.%s',
            $shape->name,
            $name,
            implode(', ', array_map(static fn(PropertyShape $property) => $property->member, $shape->allProperties())),
            $shape->isRoot() ? ' If the node is of a shape that has it, say so first: ->as(Topic::class).' : '',
        ));
    }

    /** A dotted path of names, from a node of a shape. */
    public static function path(NodeShape $shape, string $names): Selectable
    {
        $result = new One(new Path(), $shape);
        if ($names === '') {
            return $result;
        }
        foreach (explode('.', $names) as $name) {
            if (!$result instanceof NodePath) {
                throw new QueryException(\sprintf('"%s" of %s goes on after a literal: "%s" has no properties.', $names, $shape->name, $name));
            }
            $result = $result->__get($name);
        }

        return $result;
    }

    /**
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape
     *
     * @return NodeShape<T>
     */
    public static function shape(string|NodeShape $shape): NodeShape
    {
        return \is_string($shape) ? Shapes::of($shape) : $shape;
    }
}

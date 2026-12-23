<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\NodeKind;
use Linked\PackageRegistry;
use Linked\Shape;

/**
 * The metadata of {@see Shape} itself: the two properties every shape has.
 *
 * They are not PHP properties of `Shape`, so that a shape is free to give its own `$type` any PHP type.
 *
 * @internal
 */
final class RootShape
{
    /** The label of a node's types as queries write it. */
    public const TYPES = '$type';

    public static function create(): NodeShape
    {
        $package = PackageRegistry::core();
        $id = $package->shapeIri('Shape');

        return new NodeShape($id, 'Shape', Shape::class, $package, properties: [
            new PropertyShape(
                $id . '.label',
                'label',
                'label',
                PropertyPath::iri('http://www.w3.org/2000/01/rdf-schema#label'),
                maxCount: 1,
                nodeKind: NodeKind::Literal,
                literalType: LiteralType::String,
            ),
            new PropertyShape(
                $id . '.type',
                'type',
                'type',
                PropertyPath::iri('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
                nodeKind: NodeKind::Iri,
                valueShape: Shape::class,
            ),
        ]);
    }

    public static function types(): PropertyShape
    {
        return new PropertyShape(PackageRegistry::core()->shapeIri('Shape') . '.' . self::TYPES, self::TYPES, self::TYPES, nodeKind: NodeKind::Iri, valueShape: Shape::class);
    }
}

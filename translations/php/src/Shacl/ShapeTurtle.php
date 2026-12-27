<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Exception\ShapeException;
use Linked\Meta;
use Linked\Node;
use Linked\NodeDescription;
use Linked\Shape;
use Linked\Shapes;
use Linked\Text\TurtleWriter;

/**
 * Shapes as SHACL in Turtle. The same shapes give the same text, in whatever order they are given.
 *
 *     file_put_contents('shapes.ttl', ShapeTurtle::ofPackage('acme'));
 */
final class ShapeTurtle
{
    /**
     * The shapes as they are declared.
     *
     * @param iterable<class-string<Shape>|Meta\NodeShape|NodeDescription<NodeShape>> $shapes       classes, shapes found with
     *                                                                                              {@see Shapes}, or shapes as data
     * @param array<string, string>                                                   $prefixes     namespaces by prefix, besides those
     *                                                                                              of SHACL and RDF that are always there
     * @param string|null                                                             $ownNamespace the namespace of the empty prefix
     */
    public static function of(iterable $shapes, array $prefixes = [], ?string $ownNamespace = null): string
    {
        $turtle = new TurtleWriter($prefixes, $ownNamespace);
        $names = [];
        foreach ($shapes as $shape) {
            $data = ShapeData::of($shape);
            self::refuseSecond($names, $data->iri, $shape);
            $turtle->add(ShapeData::checked($data->declared, $data->iri));
        }

        return $turtle->write();
    }

    /**
     * The shapes of a package, whose own namespace gets the empty prefix. Null when it has none.
     *
     * @param array<string, string> $prefixes
     */
    public static function ofPackage(string $package, array $prefixes = []): ?string
    {
        $shapes = Shapes::ofPackage($package);

        return $shapes === [] ? null : self::of($shapes, $prefixes, $shapes[0]->package?->shapeIri(''));
    }

    /**
     * What {@see of()} leaves out: the constraints that a sync makes, which say that a node that is owned
     * (`contains`) has one owner. Null when there are none.
     *
     * @param iterable<class-string<Shape>|Meta\NodeShape> $shapes
     * @param array<string, string>                        $prefixes
     */
    public static function ofSingleOwners(iterable $shapes, array $prefixes = [], ?string $ownNamespace = null): ?string
    {
        $constraints = [];
        $names = [];
        foreach ($shapes as $shape) {
            $data = ShapeData::of($shape);
            self::refuseSecond($names, $data->iri, $shape);
            foreach ($data->constraints as $constraint) {
                $constraints[] = [$data->iri, $constraint];
            }
        }
        if ($constraints === []) {
            return null;
        }
        $turtle = new TurtleWriter($prefixes, $ownNamespace);
        $link = Shapes::of(NodeShape::class)->property('generatedShapes')->path->term ?? '';
        foreach ($constraints as [$owner, $constraint]) {
            /** @var string $iri */
            $iri = $constraint['__id'];
            $turtle->add(ShapeData::checked($constraint, $iri));
            $turtle->link($owner, $link, new Node($iri));
        }

        return $turtle->write();
    }

    /**
     * Two shapes with one IRI would be written as one that neither of them is.
     *
     * @param array<string, string>                                         $names what has each IRI so far
     * @param class-string<Shape>|Meta\NodeShape|NodeDescription<NodeShape> $shape
     */
    private static function refuseSecond(array &$names, string $iri, string|Meta\NodeShape|NodeDescription $shape): void
    {
        $name = match (true) {
            \is_string($shape) => $shape,
            $shape instanceof Meta\NodeShape => $shape->class ?? $shape->name,
            default => 'the shape given as data (' . spl_object_id($shape) . ')',
        };
        if (($names[$iri] ??= $name) !== $name) {
            throw new ShapeException(\sprintf('%s and %s both have the shape IRI %s. Give one another name.', $names[$iri], $name, $iri));
        }
    }
}

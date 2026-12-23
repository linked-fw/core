<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\ShapeException;
use Linked\Meta\NodeShape;
use Linked\Meta\RootShape;
use Linked\Meta\ShapeReader;

/**
 * Every shape the program knows.
 *
 * A shape is read from its class when it is first used. Register your shapes at start-up when something
 * has to find them without naming them: by IRI, by the class they describe, or to list them all.
 */
final class Shapes
{
    private const BUILT_IN = [
        RdfList::class,
        Graph\NamedGraph::class,
        Graph\OntologyGraph::class,
        Graph\ShapesGraph::class,
        Graph\ComponentsGraph::class,
        Graph\DraftGraph::class,
    ];

    /** @var array<class-string<Shape>, NodeShape> */
    private static array $byClass = [];

    /** @var array<string, class-string<Shape>> */
    private static array $byIri = [];

    /** @param class-string<Shape> ...$classes */
    public static function register(string ...$classes): void
    {
        foreach ($classes as $class) {
            self::of($class);
        }
    }

    /**
     * The shape that a class declares.
     *
     * @template T of Shape
     *
     * @param class-string<T> $class
     *
     * @return NodeShape<T>
     */
    public static function of(string $class): NodeShape
    {
        /** @var NodeShape<T> the key is the class it was read from */
        return self::$byClass[$class] ?? self::read($class);
    }

    /** @param class-string $class */
    private static function read(string $class): NodeShape
    {
        if (!is_a($class, Shape::class, true)) {
            throw new ShapeException(\sprintf('%s is no shape: it does not extend %s.', $class, Shape::class));
        }
        $shape = $class === Shape::class ? RootShape::create() : ShapeReader::read($class);
        $known = self::$byIri[$shape->id] ?? null;
        if ($known !== null) {
            throw new ShapeException(\sprintf('%s and %s both have the shape IRI %s. Give one another name: #[LinkedShape(name: \'…\')].', $known, $class, $shape->id));
        }
        self::$byIri[$shape->id] = $class;

        return self::$byClass[$class] = $shape;
    }

    /**
     * The IRI of a shape, without reading its properties.
     *
     * @param class-string<Shape> $class
     */
    public static function iriOf(string $class): string
    {
        return self::$byClass[$class]->id
            ?? ($class === Shape::class ? self::of($class)->id : ShapeReader::iri($class));
    }

    /** A shape by its IRI, among those registered. */
    public static function byIri(string $iri): NodeShape
    {
        return self::tryByIri($iri) ?? throw new ShapeException(\sprintf(
            'No registered shape is called <%s>. Register its class at start-up: Shapes::register(Person::class).',
            $iri,
        ));
    }

    public static function tryByIri(string $iri): ?NodeShape
    {
        self::registerBuiltIn();

        return isset(self::$byIri[$iri]) ? self::$byClass[self::$byIri[$iri]] : null;
    }

    /** @return list<NodeShape> every shape read so far, the built-in ones included */
    public static function all(): array
    {
        self::registerBuiltIn();

        return array_values(self::$byClass);
    }

    /**
     * The shape that describes the instances of an RDF class.
     *
     * Of several, the least specific one is taken; between those, the first by IRI.
     */
    public static function describing(string $targetClass): ?NodeShape
    {
        $matches = array_filter(self::all(), static fn(NodeShape $shape) => $shape->effectiveTargetClass() === $targetClass);
        $broadest = array_filter($matches, static function (NodeShape $shape) use ($matches): bool {
            foreach ($matches as $other) {
                if ($other !== $shape && $shape->isSameOrSubShapeOf($other)) {
                    return false;
                }
            }

            return true;
        });
        usort($broadest, static fn(NodeShape $a, NodeShape $b) => strcmp($a->id, $b->id));

        return $broadest[0] ?? null;
    }

    private static function registerBuiltIn(): void
    {
        self::register(Shape::class, ...self::BUILT_IN);
    }
}

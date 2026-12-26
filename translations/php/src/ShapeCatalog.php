<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\ShapeException;
use Linked\Meta\NodeShape;
use Linked\Meta\Overrides;
use Linked\Meta\PropertyShape;
use Linked\Meta\WireReader;

/**
 * Shapes that are known at run time only, such as those a project keeps in its store. Unlike the registered
 * ones there can be several with one IRI, each in its own catalog: one per project, or per version of one.
 *
 * ```php
 * $catalog = ShapeCatalog::from(json_decode($json, true), name: 'draft');
 * $task = $catalog->get('https://acme.example/shape/Task');
 *
 * Select::of($task)->select(fn ($t) => [$t->title, $t->assignee->name]);
 * ```
 *
 * A catalog never changes, and holds the given shapes and those the library brings. What it lacks is unknown in
 * it, also when a class is registered for it. A query stays with the catalog of its shape: there is no active
 * one, so nothing of one request can show in another, in whatever fiber it runs. The JSON of a query does not
 * name the catalog.
 */
final class ShapeCatalog implements \Countable
{
    /** @var array<string, NodeShape> */
    private array $shapes = [];

    /** @var array<string, NodeShape> by the IRI of the property */
    private array $declaring = [];

    /** @var array<string, string> what a shape extends that the catalog has not, by the IRI of the shape */
    private array $missing = [];

    /** @param array<string, array<array-key, mixed>> $wires by IRI */
    private function __construct(public readonly string $name, array $wires)
    {
        foreach (Shapes::BUILT_IN as $class) {
            $shape = Shapes::read($class);
            $this->shapes[$shape->id] = $shape;
        }
        $wires = array_diff_key($wires, $this->shapes);
        foreach (array_keys($wires) as $iri) {
            $this->add((string) $iri, $wires, []);
        }
        // In the order they were given, not that of who extends whom.
        $given = array_map(fn(int|string $iri) => $this->shapes[$iri], array_combine(array_keys($wires), array_keys($wires)));
        $this->shapes = [...array_diff_key($this->shapes, $given), ...$given];
    }

    /**
     * Makes a catalog of shapes as data, in the form that {@see NodeShape::toArray()} gives and other Linked
     * libraries exchange. Of two with one IRI the last counts, and one with the IRI of a shape that the library
     * brings is left out. The data may come from anywhere: it is checked, and nothing in it is run.
     *
     * @param iterable<mixed> $shapes each an array as `json_decode($json, true)` gives it
     * @param string          $name   what messages call it
     */
    public static function from(iterable $shapes, string $name = 'catalog'): self
    {
        $wires = [];
        foreach ($shapes as $shape) {
            $wires[WireReader::iriOf($shape)] = $shape;
        }

        /** @var array<string, array<array-key, mixed>> $wires one that is no array has no IRI */
        return new self($name, $wires);
    }

    /**
     * A shape by its IRI. By its class, it is the shape of the catalog with the IRI of that class: editors then
     * know its properties, but which it has is up to the catalog.
     *
     * @template T of Shape
     *
     * @param class-string<T>|string $shape
     *
     * @return ($shape is class-string<T> ? NodeShape<T> : NodeShape<Shape>)
     */
    public function get(string $shape): NodeShape
    {
        return $this->tryGet($shape) ?? throw new ShapeException(\sprintf('The catalog "%s" has no shape %s.', $this->name, self::iri($shape)));
    }

    /** A shape by its IRI or its class, or null when the catalog has none. */
    public function tryGet(string $shape): ?NodeShape
    {
        return $this->shapes[self::iri($shape)] ?? null;
    }

    public function has(string $shape): bool
    {
        return $this->tryGet($shape) !== null;
    }

    /** @return list<NodeShape> those the library brings first, then the given ones */
    public function all(): array
    {
        return array_values($this->shapes);
    }

    /** How many shapes it has, with those that the library brings. */
    public function count(): int
    {
        return \count($this->shapes);
    }

    /**
     * The shapes that describe the instances of an RDF class; see {@see Shapes::describing()}.
     *
     * @return list<NodeShape>
     */
    public function describing(string|NodeReference $targetClass): array
    {
        return Shapes::nearest($this->all(), $targetClass instanceof NodeReference ? $targetClass->iri() : Prefix::toFull($targetClass));
    }

    /** @internal the shape that declares a property of the catalog */
    public function declaring(PropertyShape $property): ?NodeShape
    {
        return $this->declaring[$property->id] ?? null;
    }

    /** @internal the IRI of the shape that one of the catalog extends, when the catalog does not have that */
    public function missingParent(string $iri): ?string
    {
        return $this->missing[$iri] ?? null;
    }

    /** @return array{name: string, shapes: list<string>} */
    public function __debugInfo(): array
    {
        return ['name' => $this->name, 'shapes' => array_keys($this->shapes)];
    }

    public function __serialize(): never
    {
        throw new \LogicException('A ShapeCatalog is not serialized. Keep the data it was made from.');
    }

    private static function iri(string $shape): string
    {
        return is_subclass_of($shape, Shape::class) || $shape === Shape::class ? Shapes::iriOf($shape) : $shape;
    }

    /**
     * Adds a shape after the one it extends.
     *
     * @param array<string, array<array-key, mixed>> $wires
     * @param array<string, true>                    $below the shapes that extend it, by IRI
     */
    private function add(string $iri, array $wires, array $below): ?NodeShape
    {
        if (isset($this->shapes[$iri]) || !isset($wires[$iri])) {
            return $this->shapes[$iri] ?? null;
        }
        if (isset($below[$iri])) {
            throw new ShapeException(\sprintf('The shape <%s> extends itself, by way of %s.', $iri, implode(', ', array_map(static fn(string $other) => "<$other>", array_keys($below)))));
        }
        $extended = WireReader::extended($wires[$iri], $iri);
        $parent = $extended === null ? null : $this->add($extended, $wires, [...$below, $iri => true]);
        if ($extended !== null && $parent === null) {
            $this->missing[$iri] = $extended;
        }
        $shape = WireReader::read($wires[$iri], $parent ?? Shapes::of(Shape::class), $this);
        foreach ($shape->properties as $property) {
            $this->declaring[$property->id] ??= $shape;
            $problem = $parent === null ? null : Overrides::problem($property, $parent);
            if ($problem !== null) {
                Warnings::say(\sprintf('The property %s of the catalog "%s" does not narrow what it inherits: %s. The shape is used as it is; correct it where it is stored.', $property->describe(), $this->name, $problem));
            }
        }

        return $this->shapes[$iri] = $shape;
    }
}

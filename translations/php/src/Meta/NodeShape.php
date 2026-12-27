<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Package;
use Linked\Shape;
use Linked\ShapeCatalog;

/**
 * A shape as data: what its class, its attributes and its parents declare, or what a catalog was given.
 *
 * @template-covariant TShape of Shape = Shape
 */
final readonly class NodeShape
{
    /**
     * @param class-string<TShape>|null $class             null for a shape of a catalog, which is data only
     * @param Package|null              $package           null for a shape of a catalog that names none
     * @param self<Shape>|null          $parent            the shape it extends; null only for the root shape
     * @param list<PropertyShape>       $properties        its own properties, in declaration order
     * @param string|null               $targetClass       the class its instances have: its own, else that of its parent
     * @param list<string>              $ignoredProperties
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $class,
        public ?Package $package,
        public ?self $parent = null,
        public array $properties = [],
        public ?string $targetClass = null,
        public ?string $description = null,
        public bool $dependent = false,
        public bool $sharedTargetClass = false,
        public ?bool $closed = null,
        public array $ignoredProperties = [],
        /** Where the shapes it has to do with are; null for the registered ones. */
        public ?ShapeCatalog $catalog = null,
    ) {}

    public function isRoot(): bool
    {
        return $this->parent === null;
    }

    /** @return non-empty-list<self<Shape>> the shape, its parent, and so on up to the root */
    public function lineage(): array
    {
        return [$this, ...($this->parent?->lineage() ?? [])];
    }

    /** @return list<self<Shape>> the shapes it extends, nearest first, the root shape last */
    public function superShapes(): array
    {
        return \array_slice($this->lineage(), 1);
    }

    /** Whether it extends the other, directly or not. No shape is a sub-shape of itself. */
    public function isSubShapeOf(self $other): bool
    {
        return $this->id !== $other->id && $this->isSameOrSubShapeOf($other);
    }

    public function isSameOrSubShapeOf(self $other): bool
    {
        return \in_array($other->id, array_column($this->lineage(), 'id'), true);
    }

    /** A property by its label, its own first, then its parents'. `$type` is found on every shape. */
    public function property(string $label): ?PropertyShape
    {
        return $this->first(static fn(PropertyShape $property) => $property->label === $label)
            ?? ($label === RootShape::TYPES ? RootShape::types() : null);
    }

    /** One of its own properties by label; {@see property()} looks in its parents too. */
    public function ownProperty(string $label): ?PropertyShape
    {
        return array_column($this->properties, null, 'label')[$label] ?? null;
    }

    /** A property by its PHP name, or else by its label. */
    public function member(string $name): ?PropertyShape
    {
        return $this->first(static fn(PropertyShape $property) => $property->member === $name) ?? $this->property($name);
    }

    /** @param \Closure(PropertyShape): bool $matches */
    private function first(\Closure $matches): ?PropertyShape
    {
        foreach ($this->propertiesOfLineage() as $property) {
            if ($matches($property)) {
                return $property;
            }
        }

        return null;
    }

    /** @return list<PropertyShape> its own properties, then those of each parent, also where a nearer shape redeclares one */
    public function propertiesOfLineage(): array
    {
        return array_merge(...array_map(static fn(self $shape) => $shape->properties, $this->lineage()));
    }

    /** @return list<PropertyShape> every property once, its own first */
    public function allProperties(): array
    {
        $byLabel = [];
        foreach ($this->propertiesOfLineage() as $property) {
            $byLabel[$property->label] ??= $property;
        }

        return array_values($byLabel);
    }

    /** @return list<string> every label once, its own first */
    public function labels(): array
    {
        return array_map(static fn(PropertyShape $property) => $property->label, $this->allProperties());
    }

    /**
     * The metadata as data: IRIs as `{id}`, and only what is set.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_filter([
            'name' => $this->name,
            'package' => $this->package?->name,
            'id' => $this->id,
            'description' => $this->description,
            'dependent' => $this->dependent ?: null,
            'sharedTargetClass' => $this->sharedTargetClass ?: null,
            'closed' => $this->closed,
            'ignoredProperties' => $this->ignoredProperties === [] ? null : array_map(static fn(string $id) => ['id' => $id], $this->ignoredProperties),
            'extends' => $this->parent === null || $this->parent->isRoot() ? null : ['id' => $this->parent->id],
            'targetClass' => $this->targetClass === null ? null : ['id' => $this->targetClass],
            'propertyShapes' => array_map(static fn(PropertyShape $property) => $property->toArray(), $this->properties),
        ], static fn(mixed $value) => $value !== null);
    }
}

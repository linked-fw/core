<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Package;
use Linked\Shape;

/**
 * A shape as data: what its class, its attributes and its parents declare.
 *
 * @template-covariant TShape of Shape = Shape
 */
final readonly class NodeShape
{
    /**
     * @param class-string<TShape> $class
     * @param self<Shape>|null     $parent            the shape it extends; null only for the root shape
     * @param list<PropertyShape>  $properties        its own properties, in declaration order
     * @param list<string>         $ignoredProperties
     */
    public function __construct(
        public string $id,
        public string $name,
        public string $class,
        public Package $package,
        public ?self $parent = null,
        public array $properties = [],
        public ?string $targetClass = null,
        public ?string $description = null,
        public bool $dependent = false,
        public bool $sharedTargetClass = false,
        public bool $closed = false,
        public array $ignoredProperties = [],
    ) {}

    public function isRoot(): bool
    {
        return $this->parent === null;
    }

    /** @return non-empty-list<self> the shape, its parent, and so on up to the root */
    public function lineage(): array
    {
        return [$this, ...($this->parent?->lineage() ?? [])];
    }

    public function isSameOrSubShapeOf(self $other): bool
    {
        foreach ($this->lineage() as $shape) {
            if ($shape->id === $other->id) {
                return true;
            }
        }

        return false;
    }

    /** The class its instances have: its own, else that of the nearest parent that names one. */
    public function effectiveTargetClass(): ?string
    {
        return $this->targetClass ?? $this->parent?->effectiveTargetClass();
    }

    /** A property by its label, its own first, then its parents'. `$type` is found on every shape. */
    public function property(string $label): ?PropertyShape
    {
        return $this->first(static fn(PropertyShape $property) => $property->label === $label)
            ?? ($label === RootShape::TYPES ? RootShape::types() : null);
    }

    /** A property by its PHP name, or else by its label. */
    public function member(string $name): ?PropertyShape
    {
        return $this->first(static fn(PropertyShape $property) => $property->member === $name) ?? $this->property($name);
    }

    /** @param \Closure(PropertyShape): bool $matches */
    private function first(\Closure $matches): ?PropertyShape
    {
        foreach ($this->lineage() as $shape) {
            foreach ($shape->properties as $property) {
                if ($matches($property)) {
                    return $property;
                }
            }
        }

        return null;
    }

    /** @return list<PropertyShape> every property once, its own first */
    public function allProperties(): array
    {
        $byLabel = [];
        foreach ($this->lineage() as $shape) {
            foreach ($shape->properties as $property) {
                $byLabel[$property->label] ??= $property;
            }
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
            'package' => $this->package->name,
            'id' => $this->id,
            'description' => $this->description,
            'dependent' => $this->dependent ?: null,
            'sharedTargetClass' => $this->sharedTargetClass ?: null,
            'closed' => $this->closed ?: null,
            'ignoredProperties' => $this->ignoredProperties === [] ? null : array_map(static fn(string $id) => ['id' => $id], $this->ignoredProperties),
            'extends' => $this->parent === null || $this->parent->isRoot() ? null : ['id' => $this->parent->id],
            'targetClass' => $this->targetClass === null ? null : ['id' => $this->targetClass],
            'propertyShapes' => array_map(static fn(PropertyShape $property) => $property->toArray(), $this->properties),
        ], static fn(mixed $value) => $value !== null);
    }
}

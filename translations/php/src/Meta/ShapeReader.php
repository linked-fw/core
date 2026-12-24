<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\Disallow;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Exception\ShapeException;
use Linked\Node;
use Linked\NodeKind;
use Linked\Package;
use Linked\Prefixes;
use Linked\RdfList;
use Linked\Shape;
use Linked\Shapes;
use Linked\Text\JavaScriptPattern;

/**
 * Turns a shape class and its attributes into a {@see NodeShape}.
 *
 * @internal
 */
final class ShapeReader
{
    /** The words the wire format combines conditions with. */
    private const RESERVED_LABELS = ['and', 'or', 'not'];

    /** What a list property cannot say, because its value is one list that it owns. */
    private const NOT_ON_LISTS = ['shape', 'class', 'datatype', 'nodeKind', 'contains', 'maxCount'];

    /** @param class-string<Shape> $class */
    public static function attribute(string $class): LinkedShape
    {
        $attributes = (new \ReflectionClass($class))->getAttributes(LinkedShape::class);

        return ($attributes[0] ?? throw new ShapeException(\sprintf(
            '%s extends Shape but has no #[LinkedShape] attribute. Add one: #[LinkedShape(targetClass: \'https://…\')].',
            $class,
        )))->newInstance();
    }

    /** @param class-string<Shape> $class */
    public static function package(string $class): Package
    {
        $name = self::attribute($class)->package;

        return $name === null ? Package::ofClass($class) : Package::named($name);
    }

    /** @param class-string<Shape> $class */
    public static function iri(string $class): string
    {
        return self::package($class)->shapeIri(self::name($class));
    }

    /** @param class-string<Shape> $class */
    private static function name(string $class): string
    {
        return self::attribute($class)->name ?? (new \ReflectionClass($class))->getShortName();
    }

    /** @param class-string<Shape> $class */
    public static function read(string $class): NodeShape
    {
        $reflection = new \ReflectionClass($class);
        $attribute = self::attribute($class);
        $parentClass = get_parent_class($class);
        \assert($parentClass !== false && is_a($parentClass, Shape::class, true));
        $parent = Shapes::read($parentClass);
        $id = self::iri($class);

        foreach ([...$reflection->getMethods(), ...$reflection->getReflectionConstants()] as $member) {
            if ($member->getDeclaringClass()->name === $class && [...$member->getAttributes(Property::class), ...$member->getAttributes(Disallow::class)] !== []) {
                throw new ShapeException(\sprintf('%s::%s has #[Property] or #[Disallow], and is no property. Put the attribute on a property: public ?string $%2$s.', $class, $member->name));
            }
        }
        $properties = [];
        foreach ($reflection->getProperties() as $property) {
            if ($property->getDeclaringClass()->name !== $class) {
                continue;
            }
            if ($property->getAttributes(Disallow::class) !== []) {
                $properties[] = self::disallowed($id, $property, $parent);
            } elseif (($given = $property->getAttributes(Property::class)) !== []) {
                $properties[] = self::property($id, $property, $given[0]->newInstance(), $parent);
            }
        }

        self::refuseTwins($class, $properties, $parent);

        return new NodeShape(
            $id,
            self::name($class),
            $class,
            self::package($class),
            $parent,
            $properties,
            self::iriOf($attribute->targetClass) ?? $parent->targetClass,
            self::text($attribute->description),
            $attribute->dependent,
            $attribute->sharedTargetClass,
            $attribute->closed,
            array_map(self::iriOf(...), $attribute->ignoredProperties),
        );
    }

    /**
     * One name on the wire is one PHP property, also over the parents.
     *
     * @param list<PropertyShape> $properties
     */
    private static function refuseTwins(string $class, array $properties, NodeShape $parent): void
    {
        $members = [];
        foreach ([...$parent->allProperties(), ...$properties] as $property) {
            $other = $members[$property->label] ??= $property->member;
            if ($other !== $property->member) {
                throw new ShapeException(\sprintf('$%s and $%s of %s are both called "%s" in queries on the wire. Give one another `label`, or redeclare the property under its own name.', $other, $property->member, $class, $property->label));
            }
        }
        $labels = array_column($parent->allProperties(), 'label', 'member');
        foreach ($properties as $property) {
            if (($labels[$property->member] ?? $property->label) !== $property->label) {
                throw new ShapeException(\sprintf('%s::$%s is called "%s" in queries on the wire by a parent shape; redeclaring it cannot make that "%s".', $class, $property->member, $labels[$property->member], $property->label));
            }
        }
    }

    private static function disallowed(string $shapeId, \ReflectionProperty $property, NodeShape $parent): PropertyShape
    {
        $inherited = $parent->member($property->name) ?? throw new ShapeException(\sprintf(
            '#[Disallow] on %s::$%s: no parent shape has that property.',
            $property->class,
            $property->name,
        ));

        return self::with($inherited, [
            'id' => $shapeId . '.' . $inherited->label,
            // What core does: without a number of its own to replace, the property stays as it is.
            'maxCount' => $inherited->statesMaxCount ? 0 : $inherited->maxCount,
        ]);
    }

    private static function property(string $shapeId, \ReflectionProperty $property, Property $given, NodeShape $parent): PropertyShape
    {
        $where = $property->class . '::$' . $property->name;
        $inherited = $parent->member($given->label ?? $property->name);
        $label = $given->label ?? $inherited->label ?? $property->name;
        if (\in_array($label, self::RESERVED_LABELS, true) || str_starts_with($label, '$')) {
            throw new ShapeException(\sprintf(
                'The name "%s" of %s is reserved: the wire format uses `and`, `or`, `not` and names with a `$` itself. Give another one with #[Property(label: \'…\')]; the path can stay.',
                $label,
                $where,
            ));
        }
        if ($given->list !== null) {
            foreach (self::NOT_ON_LISTS as $option) {
                if ($given->{$option} !== null) {
                    throw new ShapeException(\sprintf('The list property %s cannot also have `%s`: its value is one ordered list that it owns, of literals or nodes.', $where, $option));
                }
            }
        }
        $type = $inherited === null ? TypeFacts::of($property, $given, $where) : TypeFacts::repeated($property);
        $datatype = $given->datatype instanceof Datatype ? $given->datatype->value : ($given->datatype === null ? null : Prefixes::resolve($given->datatype));
        $datatype ??= $given->shape === null && $given->class === null ? $type->datatype : null;
        $isLiteral = $datatype !== null;
        if ($datatype === Datatype::Any->value) {
            $datatype = null;
        }
        $valueShape = $given->shape ?? ($isLiteral ? null : $type->shape);
        $class = self::iriOf($given->class);
        $nodeKind = match (true) {
            \is_array($given->nodeKind) => NodeKind::anyOf($given->nodeKind),
            $given->nodeKind !== null => $given->nodeKind,
            $given->list !== null => null,
            $isLiteral => NodeKind::Literal,
            $valueShape !== null || $class !== null => NodeKind::Iri,
            default => $type->nodeKind,
        };
        if ($given->contains === true && $given->shape === null && $type->shape === null) {
            throw new ShapeException(\sprintf('%s has `contains` but no `shape`: what is owned in turn is read from the shape of the value. Name the shape, or drop `contains`.', $where));
        }
        $path = $given->path === null ? $inherited?->path : PropertyPath::from($given->path);
        if ($path === null) {
            throw new ShapeException(\sprintf('%s has no `path`. Name the RDF property it stands for: #[Property(path: \'https://…\')].', $where));
        }

        $shape = new PropertyShape(
            $shapeId . '.' . $label,
            $label,
            $property->name,
            $path,
            self::text($given->name),
            self::text($given->description),
            $given->required === true ? 1 : ($given->minCount ?? ($given->required === false ? null : $type->minCount)) ?? $inherited?->minCount,
            $given->list !== null ? 1 : $given->maxCount ?? $type->maxCount ?? $inherited?->maxCount,
            $datatype ?? ($isLiteral || $class !== null || $valueShape !== null ? null : $inherited?->datatype),
            $nodeKind ?? ($given->list === null ? $inherited?->nodeKind : null),
            $given->list !== null ? RdfList::class : $valueShape ?? ($isLiteral ? null : $inherited?->valueShape),
            $class ?? ($isLiteral ? null : $inherited?->class),
            $given->list ?? $inherited?->list,
            $given->list !== null || ($given->contains ?? $inherited->contains ?? false),
            $given->in === null ? $type->in : array_map(static fn(mixed $value) => $value instanceof \BackedEnum ? $value->value : $value, $given->in),
            self::iriOf($given->equals),
            self::iriOf($given->disjoint),
            self::iriOf($given->lessThan),
            self::iriOf($given->lessThanOrEquals),
            self::fixed($given->hasValue),
            self::fixed($given->defaultValue),
            $given->minInclusive,
            $given->maxInclusive,
            $given->minExclusive,
            $given->maxExclusive,
            $given->minLength,
            $given->maxLength,
            $given->pattern === null ? null : self::pattern($given->pattern, $given->patternFlags ?? ''),
            ($given->patternFlags ?? '') === '' ? null : JavaScriptPattern::flags($given->patternFlags),
            $given->order,
            self::iriOf($given->group),
            $given->displayRank,
            $given->displayHidden,
            $given->deactivated ?? $inherited?->deactivated,
            $given->sortBy === null ? null : PropertyPath::from($given->sortBy),
            LiteralType::ofDatatype($datatype) ?? $type->literalType ?? $inherited->literalType ?? LiteralType::Any,
            $given->list === null && ($given->maxCount ?? $type->maxCount) !== null,
        );
        Overrides::check($shape, $parent, $where);

        return $shape;
    }

    /** The pattern as every library stores it, when it is one that can be used. */
    private static function pattern(string $pattern, string $flags): string
    {
        JavaScriptPattern::of($pattern, $flags);

        return JavaScriptPattern::source($pattern);
    }

    /** An empty name or description says nothing, and core does not keep it. */
    private static function text(?string $text): ?string
    {
        return $text === '' ? null : $text;
    }

    /** The value, and of a date that may change a copy that does not. */
    private static function fixed(string|int|float|bool|Node|\DateTimeInterface|null $value): string|int|float|bool|Node|\DateTimeImmutable|null
    {
        return $value instanceof \DateTimeInterface ? \DateTimeImmutable::createFromInterface($value) : $value;
    }

    /** @param array<string, mixed> $changes */
    private static function with(PropertyShape $property, array $changes): PropertyShape
    {
        // @phpstan-ignore argument.type (the names and types are those of the constructor's own properties)
        return new PropertyShape(...[...get_object_vars($property), ...$changes]);
    }

    /** @return ($iri is null ? null : string) */
    private static function iriOf(string|Node|null $iri): ?string
    {
        return $iri instanceof Node ? $iri->id : ($iri === null ? null : Prefixes::resolve($iri));
    }
}

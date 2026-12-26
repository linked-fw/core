<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\PropertyOptions;
use Linked\Exception\ShapeException;
use Linked\Node;
use Linked\NodeReference;
use Linked\Package;
use Linked\Prefix;
use Linked\Query\Days;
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
    public const RESERVED_LABELS = ['and', 'or', 'not'];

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
            if ($member->getDeclaringClass()->name === $class && [...$member->getAttributes(PropertyOptions::class, \ReflectionAttribute::IS_INSTANCEOF), ...$member->getAttributes(DisallowProperty::class)] !== []) {
                throw new ShapeException(\sprintf('%s::%s has the attribute of a property, and is none. Put the attribute on a property: public ?string $%2$s.', $class, $member->name));
            }
        }
        $properties = [];
        foreach ($reflection->getProperties() as $property) {
            if ($property->getDeclaringClass()->name !== $class) {
                continue;
            }
            if ($property->getAttributes(DisallowProperty::class) !== []) {
                $properties[] = self::disallowed($id, $property, $parent);
            } elseif (($given = $property->getAttributes(PropertyOptions::class, \ReflectionAttribute::IS_INSTANCEOF)) !== []) {
                $properties[] = self::property($id, $property, $given[0]->newInstance(), $parent);
            } else {
                self::refuseUnknownAttribute($property);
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

    /** PHP passes over an attribute whose class was not imported, and the shape would be without the property. */
    private static function refuseUnknownAttribute(\ReflectionProperty $property): void
    {
        foreach ($property->getAttributes() as $attribute) {
            $name = strrchr('\\' . $attribute->getName(), '\\');
            if (\in_array($name, ['\LiteralProperty', '\ObjectProperty', '\LinkedProperty', '\DisallowProperty'], true) && !class_exists($attribute->getName())) {
                throw new ShapeException(\sprintf('%s::$%s has the attribute %s, which is no class. Import it: use Linked\Attribute%s;', $property->class, $property->name, $attribute->getName(), $name));
            }
        }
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
            '#[DisallowProperty] on %s::$%s: no parent shape has that property.',
            $property->class,
            $property->name,
        ));

        $shape = self::with($inherited, [
            'id' => $shapeId . '.' . $inherited->label,
            'maxCount' => 0,
            // That it takes no value holds. What it asked for while it was switched off would need one.
            ...$inherited->deactivated === true ? ['deactivated' => false, 'minCount' => null, 'hasValue' => null, 'equals' => null] : [],
        ]);
        Overrides::check($shape, $parent, $property->class . '::$' . $property->name);

        return $shape;
    }

    private static function property(string $shapeId, \ReflectionProperty $property, PropertyOptions $given, NodeShape $parent): PropertyShape
    {
        $where = $property->class . '::$' . $property->name;
        $inherited = $parent->member($given->label ?? $property->name);
        $label = $given->label ?? $inherited->label ?? $property->name;
        if (\in_array($label, self::RESERVED_LABELS, true) || str_starts_with($label, '$')) {
            throw new ShapeException(\sprintf(
                'The name "%s" of %s is reserved: the wire format uses `and`, `or`, `not` and names with a `$` itself. Give another one with the option `label`; the path can stay.',
                $label,
                $where,
            ));
        }
        if ($given->list) {
            foreach (self::NOT_ON_LISTS as $option) {
                if ($given->{$option} !== null) {
                    throw new ShapeException(\sprintf('The list property %s cannot also have `%s`: its value is one ordered list that it owns, of literals or nodes.', $where, $option));
                }
            }
        }
        $type = $inherited === null ? TypeFacts::of($property, $given, $where) : TypeFacts::repeated($property);
        $list = $given->list ? $given->kind : null;
        $isArray = $property->getType() instanceof \ReflectionNamedType && $property->getType()->getName() === 'array';
        $datatype = self::iriOf($given->datatype) ?? ($given->shape === null && $given->class === null ? $type->datatype : null);
        $literalType = LiteralType::ofDatatype($datatype);
        if ($type->literalType === LiteralType::Typed && ($literalType !== null || $type->datatype !== null && $type->datatype !== $datatype)) {
            throw new ShapeException(\sprintf('%s has the type %s, and its datatype <%s> has another one.', $where, $property->getType(), $datatype));
        }
        // What the attribute alone says holds where no parent says it better.
        $isLiteral = $datatype !== null || $type->literalType !== null || $inherited === null && $given->kind === ValueKind::Literals;
        $valueShape = $given->shape ?? ($isLiteral ? null : $type->shape);
        $class = self::iriOf($given->class);
        $nodeKind = match (true) {
            $given->nodeKind !== null => self::nodeKind($given->nodeKind, $where),
            $list !== null => null,
            $isLiteral => NodeKind::Literal,
            $valueShape !== null || $class !== null => NodeKind::Iri,
            default => $type->nodeKind ?? ($inherited === null && $given->kind === ValueKind::Nodes ? NodeKind::Iri : null),
        };
        if ($given->contains === true && $given->shape === null && $type->shape === null) {
            throw new ShapeException(\sprintf('%s has `contains` but no `shape`: what is owned in turn is read from the shape of the value. Name the shape, or drop `contains`.', $where));
        }
        $path = $given->path === null ? $inherited?->path : PropertyPath::from($given->path);
        if ($path === null) {
            throw new ShapeException(\sprintf('%s has no `path`. Name the RDF property it stands for: `path: Schema::name`.', $where));
        }

        $shape = new PropertyShape(
            $shapeId . '.' . $label,
            $label,
            $property->name,
            $path,
            self::text($given->name),
            self::text($given->description),
            $given->required === true ? 1 : ($given->minCount ?? ($given->required === false ? null : $type->minCount)) ?? $inherited?->minCount,
            $list !== null ? 1 : $given->maxCount ?? $type->maxCount ?? $inherited?->maxCount,
            $datatype ?? ($isLiteral || $class !== null || $valueShape !== null ? null : $inherited?->datatype),
            $nodeKind ?? ($list === null ? $inherited?->nodeKind : null),
            $list !== null ? RdfList::class : $valueShape ?? ($isLiteral ? null : $inherited?->valueShape),
            $class ?? ($isLiteral ? null : $inherited?->class),
            $list ?? $inherited?->list,
            $list !== null || ($given->contains ?? $inherited->contains ?? false),
            $given->in === null ? $type->in : array_map(self::allowed(...), $given->in),
            self::iriOf($given->equals),
            self::iriOf($given->disjoint),
            self::iriOf($given->lessThan),
            self::iriOf($given->lessThanOrEquals),
            self::fixed($given->hasValue, $datatype),
            self::fixed($given->defaultValue, $datatype),
            $given->minInclusive,
            $given->maxInclusive,
            $given->minExclusive,
            $given->maxExclusive,
            $given->minLength,
            $given->maxLength,
            $given->pattern === null ? null : self::pattern($given->pattern, $given->patternFlags ?? ''),
            ($given->patternFlags ?? '') === '' ? null : JavaScriptPattern::flags($given->patternFlags),
            $given->languageIn,
            $given->uniqueLang,
            $given->order,
            self::iriOf($given->group),
            $given->displayRank,
            $given->displayHidden,
            $given->deactivated ?? $inherited?->deactivated,
            $given->sortBy === null ? null : PropertyPath::from($given->sortBy),
            $literalType ?? $type->literalType ?? $inherited->literalType ?? ($isArray && LiteralType::isOfItsOwn($datatype) ? LiteralType::Typed : LiteralType::Any),
            $type->enum,
        );
        Overrides::check($shape, $parent, $where);

        return $shape;
    }

    /** @param string|NodeReference|non-empty-list<string|NodeReference> $given */
    private static function nodeKind(string|NodeReference|array $given, string $where): NodeKind
    {
        return NodeKind::anyOf(array_map(static fn(string|NodeReference $kind) => NodeKind::tryFrom(self::iriOf($kind)) ?? throw new ShapeException(\sprintf(
            '%s has the nodeKind %s. It is one of Shacl::IRI, Shacl::BlankNode, Shacl::Literal, Shacl::BlankNodeOrIRI, Shacl::IRIOrLiteral and Shacl::BlankNodeOrLiteral, or a list of two.',
            $where,
            self::iriOf($kind),
        )), \is_array($given) ? $given : [$given]));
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

    /** A value as it is kept: of a date that may change, a copy that does not. */
    private static function fixed(string|int|float|bool|\BackedEnum|NodeReference|\DateTimeInterface|null $value, ?string $datatype): string|int|float|bool|Node|\DateTimeImmutable|null
    {
        return match (true) {
            $value === null => null,
            $value instanceof \DateTimeInterface => Days::utc($value, $datatype),
            default => self::allowed($value),
        };
    }

    /** Of a term its node, of another enum its value. */
    private static function allowed(string|int|float|bool|\BackedEnum|NodeReference $value): string|int|float|bool|Node
    {
        return match (true) {
            $value instanceof NodeReference => new Node($value->iri()),
            $value instanceof \BackedEnum => $value->value,
            default => $value,
        };
    }

    /** @param array<string, mixed> $changes */
    private static function with(PropertyShape $property, array $changes): PropertyShape
    {
        // @phpstan-ignore argument.type (the names and types are those of the constructor's own properties)
        return new PropertyShape(...[...get_object_vars($property), ...$changes]);
    }

    /** @return ($iri is null ? null : string) */
    private static function iriOf(string|NodeReference|null $iri): ?string
    {
        return $iri instanceof NodeReference ? $iri->iri() : ($iri === null ? null : Prefix::toFull($iri));
    }
}

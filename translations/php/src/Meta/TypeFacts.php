<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Exception\ShapeException;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/**
 * What the PHP type of a property says about its values.
 *
 * @internal
 */
final readonly class TypeFacts
{
    /**
     * @param class-string<Shape>|null $shape
     * @param list<int|string>|null    $in
     */
    public function __construct(
        public ?int $minCount = null,
        public ?int $maxCount = null,
        public ?string $datatype = null,
        public ?NodeKind $nodeKind = null,
        public ?string $shape = null,
        public ?array $in = null,
        public ?LiteralType $literalType = null,
    ) {}

    public static function of(\ReflectionProperty $property, Property $given, string $where): self
    {
        $type = $property->getType();
        $saysWhatValuesAre = $given->datatype !== null || $given->shape !== null || $given->class !== null || $given->nodeKind !== null || $given->list !== null;
        if ($type instanceof \ReflectionNamedType && $type->getName() === 'mixed') {
            return new self();
        }
        if ($type instanceof \ReflectionNamedType && $type->getName() === 'array') {
            return $saysWhatValuesAre ? new self() : throw new ShapeException(\sprintf(
                '%s is an array, which does not say of what. Add `datatype: Datatype::String`, `shape: Person::class`, `class:`, `nodeKind:` or `list:`; type it `mixed` if its values can be anything.',
                $where,
            ));
        }
        $facts = $type instanceof \ReflectionNamedType ? self::ofOne(match ($type->getName()) {
            'self' => $property->class,
            'parent' => (string) get_parent_class($property->class),
            default => $type->getName(),
        }) : null;
        if ($facts === null && !$saysWhatValuesAre) {
            throw new ShapeException(\sprintf(
                '%s has %s, which does not say what its values are. Use a scalar, DateTimeInterface, a backed enum, a shape class, `array` or `mixed`, or give `datatype`, `shape`, `class` or `nodeKind`.',
                $where,
                $type === null ? 'no type' : 'the type ' . $type,
            ));
        }
        if ($type === null) {
            return new self();
        }

        return new self(
            $type->allowsNull() ? null : 1,
            1,
            $facts?->datatype,
            $facts?->nodeKind,
            $facts?->shape,
            $facts?->in,
            $facts?->literalType,
        );
    }

    /**
     * What the type of a redeclared property says again. PHP keeps the type, so the rest is inherited; but
     * the cases of an enum and the number of values are read off each declaration itself.
     */
    public static function repeated(\ReflectionProperty $property): self
    {
        $type = $property->getType();
        if (!$type instanceof \ReflectionNamedType || \in_array($type->getName(), ['mixed', 'array'], true)) {
            return new self();
        }

        return new self(maxCount: 1, in: self::ofOne($type->getName())?->in);
    }

    private static function ofOne(string $name): ?self
    {
        if (is_a($name, \DateTimeInterface::class, true)) {
            return self::literal(Datatype::DateTime, LiteralType::Date);
        }
        if ($name === Shape::class || $name === Node::class) {
            return new self(nodeKind: NodeKind::Iri);
        }
        if (is_subclass_of($name, Shape::class)) {
            return new self(shape: $name);
        }
        if (is_subclass_of($name, \BackedEnum::class)) {
            $values = array_map(static fn(\BackedEnum $case) => $case->value, $name::cases());

            return new self(datatype: Datatype::Any->value, in: $values, literalType: \is_int($values[0] ?? '') ? LiteralType::Number : LiteralType::String);
        }

        return match ($name) {
            // Core gives a string no datatype either, and the stored shape has to be the same.
            'string' => self::literal(Datatype::Any, LiteralType::String),
            'int' => self::literal(Datatype::Integer, LiteralType::Number),
            'float' => self::literal(Datatype::Double, LiteralType::Number),
            'bool' => self::literal(Datatype::Boolean, LiteralType::Boolean),
            default => null,
        };
    }

    private static function literal(Datatype $datatype, LiteralType $literalType): self
    {
        return new self(datatype: $datatype->value, literalType: $literalType);
    }
}

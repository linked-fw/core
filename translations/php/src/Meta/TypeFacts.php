<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\PropertyOptions;
use Linked\Exception\ShapeException;
use Linked\Extension\QueryExtensions;
use Linked\Node;
use Linked\Ontology\Term;
use Linked\Ontology\Xsd;
use Linked\Shape;
use Linked\TypedLiteral;

/**
 * What the PHP type of a property says about its values.
 *
 * @internal
 */
final readonly class TypeFacts
{
    /**
     * @param class-string<Shape>|null       $shape
     * @param list<int|string|Node>|null     $in
     * @param class-string<\BackedEnum>|null $enum
     */
    public function __construct(
        public ?int $minCount = null,
        public ?int $maxCount = null,
        public ?string $datatype = null,
        public ?NodeKind $nodeKind = null,
        public ?string $shape = null,
        public ?array $in = null,
        public ?LiteralType $literalType = null,
        public ?string $enum = null,
    ) {}

    public static function of(\ReflectionProperty $property, PropertyOptions $given, string $where): self
    {
        $type = $property->getType();
        if ($type instanceof \ReflectionNamedType && \in_array($type->getName(), ['mixed', 'array'], true)) {
            return new self();
        }
        $facts = $type instanceof \ReflectionNamedType ? self::ofOne(match ($type->getName()) {
            'self' => $property->class,
            'parent' => (string) get_parent_class($property->class),
            default => $type->getName(),
        }) : null;
        if ($facts === null && $type instanceof \ReflectionNamedType) {
            throw new ShapeException(\sprintf('%s has the type %s, which says nothing of a value in RDF. Use a scalar, DateTimeInterface, TypedLiteral, a backed enum, a shape class, Node, `array` or `mixed`.', $where, $type));
        }
        if ($facts?->literalType === LiteralType::Typed && $facts->datatype === null && $given->datatype === null) {
            throw new ShapeException(\sprintf('%s has the type %s, so it has to name its datatype: `datatype: \'https://…\'`.', $where, $type));
        }
        $isNode = $facts !== null && $facts->literalType === null;
        if ($isNode && $given->kind === ValueKind::Literals || $facts?->literalType !== null && $given->kind === ValueKind::Nodes) {
            throw new ShapeException(\sprintf('%s has the type %s, so its values are %s. Declare it with #[%s(…)].', $where, $type, ...$isNode ? ['nodes', 'ObjectProperty'] : ['literals', 'LiteralProperty']));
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
            $facts?->enum,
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

        $facts = self::ofOne($type->getName());

        return new self(maxCount: 1, in: $facts?->in, enum: $facts?->enum);
    }

    private static function ofOne(string $name): ?self
    {
        if (is_a($name, \DateTimeInterface::class, true)) {
            return self::literal(Xsd::dateTime, LiteralType::Date);
        }
        if (is_a($name, TypedLiteral::class, true)) {
            return new self(datatype: QueryExtensions::datatypeOf($name)?->datatype, literalType: LiteralType::Typed);
        }
        if ($name === Shape::class || $name === Node::class) {
            return new self(nodeKind: NodeKind::Iri);
        }
        if (is_subclass_of($name, Shape::class)) {
            return new self(shape: $name);
        }
        if (is_subclass_of($name, Term::class)) {
            return new self(nodeKind: NodeKind::Iri, in: array_map(static fn(Term $term) => new Node($term->iri()), $name::cases()), enum: $name);
        }
        if (is_subclass_of($name, \BackedEnum::class)) {
            $values = array_map(static fn(\BackedEnum $case) => $case->value, $name::cases());

            return new self(in: $values, literalType: \is_int($values[0] ?? '') ? LiteralType::Number : LiteralType::String, enum: $name);
        }

        return match ($name) {
            // Core gives a string no datatype either, and the stored shape has to be the same.
            'string' => new self(literalType: LiteralType::String),
            'int' => self::literal(Xsd::integer, LiteralType::Number),
            'float' => self::literal(Xsd::double, LiteralType::Number),
            'bool' => self::literal(Xsd::boolean, LiteralType::Boolean),
            default => null,
        };
    }

    private static function literal(Xsd $datatype, LiteralType $literalType): self
    {
        return new self(datatype: $datatype->value, literalType: $literalType);
    }
}

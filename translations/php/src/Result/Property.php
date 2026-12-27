<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Extension\QueryExtensions;
use Linked\Meta\LiteralType;
use Linked\Meta\PropertyShape;
use Linked\Meta\ValueKind;
use Linked\Model\ComputedField;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Ontology\Xsd;
use Linked\Query\Days;
use Linked\Shape;
use Linked\Shapes;

/**
 * Turns the JSON value of a property into the PHP value its declaration speaks of.
 *
 * @internal
 */
final class Property
{
    /** @return \Closure(mixed, string): mixed */
    public static function reader(PropertyShape $property): \Closure
    {
        $one = self::value($property);

        return $property->list !== null || $property->isMany()
            ? static fn(mixed $value, string $field): array => array_map(static fn(mixed $item) => $one($item, $field), self::list($value, $field))
            : self::orNull($one);
    }

    /**
     * For a property of which only the values that meet a condition are asked: core answers one.
     *
     * @return \Closure(mixed, string): mixed
     */
    public static function one(PropertyShape $property): \Closure
    {
        return self::orNull(self::value($property));
    }

    /** @return \Closure(mixed, string): mixed */
    public static function computed(ComputedField $computed): \Closure
    {
        $value = $computed->value;
        if ($value instanceof Operation && \in_array($value->name, ['min', 'max'], true) && $value->arguments[0] instanceof Path) {
            // One of the values of the property: a decimal without digits after the point is still a float.
            $property = $value->arguments[0]->segments[array_key_last($value->arguments[0]->segments) ?? 0] ?? null;
        }

        if ($value instanceof Operation && $value->name === 'count') {
            return self::count(...);
        }

        return self::orNull(isset($property)
            ? static fn(mixed $value, string $field) => self::typed($property, $value, $field)
            : static fn(mixed $value, string $field) => self::literal($computed->type, $value, $field));
    }

    public static function count(mixed $value, string $field): int
    {
        return \is_int($value) && $value >= 0 ? $value : throw Values::misfit($value, 'a number of 0 or more', $field);
    }

    /** @return list<mixed> */
    public static function list(mixed $value, string $field): array
    {
        return match (true) {
            $value === null => [],
            \is_array($value) && array_is_list($value) => $value,
            default => throw Values::misfit($value, 'a list', $field),
        };
    }

    /**
     * What a mutation answers of a property, which is what it was given.
     */
    public static function written(PropertyShape $property, mixed $value, string $field): mixed
    {
        if (\is_array($value) && (isset($value['added']) || isset($value['removed']))) {
            $items = static fn(string $key): array => array_map(
                static fn(mixed $item) => self::writtenOne($property, $item, $field),
                self::list($value[$key] ?? null, $field),
            );

            return new Change($items('added'), $items('removed'));
        }
        if ($value !== null && $property->list === null && $property->isRelation()) {
            return array_is_list((array) $value)
                ? array_map(static fn(mixed $item) => self::writtenOne($property, $item, $field), self::list($value, $field))
                : self::writtenOne($property, $value, $field);
        }

        return $value === null ? null : self::reader($property)($value, $field);
    }

    /** One of the values given to a property: of a node that was described, all of it. */
    private static function writtenOne(PropertyShape $property, mixed $value, string $field): mixed
    {
        return $property->isRelation() && \is_array($value) && \count($value) > 1
            ? RowReader::ofWritten($property->valueNodeShape(), $value, $field . '.')
            : self::value($property)($value, $field);
    }

    /** @return \Closure(mixed, string): mixed */
    private static function value(PropertyShape $property): \Closure
    {
        return static function (mixed $value, string $field) use ($property): mixed {
            $isNode = match ($property->list) {
                null => $property->isRelation() && ($property->mayLeadToLiterals() === false || \is_array($value) && isset($value['id'])),
                ValueKind::Anything => \is_array($value) && isset($value['id']),
                default => $property->list === ValueKind::Nodes,
            };
            $read = $isNode
                ? RowShape::of($property->list === null ? $property->valueNodeShape() : Shapes::of(Shape::class), [])->read($value, $field . '.')
                : self::typed($property, $value, $field);

            return $property->enum === null ? $read : self::enumCase($property->enum, $read, $field);
        };
    }

    private static function typed(PropertyShape $property, mixed $value, string $field): mixed
    {
        if (\is_string($value) && $property->datatype !== null && ($property->literalType === LiteralType::Typed || $property->literalType === LiteralType::Any && LiteralType::isOfItsOwn($property->datatype))) {
            return QueryExtensions::value($value, $property->datatype);
        }
        $read = self::literal($property->literalType, $value, $field);
        if ($read instanceof \DateTimeImmutable) {
            return Days::utc($read, $property->datatype);
        }
        if (!\is_int($read) && !\is_float($read)) {
            return $read;
        }

        return match (Xsd::tryFrom($property->datatype ?? '')) {
            Xsd::integer, Xsd::long => \is_int($read) || $read === floor($read) && abs($read) < 2 ** 63 ? (int) $read : throw Values::misfit($value, 'a whole number', $field),
            Xsd::decimal, Xsd::float, Xsd::double => (float) $read,
            default => $read,
        };
    }

    private static function literal(LiteralType $type, mixed $value, string $field): mixed
    {
        return match ($type) {
            LiteralType::String => \is_string($value) ? $value : throw Values::misfit($value, 'a text', $field),
            LiteralType::Number => \is_int($value) || \is_float($value) && is_finite($value) ? $value : throw Values::misfit($value, 'a number', $field),
            LiteralType::Boolean => \is_bool($value) ? $value : throw Values::misfit($value, 'true or false', $field),
            LiteralType::Date => Values::date($value, $field),
            LiteralType::Typed => Values::typed($value) ?? throw Values::misfit($value, 'a literal with its datatype', $field),
            LiteralType::Any => Values::typed($value) ?? match (true) {
                \is_scalar($value) && $value !== \INF && $value !== -\INF => $value,
                \is_array($value) && isset($value['id']) => Values::node($value, $field),
                default => Values::date($value, $field),
            },
        };
    }

    /** @param class-string<\BackedEnum> $enum */
    private static function enumCase(string $enum, mixed $value, string $field): \BackedEnum
    {
        $value = $value instanceof Row ? $value->iri() : $value;
        $case = null;
        if (\is_int($value) || \is_string($value)) {
            foreach ($enum::cases() as $one) {
                $case = $one->value === $value ? $one : $case;
            }
        }

        return $case ?? throw Values::misfit($value, 'a case of ' . $enum, $field);
    }

    /**
     * @param \Closure(mixed, string): mixed $read
     *
     * @return \Closure(mixed, string): mixed
     */
    private static function orNull(\Closure $read): \Closure
    {
        return static fn(mixed $value, string $field): mixed => $value === null ? null : $read($value, $field);
    }
}

<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Ontology\Xsd;

/** The kinds of literals that queries have methods for. */
enum LiteralType: string
{
    case String = 'string';
    case Number = 'number';
    case Boolean = 'boolean';
    case Date = 'date';
    case Any = 'literal';

    /** Whether a value is of this kind. */
    public function has(string|int|float|bool|\DateTimeInterface $value): bool
    {
        return match ($this) {
            self::String => \is_string($value),
            self::Number => \is_int($value) || \is_float($value),
            self::Boolean => \is_bool($value),
            self::Date => $value instanceof \DateTimeInterface,
            self::Any => true,
        };
    }

    public function describe(): string
    {
        return match ($this) {
            self::String => 'a string',
            self::Number => 'a number',
            self::Boolean => 'true or false',
            self::Date => 'a DateTimeInterface',
            self::Any => 'a literal',
        };
    }

    /** The kind a datatype implies; null when it says nothing. */
    public static function ofDatatype(?string $datatype): ?self
    {
        return match (Xsd::tryFrom($datatype ?? '')) {
            Xsd::string, Xsd::time => self::String,
            Xsd::boolean => self::Boolean,
            Xsd::integer, Xsd::long, Xsd::decimal, Xsd::float, Xsd::double => self::Number,
            Xsd::date, Xsd::dateTime => self::Date,
            default => null,
        };
    }
}

<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Datatype;

/** The kinds of literals that queries have methods for. */
enum LiteralType: string
{
    case String = 'string';
    case Number = 'number';
    case Boolean = 'boolean';
    case Date = 'date';
    case Any = 'literal';

    /** The kind a datatype implies; null when it says nothing. */
    public static function ofDatatype(?string $datatype): ?self
    {
        return match (Datatype::tryFrom($datatype ?? '')) {
            Datatype::String, Datatype::Time => self::String,
            Datatype::Boolean => self::Boolean,
            Datatype::Integer, Datatype::Long, Datatype::Decimal, Datatype::Float, Datatype::Double => self::Number,
            Datatype::Date, Datatype::DateTime => self::Date,
            default => null,
        };
    }
}

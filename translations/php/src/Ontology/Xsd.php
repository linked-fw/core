<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The datatypes of XML Schema that Linked uses. */
enum Xsd: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/2001/XMLSchema#';

    case string = self::NS . 'string';
    case boolean = self::NS . 'boolean';
    case date = self::NS . 'date';
    case integer = self::NS . 'integer';
    case float = self::NS . 'float';
    case double = self::NS . 'double';
    case time = self::NS . 'time';
    case duration = self::NS . 'duration';
    case decimal = self::NS . 'decimal';
    case gYear = self::NS . 'gYear';
    case long = self::NS . 'long';
    case dateTime = self::NS . 'dateTime';
}

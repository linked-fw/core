<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The terms of OWL that Linked uses. */
enum Owl: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/2002/07/owl#';

    case ObjectProperty = self::NS . 'ObjectProperty';
    case DatatypeProperty = self::NS . 'DatatypeProperty';
    case DataProperty = self::NS . 'DataProperty';
    case equivalentClass = self::NS . 'equivalentClass';
}

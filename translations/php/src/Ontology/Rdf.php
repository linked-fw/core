<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The terms of RDF that Linked uses. */
enum Rdf: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';

    case langString = self::NS . 'langString';
    case type = self::NS . 'type';
    case Property = self::NS . 'Property';
    case List = self::NS . 'List';
    case rest = self::NS . 'rest';
    case first = self::NS . 'first';
    case nil = self::NS . 'nil';
    case JSON = self::NS . 'JSON';
}

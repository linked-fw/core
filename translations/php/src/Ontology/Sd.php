<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The terms of SPARQL Service Description that Linked uses. */
enum Sd: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/ns/sparql-service-description#';

    case NamedGraph = self::NS . 'NamedGraph';
    case name = self::NS . 'name';
}

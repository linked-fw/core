<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The terms of RDF Schema that Linked uses. */
enum Rdfs: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/2000/01/rdf-schema#';

    case subPropertyOf = self::NS . 'subPropertyOf';
    case subClassOf = self::NS . 'subClassOf';
    case range = self::NS . 'range';
    case isDefinedBy = self::NS . 'isDefinedBy';
    case label = self::NS . 'label';
    case comment = self::NS . 'comment';
    case Literal = self::NS . 'Literal';
    case Datatype = self::NS . 'Datatype';
    case Class_ = self::NS . 'Class';
    case Resource = self::NS . 'Resource';
}

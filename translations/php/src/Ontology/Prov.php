<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The terms of PROV-O that Linked uses. */
enum Prov: string implements Term
{
    use Terms;

    public const NS = 'http://www.w3.org/ns/prov#';

    case wasAttributedTo = self::NS . 'wasAttributedTo';
}

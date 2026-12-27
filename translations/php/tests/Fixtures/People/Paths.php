<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Ontology\Term;
use Linked\Ontology\Terms;

/** The terms of the property paths. */
enum Paths: string implements Term
{
    use Terms;

    public const NS = 'linked://pp/';

    case Node = self::NS . 'Node';
    case email = self::NS . 'email';
    case knows = self::NS . 'knows';
    case manages = self::NS . 'manages';
    case name = self::NS . 'name';
    case phone = self::NS . 'phone';
}

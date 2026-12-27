<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Ontology\Term;
use Linked\Ontology\Terms;

/** The classes of the people shapes. */
enum Types: string implements Term
{
    use Terms;

    public const NS = 'https://example.org/types/';

    case Dog = self::NS . 'Dog';
    case Employee = self::NS . 'Employee';
    case Metric = self::NS . 'Metric';
    case Person = self::NS . 'Person';
    case Pet = self::NS . 'Pet';
}

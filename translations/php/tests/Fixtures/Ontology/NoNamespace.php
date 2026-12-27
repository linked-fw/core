<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Ontology;

use Linked\Ontology\Term;
use Linked\Ontology\Terms;

enum NoNamespace: string implements Term
{
    use Terms;

    public const NS = '';

    case Album = self::NS . 'Album';
    case _3DModel = self::NS . '3DModel';
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Ontology;

use Linked\Attribute\Ontology;
use Linked\Ontology\Term;
use Linked\Ontology\Terms;

#[Ontology(suggestedPrefix: 'mo', data: ['data/music.ttl'])]
enum Music: string implements Term
{
    use Terms;

    public const NS = 'https://example.org/music#';

    case Album = self::NS . 'Album';
    case _3DModel = self::NS . '3DModel';
}

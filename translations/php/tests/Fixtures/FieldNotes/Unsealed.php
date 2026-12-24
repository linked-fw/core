<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Unsealed')]
class Unsealed extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: Field::stated, maxCount: 3)]
    public array $stated;

    /** @var list<string> */
    #[LiteralProperty(path: Field::unlimited)]
    public array $unlimited;

    /** @var list<string> */
    #[LiteralProperty(path: Field::listed, list: true)]
    public array $listed;

    /** @var list<string> */
    #[LiteralProperty(path: Field::narrowed, maxCount: 2)]
    public array $narrowed;
}

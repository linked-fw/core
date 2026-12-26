<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Empty texts: as a value one says something, as a description it does not. */
#[LinkedShape(targetClass: 'field:Blank', description: '')]
class Blank extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: Field::defaults, defaultValue: '')]
    public array $defaults;

    /** @var list<string> */
    #[LiteralProperty(path: Field::has, hasValue: '')]
    public array $has;

    /** @var list<string> */
    #[LiteralProperty(path: Field::texts, name: '', description: '')]
    public array $texts;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Trail')]
final class IndexCard extends Shape
{
    #[LiteralProperty(path: Field::heading)]
    public ?string $heading;
}

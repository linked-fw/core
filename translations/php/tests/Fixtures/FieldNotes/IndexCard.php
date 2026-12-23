<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Trail')]
final class IndexCard extends Shape
{
    #[Property(path: new Node(Field::NS . 'heading'), datatype: Datatype::Any)]
    public ?string $heading;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** Empty texts: as a value one says something, as a description it does not. */
#[LinkedShape(targetClass: 'field:Blank', description: '')]
class Blank extends Shape
{
    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'defaults'), datatype: Datatype::Any, defaultValue: '')]
    public array $defaults;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'has'), datatype: Datatype::Any, hasValue: '')]
    public array $has;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'texts'), datatype: Datatype::Any, name: '', description: '')]
    public array $texts;
}

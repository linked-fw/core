<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Section', dependent: true)]
class Section extends Shape
{
    #[Property(path: new Node(Field::NS . 'heading'), datatype: Datatype::String)]
    public string $heading;

    #[Property(path: new Node(Field::NS . 'position'))]
    public ?int $position;

    /** @var list<Section> */
    #[Property(path: new Node(Field::NS . 'subsection'), shape: Section::class, contains: true)]
    public array $subsections;
}

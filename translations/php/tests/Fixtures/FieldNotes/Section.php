<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Section', dependent: true)]
class Section extends Shape
{
    #[LiteralProperty(path: Field::heading, datatype: Xsd::string)]
    public string $heading;

    #[LiteralProperty(path: Field::position)]
    public ?int $position;

    /** @var list<Section> */
    #[ObjectProperty(path: Field::subsection, shape: Section::class, contains: true)]
    public array $subsections;
}

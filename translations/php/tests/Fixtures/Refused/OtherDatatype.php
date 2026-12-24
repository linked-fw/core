<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Changes a datatype. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OtherDatatype extends Section
{
    #[LiteralProperty(datatype: Xsd::decimal)]
    public ?int $position;
}

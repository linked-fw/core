<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Changes a datatype. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OtherDatatype extends Section
{
    #[Property(datatype: Datatype::Decimal)]
    public ?int $position;
}

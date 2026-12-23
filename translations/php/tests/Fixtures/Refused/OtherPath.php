<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Changes a path. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OtherPath extends Section
{
    #[Property(path: 'field:otherHeading')]
    public string $heading;
}

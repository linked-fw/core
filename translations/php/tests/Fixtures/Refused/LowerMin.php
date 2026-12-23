<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Makes a required property optional. */
#[LinkedShape(package: '@example/Field_Notes')]
final class LowerMin extends Section
{
    #[Property(minCount: 0)]
    public string $heading;
}

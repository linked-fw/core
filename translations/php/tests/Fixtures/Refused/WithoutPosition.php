<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Is right itself: the property is optional above. */
#[LinkedShape(package: '@example/Field_Notes')]
class WithoutPosition extends Section
{
    #[DisallowProperty]
    public ?int $position;
}

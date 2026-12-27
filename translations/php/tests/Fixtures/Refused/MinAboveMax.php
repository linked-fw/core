<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** States a minimum above the inherited maximum. */
#[LinkedShape(package: '@example/Field_Notes')]
final class MinAboveMax extends Section
{
    #[LiteralProperty(minCount: 2)]
    public ?int $position;
}

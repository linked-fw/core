<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** States a maximum below the inherited minimum. */
#[LinkedShape(package: '@example/Field_Notes')]
final class MaxBelowMin extends Section
{
    #[LiteralProperty(maxCount: 0)]
    public string $heading;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

/** Allows no value where a shape further up requires one. */
#[LinkedShape(package: '@example/Field_Notes')]
final class DisallowRequiredAbove extends PlainSection
{
    #[DisallowProperty]
    public string $heading;
}

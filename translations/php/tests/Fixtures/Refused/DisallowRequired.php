<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Allows no value where its parent requires one. */
#[LinkedShape(package: '@example/Field_Notes')]
final class DisallowRequired extends Section
{
    #[DisallowProperty]
    public string $heading;
}

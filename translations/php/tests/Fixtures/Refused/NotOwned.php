<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Gives up owning its values. */
#[LinkedShape(package: '@example/Field_Notes')]
final class NotOwned extends Section
{
    /** @var list<Section> */
    #[Property(contains: false)]
    public array $subsections;
}

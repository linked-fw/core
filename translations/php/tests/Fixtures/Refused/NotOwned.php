<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Gives up owning its values. */
#[LinkedShape(package: '@example/Field_Notes')]
final class NotOwned extends Section
{
    /** @var list<Section> */
    #[LinkedProperty(contains: false)]
    public array $subsections;
}

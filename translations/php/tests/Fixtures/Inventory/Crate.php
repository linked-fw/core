<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Inventory;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;
use Linked\Tests\Fixtures\FieldNotes\Field;

/** Owns nodes, but has no class to name their owners by. */
#[LinkedShape]
final class Crate extends Shape
{
    /** @var list<Crate> */
    #[ObjectProperty(path: Field::lid, shape: Crate::class, contains: true)]
    public array $lids;
}

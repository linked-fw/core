<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

/** Gives two properties one name on the wire. */
#[LinkedShape(package: '@example/Field_Notes')]
final class TwinLabels extends Shape
{
    #[Property(path: 'field:x1')]
    public string $title;

    #[Property(path: 'field:x2', label: 'title')]
    public string $heading;
}

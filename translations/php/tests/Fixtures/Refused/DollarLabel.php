<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

/** Uses a name that queries keep for themselves. */
#[LinkedShape(package: '@example/Field_Notes')]
final class DollarLabel extends Shape
{
    #[Property(path: 'field:x5', label: '$price')]
    public ?string $price;
}

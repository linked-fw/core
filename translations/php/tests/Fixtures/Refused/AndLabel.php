<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

/** Uses a name that conditions keep for themselves. */
#[LinkedShape(package: '@example/Field_Notes')]
final class AndLabel extends Shape
{
    #[Property(path: 'field:x6')]
    public ?string $and;
}

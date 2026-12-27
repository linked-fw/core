<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Tests\Fixtures\People\Person;

/** Allows more values than its parent. */
#[LinkedShape(package: '@example/Field_Notes')]
final class HigherMax extends Person
{
    #[LiteralProperty(maxCount: 2)]
    public ?string $name;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Tests\Fixtures\People\Person;

/** Switches off a property of its parent. */
#[LinkedShape(package: '@example/Field_Notes')]
final class Deactivates extends Person
{
    #[LiteralProperty(deactivated: true)]
    public ?string $hobby;
}

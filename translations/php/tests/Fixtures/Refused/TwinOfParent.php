<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Tests\Fixtures\People\Person;

/** Takes the name of a property of the parent for another one. */
#[LinkedShape(package: '@example/Field_Notes')]
final class TwinOfParent extends Person
{
    #[LiteralProperty(path: 'https://example.org/props/name', label: 'name')]
    public string $fullName;
}

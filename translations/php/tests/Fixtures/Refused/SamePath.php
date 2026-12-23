<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Tests\Fixtures\People\Person;

/** Gives a path of its parent a second name. */
#[LinkedShape(package: '@example/Field_Notes')]
final class SamePath extends Person
{
    #[Property(path: new Node('https://example.org/props/hobby'), datatype: Datatype::Any)]
    public ?string $pastime;
}

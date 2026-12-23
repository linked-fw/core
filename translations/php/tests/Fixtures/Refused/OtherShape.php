<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Pet;

/** Changes the shape of the values to an unrelated one. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OtherShape extends Person
{
    #[Property(shape: Pet::class)]
    public ?Person $bestFriend;
}

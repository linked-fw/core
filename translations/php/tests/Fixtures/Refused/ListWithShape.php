<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;

/** Gives a list the shape of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithShape extends Shape
{
    /** @var list<Person> */
    #[ObjectProperty(path: 'field:x1', list: true, shape: Person::class)]
    public array $items;
}

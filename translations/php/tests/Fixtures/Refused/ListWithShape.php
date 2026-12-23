<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\ListOf;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;

/** Gives a list the shape of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithShape extends Shape
{
    /** @var list<Person> */
    #[Property(path: 'field:x1', list: ListOf::Nodes, shape: Person::class)]
    public array $items;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\ListOf;
use Linked\Shape;

/** Gives a list the datatype of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithDatatype extends Shape
{
    /** @var list<string> */
    #[Property(path: 'field:x2', list: ListOf::Literals, datatype: Datatype::String)]
    public array $items;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\ListOf;
use Linked\Shape;

/** Limits the values of a property that has one: the list. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithMaxCount extends Shape
{
    /** @var list<string> */
    #[Property(path: 'field:x3', list: ListOf::Literals, maxCount: 3)]
    public array $items;
}

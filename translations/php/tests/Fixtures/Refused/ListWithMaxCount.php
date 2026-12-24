<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Limits the values of a property that has one: the list. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithMaxCount extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: 'field:x3', list: true, maxCount: 3)]
    public array $items;
}

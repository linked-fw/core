<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

#[LinkedShape(targetClass: Types::Pet)]
class Pet extends Shape
{
    #[ObjectProperty(path: Props::bestFriend)]
    public ?Pet $bestFriend;
}

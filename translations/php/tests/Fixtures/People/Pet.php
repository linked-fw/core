<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: Vocabulary::TYPES . 'Pet')]
class Pet extends Shape
{
    #[Property(path: new Node(Vocabulary::PROPS . 'bestFriend'))]
    public ?Pet $bestFriend;
}

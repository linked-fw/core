<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;

#[LinkedShape(targetClass: Vocabulary::TYPES . 'Dog')]
final class Dog extends Pet
{
    #[Property(path: new Node(Vocabulary::PROPS . 'guardDogLevel'))]
    public ?int $guardDogLevel;
}

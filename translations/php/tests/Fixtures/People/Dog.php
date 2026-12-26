<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;

#[LinkedShape(targetClass: Types::Dog)]
final class Dog extends Pet
{
    #[LiteralProperty(path: Props::guardDogLevel)]
    public ?int $guardDogLevel;
}

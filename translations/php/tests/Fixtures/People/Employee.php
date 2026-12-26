<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;

#[LinkedShape(targetClass: Types::Employee)]
final class Employee extends Person
{
    #[LiteralProperty]
    public ?string $name;

    #[ObjectProperty(shape: Employee::class)]
    public ?Person $bestFriend;

    #[LiteralProperty(path: Props::employeeDepartment)]
    public ?string $department;
}

<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;

#[LinkedShape(targetClass: Vocabulary::TYPES . 'Employee')]
final class Employee extends Person
{
    #[Property]
    public ?string $name;

    #[Property(shape: Employee::class)]
    public ?Person $bestFriend;

    #[Property(path: new Node(Vocabulary::PROPS . 'employeeDepartment'), datatype: Datatype::Any)]
    public ?string $department;
}

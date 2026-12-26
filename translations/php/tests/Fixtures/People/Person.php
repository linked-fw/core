<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

#[LinkedShape(targetClass: Types::Person)]
class Person extends Shape
{
    #[LiteralProperty(path: Props::name)]
    public ?string $name;

    #[LiteralProperty(path: Props::hobby)]
    public ?string $hobby;

    /** @var list<string> */
    #[LiteralProperty(path: Props::nickName)]
    public array $nickNames;

    #[LiteralProperty(path: Props::birthDate)]
    public ?\DateTimeImmutable $birthDate;

    #[LiteralProperty(path: Props::isRealPerson)]
    public ?bool $isRealPerson;

    #[ObjectProperty(path: Props::bestFriend)]
    public ?Person $bestFriend;

    /** @var list<Person> */
    #[ObjectProperty(path: Props::hasFriend, shape: Person::class)]
    public array $friends;

    /** @var list<Pet> */
    #[ObjectProperty(path: Props::hasPet, shape: Pet::class)]
    public array $pets;

    #[ObjectProperty(path: Props::hasPet)]
    public ?Pet $firstPet;

    /** @var list<Person> */
    #[ObjectProperty(path: Props::pluralTestProp, shape: Person::class)]
    public array $pluralTestProp;
}

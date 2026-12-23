<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: Vocabulary::TYPES . 'Person')]
class Person extends Shape
{
    #[Property(path: new Node(Vocabulary::PROPS . 'name'), datatype: Datatype::Any)]
    public ?string $name;

    #[Property(path: new Node(Vocabulary::PROPS . 'hobby'), datatype: Datatype::Any)]
    public ?string $hobby;

    /** @var list<string> */
    #[Property(path: new Node(Vocabulary::PROPS . 'nickName'), datatype: Datatype::Any)]
    public array $nickNames;

    #[Property(path: new Node(Vocabulary::PROPS . 'birthDate'))]
    public ?\DateTimeImmutable $birthDate;

    #[Property(path: new Node(Vocabulary::PROPS . 'isRealPerson'))]
    public ?bool $isRealPerson;

    #[Property(path: new Node(Vocabulary::PROPS . 'bestFriend'))]
    public ?Person $bestFriend;

    /** @var list<Person> */
    #[Property(path: new Node(Vocabulary::PROPS . 'hasFriend'), shape: Person::class)]
    public array $friends;

    /** @var list<Pet> */
    #[Property(path: new Node(Vocabulary::PROPS . 'hasPet'), shape: Pet::class)]
    public array $pets;

    #[Property(path: new Node(Vocabulary::PROPS . 'hasPet'))]
    public ?Pet $firstPet;

    /** @var list<Person> */
    #[Property(path: new Node(Vocabulary::PROPS . 'pluralTestProp'), shape: Person::class)]
    public array $pluralTestProp;
}

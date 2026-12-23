<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'labels' => fn() => FieldSet::of(Person::class, 'name', 'friends'),
    'callback' => fn() => FieldSet::of(Person::class, fn($p) => [$p->name, $p->friends->name]),
    'shape-iri' => fn() => FieldSet::of(Shapes::byIri('https://linked.cm/shape/core/Person'), 'name'),
    'dotted' => fn() => FieldSet::of(Person::class, 'name', 'friends.name', 'bestFriend.friends.hobby'),
    'nested-object' => fn() => FieldSet::of(Person::class, ['friends' => ['name', 'hobby']]),
    'nested-fieldset' => fn() => FieldSet::of(Person::class, ['bestFriend' => FieldSet::of(Person::class, 'name', 'hobby')]),
    'fieldset-in-list' => fn() => FieldSet::of(Person::class, FieldSet::of(Person::class, 'name'), 'hobby'),
    'path-object' => fn() => FieldSet::of(Person::class, FieldSet::of(Person::class, 'bestFriend.name')->paths()[0], 'hobby'),
    'type' => fn() => FieldSet::of(Person::class, 'name', '$type', 'bestFriend.$type'),
    'subselect' => fn() => FieldSet::of(Person::class, fn($p) => ['friends' => $p->friends->select(fn($f) => [$f->name])]),
    'computed' => fn() => FieldSet::of(Person::class, fn($p) => ['len' => $p->name->length()]),
    'cast' => fn() => FieldSet::of(Person::class, fn($p) => [$p->pets->as(Dog::class)->guardDogLevel]),
];

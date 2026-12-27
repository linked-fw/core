<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'labels' => fn() => FieldSet::for(Person::class, ['name', 'friends']),
    'callback' => fn() => FieldSet::for(Person::class, fn($p) => [$p->name, $p->friends->name]),
    'shape-iri' => fn() => FieldSet::for(Shapes::byIri('https://linked.cm/shape/core/Person'), ['name']),
    'dotted' => fn() => FieldSet::for(Person::class, ['name', 'friends.name', 'bestFriend.friends.hobby']),
    'nested-object' => fn() => FieldSet::for(Person::class, ['friends' => ['name', 'hobby']]),
    'nested-fieldset' => fn() => FieldSet::for(Person::class, ['bestFriend' => FieldSet::for(Person::class, ['name', 'hobby'])]),
    'fieldset-in-list' => fn() => FieldSet::for(Person::class, [FieldSet::for(Person::class, ['name']), 'hobby']),
    'path-object' => fn() => FieldSet::for(Person::class, [FieldSet::for(Person::class, ['bestFriend.name'])->paths()[0], 'hobby']),
    'type' => fn() => FieldSet::for(Person::class, ['name', '$type', 'bestFriend.$type']),
    'subselect' => fn() => FieldSet::for(Person::class, fn($p) => ['friends' => $p->friends->select(fn($f) => [$f->name])]),
    'computed' => fn() => FieldSet::for(Person::class, fn($p) => ['len' => $p->name->strlen()]),
    'cast' => fn() => FieldSet::for(Person::class, fn($p) => [$p->pets->as(Dog::class)->guardDogLevel]),
];

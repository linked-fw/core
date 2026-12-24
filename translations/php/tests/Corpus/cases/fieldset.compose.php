<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Tests\Fixtures\People\Person;

return [
    'add' => fn() => FieldSet::for(Person::class, ['name'])->add(['hobby', 'name', 'friends.name']),
    'remove' => fn() => FieldSet::for(Person::class, ['name', 'hobby', 'friends'])->remove(['hobby']),
    'remove-nested' => fn() => FieldSet::for(Person::class, ['name', 'friends.name', 'hobby'])->remove(['name']),
    'pick' => fn() => FieldSet::for(Person::class, ['name', 'hobby', 'friends'])->pick(['friends', 'name']),
    'set' => fn() => FieldSet::for(Person::class, ['name', 'hobby'])->select(fn($p) => $p->friends),
    'select' => fn() => FieldSet::for(Person::class, ['name', 'hobby'])->select(fn($p) => $p->birthDate),
    'merge' => fn() => FieldSet::merge([
        FieldSet::for(Person::class, ['name', 'hobby']),
        FieldSet::for(Person::class, ['hobby', 'friends.name']),
        FieldSet::for(Person::class, ['name']),
    ]),
    'merge-aggregate' => fn() => FieldSet::merge([
        FieldSet::for(Person::class, ['friends']),
        FieldSet::for(Person::class, fn($p) => $p->friends->size()),
    ]),
    'in-select' => fn() => Select::of(Person::class)->select(FieldSet::for(Person::class, ['name'])->add(['hobby']))->limit(3),
    'empty' => fn() => FieldSet::for(Person::class, ['name'])->remove(['name']),
];

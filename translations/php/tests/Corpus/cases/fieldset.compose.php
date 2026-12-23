<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Tests\Fixtures\People\Person;

return [
    'add' => fn() => FieldSet::of(Person::class, 'name')->add('hobby', 'name', 'friends.name'),
    'remove' => fn() => FieldSet::of(Person::class, 'name', 'hobby', 'friends')->remove('hobby'),
    'remove-nested' => fn() => FieldSet::of(Person::class, 'name', 'friends.name', 'hobby')->remove('name'),
    'pick' => fn() => FieldSet::of(Person::class, 'name', 'hobby', 'friends')->pick('friends', 'name'),
    'set' => fn() => FieldSet::of(Person::class, 'name', 'hobby')->select('friends'),
    'select' => fn() => FieldSet::of(Person::class, 'name', 'hobby')->select(fn($p) => $p->birthDate),
    'merge' => fn() => FieldSet::merge(
        FieldSet::of(Person::class, 'name', 'hobby'),
        FieldSet::of(Person::class, 'hobby', 'friends.name'),
        FieldSet::of(Person::class, 'name'),
    ),
    'merge-aggregate' => fn() => FieldSet::merge(
        FieldSet::of(Person::class, 'friends'),
        FieldSet::of(Person::class, fn($p) => $p->friends->count()),
    ),
    'in-select' => fn() => Select::of(Person::class)->select(FieldSet::of(Person::class, 'name')->add('hobby'))->limit(3),
    'empty' => fn() => FieldSet::of(Person::class, 'name')->remove('name'),
];

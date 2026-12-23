<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'unnamed' => fn() => Person::select(fn($p) => $p->name->length()),
    'unnamed-list' => fn() => Person::select(fn($p) => [$p->name, $p->name->length(), $p->hobby->upper()]),
    'named' => fn() => Person::select(fn($p) => ['name' => $p->name, 'len' => $p->name->length()]),
    'nested-path' => fn() => Person::select(fn($p) => ['x' => $p->bestFriend->name->upper()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'len' => $f->name->length()])),
    'subselect-list' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->name->length()])),
    'subselect-deep' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => $f->bestFriend->select(fn($b) => ['x' => $b->name->concat('!')])),
    ),
    'cast' => fn() => Person::select(fn($p) => ['x' => $p->firstPet->as(Dog::class)->guardDogLevel->plus(1)]),
    'sort-cast' => fn() => Person::select('name')->orderBy(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->plus(1)),
];

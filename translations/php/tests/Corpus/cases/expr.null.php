<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'defined' => fn() => Person::select(fn($p) => ['x' => $p->hobby->isDefined()]),
    'not-defined' => fn() => Person::select(fn($p) => ['x' => $p->hobby->isNotDefined()]),
    'relation-defined' => fn() => Person::select(fn($p) => ['x' => $p->bestFriend->isDefined(), 'y' => $p->bestFriend->isNotDefined()]),
    'default' => fn() => Person::select(fn($p) => ['x' => $p->hobby->defaultTo('none')]),
    'default-path' => fn() => Person::select(fn($p) => ['x' => $p->hobby->defaultTo($p->name)]),
    'default-where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->defaultTo('none')->equals('none')),
];

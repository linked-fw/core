<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'shape' => fn() => Person::select('name')->minus(Employee::class),
    'condition' => fn() => Person::select('name')->minus(fn($p) => $p->hobby->equals('Chess')),
    'condition-and' => fn() => Person::select('name')->minus(fn($p) => $p->hobby->equals('Chess')->and($p->name->equals('Moa'))),
    'condition-quantifier' => fn() => Person::select('name')->minus(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa'))),
    'condition-term' => fn() => Person::select('name')->minus(fn($p) => $p->isBlank()),
    'property' => fn() => Person::select('name')->minus(fn($p) => $p->hobby),
    'properties' => fn() => Person::select('name')->minus(fn($p) => [$p->hobby, $p->nickNames]),
    'nested' => fn() => Person::select('name')->minus(fn($p) => [$p->bestFriend->name]),
    'nested-mixed' => fn() => Person::select('name')->minus(fn($p) => [$p->hobby, $p->bestFriend->friends->name]),
    'relation' => fn() => Person::select('name')->minus(fn($p) => $p->friends),
    'inherited' => fn() => Employee::select('name')->minus(fn($e) => [$e->name, $e->hobby]),
    'several' => fn() => Person::select('name')
        ->minus(Employee::class)
        ->minus(fn($p) => $p->hobby->equals('Chess'))
        ->minus(fn($p) => $p->friends),
];

<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'equals' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->equals(2)),
    'eq' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->equals(2)),
    'neq' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->notEquals(2)),
    'not-equals' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->notEquals(2)),
    'gt' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->gt(2)),
    'greater-than' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->gt(2)),
    'gte' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->gte(2)),
    'greater-than-or-equal' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->gte(2)),
    'lt' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->lt(2)),
    'less-than' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->lt(2)),
    'lte' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->lte(2)),
    'less-than-or-equal' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->lte(2)),
    'literal' => fn() => Person::select('name')->where(fn($p) => $p->nickNames->count()->gt(0)),
    'nested' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->friends->count()->gt(1)),
    'in-quantifier' => fn() => Person::select('name')->where(fn($p) => $p->friends->some(fn($f) => $f->friends->count()->gt(1))),
    'and' => fn() => Person::select('name')->where(fn($p) => $p->friends->count()->gt(1)->and($p->name->equals('Moa'))),
];

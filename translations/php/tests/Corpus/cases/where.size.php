<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'equals' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->equals(2)),
    'eq' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->equals(2)),
    'neq' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->notEquals(2)),
    'not-equals' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->notEquals(2)),
    'gt' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gt(2)),
    'greater-than' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gt(2)),
    'gte' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gte(2)),
    'greater-than-or-equal' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gte(2)),
    'lt' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->lt(2)),
    'less-than' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->lt(2)),
    'lte' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->lte(2)),
    'less-than-or-equal' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->lte(2)),
    'literal' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->nickNames->size()->gt(0)),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->friends->size()->gt(1)),
    'in-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->friends->size()->gt(1))),
    'and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gt(1)->and($p->name->equals('Moa'))),
    'second' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Semmy')->and($p->friends->size()->gt(1)),
    ),
    'not' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->size()->gt(1)->not(),
    ),
    'one-of' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->size()->oneOf([1, 2]),
    ),
    'not-one-of' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->size()->notOneOf([1, 2]),
    ),
    'two-sizes' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->size()->gt($p->nickNames->size()),
    ),
    'against-property' => fn() => Metric::select(fn($m) => $m->count)->where(fn($m) => $m->scores->size()->gt($m->count)),
    'argument' => fn() => Metric::select(fn($m) => $m->count)->where(fn($m) => $m->count->gt($m->scores->size())),
    'argument-equals' => fn() => Metric::select(fn($m) => $m->count)->where(fn($m) => $m->count->equals($m->scores->size())),
    'in-filter' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->friends->size()->gt(1))->name),
    'one-of-member' => fn() => Metric::select(fn($m) => $m->count)->where(fn($m) => $m->count->oneOf([$m->scores->size(), 7])),
];

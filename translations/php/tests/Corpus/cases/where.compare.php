<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'neq' => fn() => Metric::select('count')->where('count', '!=', 1),
    'not-equals' => fn() => Metric::select('count')->where(fn($m) => $m->count->notEquals(1)),
    'neq-string' => fn() => Person::select('name')->where(fn($p) => $p->name->notEquals('Alice')),
    'neq-boolean' => fn() => Person::select('name')->where(fn($p) => $p->isRealPerson->notEquals(true)),
    'gt' => fn() => Metric::select('count')->where('count', '>', 1),
    'greater-than' => fn() => Metric::select('count')->where(fn($m) => $m->count->gt(1)),
    'gte' => fn() => Metric::select('count')->where('count', '>=', 1),
    'greater-than-or-equal' => fn() => Metric::select('count')->where(fn($m) => $m->count->gte(1)),
    'lt' => fn() => Metric::select('count')->where('count', '<', 1),
    'less-than' => fn() => Metric::select('count')->where(fn($m) => $m->count->lt(1)),
    'lte' => fn() => Metric::select('count')->where('count', '<=', 1),
    'less-than-or-equal' => fn() => Metric::select('count')->where(fn($m) => $m->count->lte(1)),
    'date' => fn() => Person::select('name')->where('birthDate', '>', new DateTimeImmutable('2000-01-01 UTC')),
    'string' => fn() => Person::select('name')->where(fn($p) => $p->name->lt('M')),
    'path' => fn() => Metric::select('count')->where(fn($m) => $m->score->gt($m->rating)),
    'nested' => fn() => Person::select('name')->where('bestFriend.birthDate', '<=', new DateTimeImmutable('2000-01-01 UTC')),
    'range' => fn() => Metric::select('count')->where(fn($m) => $m->count->gte(1)->and($m->count->lt(10))),
    'string-gt' => fn() => Person::select('name')->where(fn($p) => $p->name->gt('M')),
    'string-gte' => fn() => Person::select('name')->where(fn($p) => $p->name->gte('M')),
    'string-lte' => fn() => Person::select('name')->where(fn($p) => $p->name->lte('M')),
    'date-gte' => fn() => Person::select('name')->where(fn($p) => $p->birthDate->gte(new DateTimeImmutable('2000-01-01 UTC'))),
];

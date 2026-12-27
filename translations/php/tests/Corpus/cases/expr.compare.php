<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'equals' => fn() => Person::select(fn($p) => ['isMoa' => $p->name->equals('Moa')]),
    'node-equals' => fn() => Person::select(fn($p) => ['isBest' => $p->bestFriend->equals(entity('p3'))]),
    'neq' => fn() => Metric::select(fn($m) => ['x' => $m->count->notEquals(1)]),
    'gt' => fn() => Metric::select(fn($m) => ['x' => $m->count->gt(1)]),
    'gte' => fn() => Metric::select(fn($m) => ['x' => $m->count->gte(1)]),
    'lt' => fn() => Metric::select(fn($m) => ['x' => $m->count->lt(1)]),
    'lte' => fn() => Metric::select(fn($m) => ['x' => $m->count->lte(1)]),
    'one-of' => fn() => Person::select(fn($p) => ['x' => $p->hobby->oneOf(['Chess', 'Go'])]),
    'not-one-of' => fn() => Person::select(fn($p) => ['x' => $p->hobby->notOneOf(['Chess'])]),
    'and-or-not' => fn() => Person::select(fn($p) => [
        'x' => $p->name->equals('Moa')->and($p->hobby->equals('Go')->or($p->isRealPerson->equals(true)))->not(),
    ]),
    'boolean-logic' => fn() => Person::select(fn($p) => [
        'x' => $p->isRealPerson->and($p->name->equals('Moa')),
        'y' => $p->isRealPerson->not(),
    ]),
];

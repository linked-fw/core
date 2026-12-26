<?php

declare(strict_types=1);

use Linked\Query\Expr;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'callback' => fn() => Dog::update(fn($d) => ['guardDogLevel' => $d->guardDogLevel->plus(1)])->for(entity('d1')),
    'mixed' => fn() => Person::update(fn($p) => ['name' => 'Bob', 'hobby' => $p->hobby->ucase()])->for(entity('p1')),
    'nested-path' => fn() => Person::update(fn($p) => ['hobby' => $p->bestFriend->name->ucase()])->for(entity('p1')),
    'two-fields' => fn() => Person::update(fn($p) => [
        'name' => $p->bestFriend->name->ucase(),
        'hobby' => $p->bestFriend->hobby->lcase(),
    ])->for(entity('p1')),
    'now' => fn() => Person::update(['birthDate' => Expr::now()])->for(entity('p1')),
    'if-then' => fn() => Metric::update(fn($m) => ['count' => Expr::ifThen($m->count->gt(10), 10, $m->count->plus(1))])->for(entity('m1')),
    'for-all' => fn() => Metric::update(fn($m) => ['count' => $m->count->plus(1)])->forAll(),
    'where' => fn() => Metric::update(fn($m) => ['count' => $m->count->plus(1)])->where(fn($p) => $p->count->lt(10)),
    'dates' => fn() => Metric::update(fn($m) => ['count' => $m->joinedOn->year()])->for(entity('m1')),
    'aggregate' => fn() => Metric::update(['count' => Expr::count()])->for(entity('m1')),
    'size' => fn() => Metric::update(fn($m) => ['count' => $m->count->plus($m->scores->size())])->for(entity('m1')),
];

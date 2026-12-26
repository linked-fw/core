<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'now' => fn() => Person::select(fn($p) => ['name' => $p->name, 'at' => Expr::now()]),
    'now-where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->birthDate->lt(Expr::now())),
    'concat' => fn() => Person::select(fn($p) => ['x' => Expr::concat($p->name->str(), ' & ', $p->bestFriend->name->ucase())]),
    'first-defined' => fn() => Person::select(fn($p) => ['x' => Expr::firstDefined($p->hobby->str(), $p->name->str(), 'Unknown')]),
    'if-then' => fn() => Person::select(fn($p) => ['x' => Expr::ifThen($p->name->equals('Moa'), 'yes', 'no')]),
    'if-then-nested' => fn() => Metric::select(fn($m) => [
        'x' => Expr::ifThen($m->count->gt(10), $m->count->minus(10), Expr::ifThen($m->count->gt(5), 1, 0)),
    ]),
    'if-then-where' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Expr::ifThen($p->name->equals('Quinn'), 'quinn', $p->hobby->str())->equals('quinn'),
    ),
    'not' => fn() => Person::select(fn($p) => ['x' => Expr::not($p->name->equals('Moa'))]),
    'count' => fn() => Person::select(fn() => ['n' => Expr::count()]),
    'concat-properties' => fn() => Person::select(fn($p) => ['x' => Expr::concat($p->name, ' ', $p->hobby)]),
    'first-defined-size' => fn() => Person::select(fn($p) => ['x' => Expr::firstDefined($p->friends->size(), 0)]),
    'if-then-property' => fn() => Person::select(fn($p) => ['x' => Expr::ifThen($p->isRealPerson, $p->name, $p->hobby)]),
    'not-property' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => Expr::not($p->isRealPerson)),
    'computed-argument' => fn() => Person::select(fn($p) => ['x' => $p->name->ucase()->concat($p->hobby)]),
    'computed-argument-size' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->strlen()->gt($p->friends->size())),
    'relation-argument' => fn() => Person::select(fn($p) => ['x' => Expr::firstDefined($p->bestFriend, $p->firstPet)]),
];

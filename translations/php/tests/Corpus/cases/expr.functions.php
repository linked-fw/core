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
];

<?php

declare(strict_types=1);

use Linked\Query\Expr;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'and' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Jogging'))),
    'and-operators' => fn() => Metric::select('count')->where('count', '>', 1)->where('rating', '<=', 4.5),
    'and-same-key' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->and($p->name->notEquals('Jinx'))),
    'and-three' => fn() => Person::select('name')->where('name', 'Moa')->where('hobby', 'Go')->where('isRealPerson', true),
    'and-four' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Moa')
            ->and($p->hobby->equals('Go'))
            ->and($p->isRealPerson->equals(true))
            ->and($p->bestFriend->equals(entity('p1'))),
    ),
    'and-right-nested' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->and($p->isRealPerson->equals(true))),
    ),
    'and-pairs' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Moa')
            ->and($p->hobby->equals('Go'))
            ->and($p->bestFriend->name->equals('Jinx')->and($p->isRealPerson->equals(true))),
    ),
    'or' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->or($p->hobby->equals('Jogging'))),
    'or-three' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->or($p->name->equals('Jinx'))->or($p->name->equals('Quinn'))),
    'or-then-and' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Jinx')->or($p->hobby->equals('Go'))->and($p->isRealPerson->equals(true)),
    ),
    'or-of-ands' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Jinx')->and($p->hobby->equals('Go'))->or($p->name->equals('Moa')->and($p->hobby->equals('Chess'))),
    ),
    'not' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->not()),
    'not-function' => fn() => Person::select('name')->where(fn($p) => Expr::not($p->name->equals('Moa'))),
    'not-and' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go'))->not()),
    'not-or' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->or($p->hobby->equals('Go'))->not()),
    'not-inside-and' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->not())),
    'or-inside-and' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->or($p->hobby->equals('Chess'))),
    ),
    'double-not' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Moa')->not()->not()),
    'boolean-property' => fn() => Person::select('name')->where(fn($p) => $p->isRealPerson->and($p->name->equals('Moa'))),
    'boolean-property-not' => fn() => Person::select('name')->where(fn($p) => $p->isRealPerson->not()),
    'boolean-property-or' => fn() => Person::select('name')->where(fn($p) => $p->isRealPerson->or($p->name->equals('Moa'))),
];

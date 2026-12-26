<?php

declare(strict_types=1);

use Linked\Query\Expr;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Jogging'))),
    'and-operators' => fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->gt(1))->where(fn($p) => $p->rating->lte(4.5)),
    'and-same-key' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->name->notEquals('Jinx'))),
    'and-three' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa'))->where(fn($p) => $p->hobby->equals('Go'))->where(fn($p) => $p->isRealPerson->equals(true)),
    'and-four' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')
            ->and($p->hobby->equals('Go'))
            ->and($p->isRealPerson->equals(true))
            ->and($p->bestFriend->equals(entity('p1'))),
    ),
    'and-right-nested' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->and($p->isRealPerson->equals(true))),
    ),
    'and-pairs' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')
            ->and($p->hobby->equals('Go'))
            ->and($p->bestFriend->name->equals('Jinx')->and($p->isRealPerson->equals(true))),
    ),
    'or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->or($p->hobby->equals('Jogging'))),
    'or-three' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->or($p->name->equals('Jinx'))->or($p->name->equals('Quinn'))),
    'or-then-and' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Jinx')->or($p->hobby->equals('Go'))->and($p->isRealPerson->equals(true)),
    ),
    'or-of-ands' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Jinx')->and($p->hobby->equals('Go'))->or($p->name->equals('Moa')->and($p->hobby->equals('Chess'))),
    ),
    'not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->not()),
    'not-function' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => Expr::not($p->name->equals('Moa'))),
    'not-and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go'))->not()),
    'not-or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->or($p->hobby->equals('Go'))->not()),
    'not-inside-and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->not())),
    'or-inside-and' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Go')->or($p->hobby->equals('Chess'))),
    ),
    'double-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->not()->not()),
    'boolean-property' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson->and($p->name->equals('Moa'))),
    'boolean-property-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson->not()),
    'boolean-property-or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson->or($p->name->equals('Moa'))),
    'boolean-property-nested' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->isRealPerson->and($p->name->equals('Semmy'))->or($p->hobby->equals('Chess')->and($p->name->equals('Jinx'))),
    ),
    'boolean-property-not-and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->isRealPerson->not())),
    'several-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->name->equals('Moa')->not()),
    'several-some-neq' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->notEquals('Moa'))),
    'several-literals-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->nickNames->equals('S')->not()),
    'several-double-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->nickNames->equals('S')->not()->not()),
    'several-not-or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->nickNames->equals('S')->or($p->name->equals('Moa'))->not()),
    'several-not-field' => fn() => Person::select(fn($p) => $p->nickNames)->where(fn($p) => $p->nickNames->equals('X')->not()),
    'boolean-property-alone' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->isRealPerson,
    ),
    'boolean-property-last' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')->and($p->isRealPerson),
    ),
    'boolean-property-last-or' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Moa')->or($p->isRealPerson),
    ),
    'boolean-property-path' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->bestFriend->isRealPerson,
    ),
    'boolean-property-outer' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa')->and($p->isRealPerson)),
    ),
    'boolean-property-both' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->published->and($a->published->not())),
    'untyped-property' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->title->equals('Dikes')->and($a->legacyId)),
    'untyped-property-not' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->legacyId->not()),
];

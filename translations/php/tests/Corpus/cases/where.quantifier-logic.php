<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'and-condition' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy')),
    ),
    'or-condition' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->or($p->name->equals('Semmy')),
    ),
    'and-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->pets->none(fn($x) => $x->isBlank())),
    ),
    'and-same-relation' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->friends->some(fn($f) => $f->name->equals('Moa'))),
    ),
    'or-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->or($p->friends->every(fn($f) => $f->name->equals('Moa'))),
    ),
    'chain-and' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy'))->and($p->hobby->equals('Go')),
    ),
    'chain-mixed' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))
            ->and($p->name->equals('Semmy'))
            ->or($p->hobby->equals('Go'))
            ->and($p->pets->some(fn($x) => $x->isIri())),
    ),
    'and-pair' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy')->and($p->hobby->equals('Go'))),
    ),
    'and-chain' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))
            ->and($p->pets->some(fn($x) => $x->isIri())->or($p->name->equals('Semmy'))),
    ),
    'and-computed' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->strlen()->gt(3)),
    ),
    'not-and' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy'))->not(),
    ),
    'not-or' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->none(fn($f) => $f->name->equals('Jinx'))->or($p->name->equals('Semmy'))->not(),
    ),
    'not-chain-quantifiers' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->pets->every(fn($x) => $x->isIri()))->not(),
    ),
    'not-unwraps' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy')->not())->not(),
    ),
    'not-chain-three' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy'))->or($p->hobby->equals('Go'))->not(),
    ),
    'not-twice' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy'))->not()->not(),
    ),
    'and-boolean-property' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->isRealPerson),
    ),
];

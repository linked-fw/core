<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'some-some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa')))),
    'some-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->friends->none(fn($g) => $g->name->equals('Moa')))),
    'some-every' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->friends->every(fn($g) => $g->name->equals('Moa')))),
    'every-some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa')))),
    'every-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->friends->none(fn($g) => $g->name->equals('Moa')))),
    'every-every' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->friends->every(fn($g) => $g->name->equals('Moa')))),
    'none-some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa')))),
    'none-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->friends->none(fn($g) => $g->name->equals('Moa')))),
    'none-every' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->friends->every(fn($g) => $g->name->equals('Moa')))),
    'three' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->pets->some(fn($x) => $x->isIri()))),
    ),
    'chain-inside' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa'))->and($f->name->equals('Jinx'))),
    ),
    'chain-inside-every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa'))->or($f->name->equals('Jinx'))),
    ),
    'chain-inside-none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->none(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa'))->and($f->name->equals('Jinx'))),
    ),
];

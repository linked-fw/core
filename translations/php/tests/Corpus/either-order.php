<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

/*
 * Core refuses a condition on related nodes behind another one, only because its types cannot hold it there.
 * Every translation takes both orders and writes what core writes for the other one: the case named here.
 */
return [
    'where.quantifier-logic/condition-first' => ['where.quantifier-logic/and-condition', fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Semmy')->and($p->friends->some(fn($f) => $f->name->equals('Jinx'))),
    )],
    'where.quantifier-logic/condition-first-or' => ['where.quantifier-logic/or-condition', fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->name->equals('Semmy')->or($p->friends->some(fn($f) => $f->name->equals('Jinx'))),
    )],
];

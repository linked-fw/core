<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'length' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->strlen()->gt(5)),
    'equals' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->lcase()->equals('moa')),
    'right-side' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals($p->hobby->ucase())),
    'and-two' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->strlen()->gt(5)->and($p->name->strlen()->lt(20))),
    'and-mixed' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Bob')->and($p->name->strlen()->gt(3))),
    'or-mixed' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->strlen()->gt(3)->or($p->name->equals('Bob'))),
    'chain' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->substr(1, 1)->ucase()->equals('S')),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->name->strlen()->gt(3)),
    'not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->contains('x')->not()),
    'compare-computed' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->strlen()->gt($p->hobby->strlen())),
];

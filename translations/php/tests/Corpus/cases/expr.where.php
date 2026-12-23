<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'length' => fn() => Person::select('name')->where(fn($p) => $p->name->length()->gt(5)),
    'equals' => fn() => Person::select('name')->where(fn($p) => $p->name->lower()->equals('moa')),
    'right-side' => fn() => Person::select('name')->where(fn($p) => $p->name->equals($p->hobby->upper())),
    'and-two' => fn() => Person::select('name')->where(fn($p) => $p->name->length()->gt(5)->and($p->name->length()->lt(20))),
    'and-mixed' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Bob')->and($p->name->length()->gt(3))),
    'or-mixed' => fn() => Person::select('name')->where(fn($p) => $p->name->length()->gt(3)->or($p->name->equals('Bob'))),
    'chain' => fn() => Person::select('name')->where(fn($p) => $p->name->substr(1, 1)->upper()->equals('S')),
    'nested' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->name->length()->gt(3)),
    'not' => fn() => Person::select('name')->where(fn($p) => $p->name->contains('x')->not()),
    'compare-computed' => fn() => Person::select('name')->where(fn($p) => $p->name->length()->gt($p->hobby->length())),
];

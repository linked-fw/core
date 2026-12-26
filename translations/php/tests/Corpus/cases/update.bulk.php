<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'all' => fn() => Person::update(['hobby' => 'Chess'])->forAll(),
    'where' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->hobby->equals('Chess')),
    'where-and' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->hobby->equals('Chess')->and($p->isRealPerson->equals(false))),
    'where-quantifier' => fn() => Person::update(['hobby' => 'Social'])->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa'))),
    'where-computed' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->name->strlen()->gt(3)),
    'where-after-all' => fn() => Person::update(['hobby' => 'Chess'])->forAll()->where(fn($p) => $p->name->equals('Moa')),
    'where-twice' => fn() => Person::update(['hobby' => 'Chess'])->where(fn($p) => $p->name->equals('Moa'))->where(fn($p) => $p->hobby->equals('Go')),
    'where-node' => fn() => Person::update(['hobby' => 'Chess'])->where(fn($p) => $p->equals(entity('p1'))->and($p->name->equals('Moa'))),
    // In core the last target counts; here a second one is refused. So these are the queries that result.
    'all-after-one' => fn() => Person::update(['hobby' => 'Chess'])->forAll(),
    'one-after-one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p2')),
];

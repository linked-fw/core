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
    // In core the last one counts; here a second target, or a target and a filter, are refused. So these are the queries that result.
    'all-after-one' => fn() => Person::update(['hobby' => 'Chess'])->forAll(),
    'one-after-where' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1')),
    'one-after-one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p2')),
];

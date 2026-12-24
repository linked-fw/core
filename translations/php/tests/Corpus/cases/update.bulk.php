<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'all' => fn() => Person::update(['hobby' => 'Chess'])->forAll(),
    'where' => fn() => Person::update(['hobby' => 'Archived'])->where('hobby', 'Chess'),
    'where-and' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->hobby->equals('Chess')->and($p->isRealPerson->equals(false))),
    'where-quantifier' => fn() => Person::update(['hobby' => 'Social'])->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa'))),
    'where-computed' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->name->length()->gt(3)),
    'all-after-one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1'))->forAll(),
    // In core the last one counts; here a target and a filter together are refused, so this is the query that results.
    'one-after-where' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1')),
    'one-after-one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1'))->for(entity('p2')),
];

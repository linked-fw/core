<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'one-after-where' => fn() => Person::update(['hobby' => 'Chess'])->where(fn($p) => $p->name->equals('Moa'))->for(entity('p1')),
    'where-after-one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1'))->where(fn($p) => $p->name->equals('Moa')),
    'all-after-where' => fn() => Person::update(['hobby' => 'Chess'])->where(fn($p) => $p->name->equals('Moa'))->forAll(),
];

<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Query\Delete;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::delete(entity('p1')),
    'several' => fn() => Person::delete([entity('p1'), entity('p2')]),
    'strings' => fn() => Person::delete(['ex:p1', 'https://data.example.org/p2']),
    'string' => fn() => Person::delete('ex:p1'),
    'prefixed-reference' => fn() => Person::delete(new Node('ex:p1')),
    'duplicate' => fn() => Person::delete([entity('p1'), entity('p1')]),
    'all' => fn() => Person::deleteAll(),
    'all-builder' => fn() => Delete::of(Person::class)->all(),
    'where' => fn() => Person::deleteWhere(fn($p) => $p->hobby->equals('Chess')),
    'where-builder' => fn() => Delete::of(Person::class)->where(fn($p) => $p->name->strlen()->gt(3)),
    'where-quantifier' => fn() => Person::deleteWhere(fn($p) => $p->friends->none(fn($f) => $f->name->isDefined())),
    'builder-ids' => fn() => Delete::of(Person::class, entity('p1')),
    'where-twice' => fn() => Delete::of(Person::class)->where(fn($p) => $p->name->equals('Moa'))->where(fn($p) => $p->hobby->equals('Go')),
    'where-after-all' => fn() => Delete::of(Person::class)->all()->where(fn($p) => $p->name->equals('Moa')),
];

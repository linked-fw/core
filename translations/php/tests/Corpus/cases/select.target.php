<?php

declare(strict_types=1);

use Linked\Node;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'reference' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1')),
    'string' => fn() => Person::select(fn($p) => $p->name)->for('https://data.example.org/p1'),
    'prefixed' => fn() => Person::select(fn($p) => $p->name)->for('ex:p1'),
    'scheme' => fn() => Person::select(fn($p) => $p->name)->for('urn:person:p1'),
    'reference-not-expanded' => fn() => Person::select(fn($p) => $p->name)->for(new Node('ex:p1')),
    'null' => fn() => Person::select(fn($p) => $p->name)->for(null),
    'several' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1'), entity('p2')]),
    'several-strings' => fn() => Person::select(fn($p) => $p->name)->forAll(['ex:p1', entity('p2')]),
    'several-none' => fn() => Person::select(fn($p) => $p->name)->forAll([]),
    'all-after-one' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1'))->forAll(),
    'one-after-several' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1')])->for(entity('p2')),
    'after-null' => fn() => Person::select(fn($p) => $p->name)->for(null)->for(entity('p1')),
    'one' => fn() => Person::select(fn($p) => $p->name)->one(),
    'one-filtered' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->equals(entity('p1')))->one(),
    'one-sorted' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'DESC')->one(),
    'one-after-limit' => fn() => Person::select(fn($p) => $p->name)->limit(5)->one(),
    'null-after-one' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1'))->for(null),
    'null-after-several' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1')])->for(null),
    'several-after-null' => fn() => Person::select(fn($p) => $p->name)->for(null)->forAll([entity('p1')]),
    'all-after-null' => fn() => Person::select(fn($p) => $p->name)->for(null)->forAll(),
    'one-after-one' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1'))->for(entity('p2')),
    'several-after-one' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1'))->forAll([entity('p2')]),
    'several-after-several' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1')])->forAll([entity('p2')]),
    'all-after-several' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1')])->forAll(),
    'none-after-one' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1'))->forAll([]),
    'one-after-none' => fn() => Person::select(fn($p) => $p->name)->forAll([])->for(entity('p1')),
    'all-after-none' => fn() => Person::select(fn($p) => $p->name)->forAll([])->forAll(),
    'null-after-none' => fn() => Person::select(fn($p) => $p->name)->forAll([])->for(null),
    'none-first' => fn() => Person::select(fn($p) => $p->name)->forAll([])->one(),
    'several-repeated' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1'), entity('p1')]),
    'several-after-first' => fn() => Person::select(fn($p) => $p->name)->one()->forAll([entity('p1'), entity('p2')]),
    'several-first' => fn() => Person::select(fn($p) => $p->name)->forAll([entity('p1'), entity('p2')])->one(),
    'for-after-limit' => fn() => Person::select(fn($p) => $p->name)->limit(5)->for(entity('p1')),
    'limit-after-one' => fn() => Person::select(fn($p) => $p->name)->one()->limit(5),
    'all-after-first' => fn() => Person::select(fn($p) => $p->name)->limit(5)->one()->forAll(),
];

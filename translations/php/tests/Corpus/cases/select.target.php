<?php

declare(strict_types=1);

use Linked\Node;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'reference' => fn() => Person::select('name')->for(entity('p1')),
    'string' => fn() => Person::select('name')->for('https://data.example.org/p1'),
    'prefixed' => fn() => Person::select('name')->for('ex:p1'),
    'scheme' => fn() => Person::select('name')->for('urn:person:p1'),
    'reference-not-expanded' => fn() => Person::select('name')->for(new Node('ex:p1')),
    'null' => fn() => Person::select('name')->for(null),
    'several' => fn() => Person::select('name')->forAll([entity('p1'), entity('p2')]),
    'several-strings' => fn() => Person::select('name')->forAll(['ex:p1', entity('p2')]),
    'several-none' => fn() => Person::select('name')->forAll([]),
    'all-after-one' => fn() => Person::select('name')->for(entity('p1'))->forAll(),
    'one-after-several' => fn() => Person::select('name')->forAll([entity('p1')])->for(entity('p2')),
    'after-null' => fn() => Person::select('name')->for(null)->for(entity('p1')),
    'one' => fn() => Person::select('name')->one(),
    'one-filtered' => fn() => Person::select('name')->where(fn($p) => $p->equals(entity('p1')))->one(),
    'one-after-limit' => fn() => Person::select('name')->limit(5)->one(),
];

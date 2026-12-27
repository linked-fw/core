<?php

declare(strict_types=1);

use Linked\Query\Update;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'no-target' => fn() => Person::update(['hobby' => 'Chess']),
    'no-data' => fn() => Update::of(Person::class)->for(entity('p1')),
    'top-level-id' => fn() => Person::update(['id' => 'https://data.example.org/p1', 'hobby' => 'Chess'])->for(entity('p1')),
    'unknown-prefix' => fn() => Person::update(['hobby' => 'Chess'])->for('nope:p1'),
    'into' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1'))->into('urn:graph:a'),
];

<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'unshaped' => fn() => Article::update(['mainTopic' => ['name' => 'Birds']])->for(entity('a1')),
    'foreign-shape' => fn() => Person::create(['name' => 'Moa', 'firstPet' => Metric::node(['count' => 1])]),
    'unknown-nested' => fn() => Person::create(['bestFriend' => ['nope' => 1]]),
    'nested-list' => fn() => Person::create(['friends' => [[entity('p2')]]]),
];

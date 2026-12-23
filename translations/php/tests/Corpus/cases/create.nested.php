<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'object' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => ['name' => 'Jinx']]),
    'list' => fn() => Person::create(['friends' => [entity('p2'), ['name' => 'New Friend']]]),
    'deep' => fn() => Person::create([
        'name' => 'A',
        'bestFriend' => ['name' => 'B', 'bestFriend' => ['name' => 'C', 'friends' => [['name' => 'D']]]],
    ]),
    'id' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => ['id' => 'https://data.example.org/jinx', 'name' => 'Jinx']]),
    'id-reserved-key' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => ['__id' => 'https://data.example.org/jinx', 'name' => 'Jinx']]),
    'id-only' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => ['id' => 'https://data.example.org/jinx']]),
    'subclass' => fn() => Person::create(['name' => 'Moa', 'pets' => [Dog::node(['guardDogLevel' => 3])]]),
    'subclass-with-id' => fn() => Person::create([
        'name' => 'Moa',
        'firstPet' => ['guardDogLevel' => 3, 'shape' => Dog::class, 'id' => 'https://data.example.org/rex'],
    ]),
    'same-shape' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => Person::node(['name' => 'Jinx'])]),
    'shape-for-unshaped' => fn() => Article::update(['mainTopic' => Topic::node(['name' => 'Birds'])])->for(entity('a1')),
    'owned' => fn() => Article::update([
        'sections' => [
            ['heading' => 'One', 'position' => 1, 'subsections' => [['heading' => 'One.a', 'position' => 1]]],
        ],
    ])->for(entity('a1')),
];

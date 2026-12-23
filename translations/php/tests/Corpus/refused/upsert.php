<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'no-target' => fn() => Person::upsert(['name' => 'Moa']),
    'for-all' => fn() => Person::upsert(['name' => 'Moa'])->forAll(),
    'where' => fn() => Person::upsert(['name' => 'Moa'])->where('name', 'Moa'),
    'top-level-id' => fn() => Person::upsert(['id' => 'https://data.example.org/p1', 'name' => 'Moa'])->for(entity('p1')),
];

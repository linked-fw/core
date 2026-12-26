<?php

declare(strict_types=1);

use Linked\Query\Upsert;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::upsert(['name' => 'Moa'])->for(entity('p1')),
    'nested' => fn() => Person::upsert(['name' => 'Moa', 'bestFriend' => ['name' => 'Jinx']])->for(entity('p1')),
    'set-change' => fn() => Person::upsert(['friends' => ['add' => [entity('p2')]]])->for(entity('p1')),
    'builder' => fn() => Upsert::of(Person::class)->set(['name' => 'Moa'])->for('ex:p1'),
];

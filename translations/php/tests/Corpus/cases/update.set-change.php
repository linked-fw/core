<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'add' => fn() => Person::update(['friends' => ['add' => [entity('p2')]]])->for(entity('p1')),
    'remove' => fn() => Person::update(['friends' => ['remove' => [entity('p2')]]])->for(entity('p1')),
    'both' => fn() => Person::update(['friends' => ['remove' => [entity('p3')], 'add' => [entity('p2')]]])->for(entity('p1')),
    'single-add' => fn() => Person::update(['friends' => ['add' => entity('p2')]])->for(entity('p1')),
    'single-remove' => fn() => Person::update(['friends' => ['remove' => entity('p2')]])->for(entity('p1')),
    'add-nested' => fn() => Person::update(['friends' => ['add' => [['name' => 'New'], entity('p2')]]])->for(entity('p1')),
    'add-subclass' => fn() => Person::update(['pets' => ['add' => [Dog::node(['guardDogLevel' => 1])]]])->for(entity('p1')),
];

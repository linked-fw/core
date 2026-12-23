<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'add-literals' => fn() => Person::update(['nickNames' => ['add' => ['Mo']]])->for(entity('p1')),
    'remove-literals' => fn() => Person::update(['nickNames' => ['remove' => ['Mo']]])->for(entity('p1')),
    'other-key' => fn() => Person::update(['friends' => ['add' => [entity('p2')], 'other' => 1]])->for(entity('p1')),
];

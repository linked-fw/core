<?php

declare(strict_types=1);

use Linked\Query\Create;
use Linked\Tests\Fixtures\People\Person;

return [
    'no-data' => fn() => Create::of(Person::class),
    'unknown-property' => fn() => Person::create(['nope' => 1]),
    'into' => fn() => Person::create(['name' => 'Moa'])->into('urn:graph:a'),
    'into-empty' => fn() => Person::create(['name' => 'Moa'])->into(''),
];

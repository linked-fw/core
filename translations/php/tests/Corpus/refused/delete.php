<?php

declare(strict_types=1);

use Linked\Query\Delete;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'none' => fn() => Person::delete([]),
    'no-mode' => fn() => Delete::of(Person::class),
    'into' => fn() => Person::delete(entity('p1'))->into('urn:graph:a'),
];

<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Person;

return [
    'merge-none' => fn() => FieldSet::merge([]),
    'merge-shapes' => fn() => FieldSet::merge([FieldSet::for(Person::class, ['name']), FieldSet::for(Topic::class, ['name'])]),
];

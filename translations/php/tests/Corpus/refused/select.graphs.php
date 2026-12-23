<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'empty' => fn() => Person::select('name')->from(),
    'relative' => fn() => Person::select('name')->from('graph/a'),
    'spaces' => fn() => Person::select('name')->from('https://data.example.org/graph a'),
];

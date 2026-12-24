<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'empty' => fn() => Person::select(fn($p) => $p->name)->from(),
    'relative' => fn() => Person::select(fn($p) => $p->name)->from('graph/a'),
    'spaces' => fn() => Person::select(fn($p) => $p->name)->from('https://data.example.org/graph a'),
];

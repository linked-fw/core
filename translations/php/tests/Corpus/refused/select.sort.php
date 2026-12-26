<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'aggregate' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->friends->size()),
    'string' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn() => 'name'),
    'nothing' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn() => null),
];

<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'aggregate' => fn() => Person::select('name')->orderBy(fn($p) => $p->friends->count()),
    'string' => fn() => Person::select('name')->orderBy(fn() => 'name'),
    'nothing' => fn() => Person::select('name')->orderBy(fn() => null),
];

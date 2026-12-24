<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'limit' => fn() => Person::select(fn($p) => $p->name)->limit(10),
    'offset' => fn() => Person::select(fn($p) => $p->name)->offset(20),
    'both' => fn() => Person::select(fn($p) => $p->name)->offset(20)->limit(10),
    'zero' => fn() => Person::select(fn($p) => $p->name)->limit(0)->offset(0),
    'last-wins' => fn() => Person::select(fn($p) => $p->name)->limit(10)->limit(3),
];

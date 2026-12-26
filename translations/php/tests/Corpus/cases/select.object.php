<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'names' => fn() => Person::select(fn($p) => ['title' => $p->name, 'pastime' => $p->hobby]),
    'same-name' => fn() => Person::select(fn($p) => ['name' => $p->name]),
    'nested' => fn() => Person::select(fn($p) => ['friendName' => $p->bestFriend->name, 'names' => $p->friends->name]),
    'relation' => fn() => Person::select(fn($p) => ['friend' => $p->bestFriend, 'all' => $p->friends]),
    'subject' => fn() => Person::select(fn($p) => ['person' => $p, 'name' => $p->name]),
    'key-order' => fn() => Person::select(fn($p) => ['z' => $p->name, 'a' => $p->hobby, 'm' => $p->birthDate]),
    'unusual-keys' => fn() => Person::select(fn($p) => [
        'first name' => $p->name,
        'größe' => $p->hobby,
        'a.b' => $p->birthDate,
        '"q"' => $p->isRealPerson,
    ]),
];

<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'relation' => fn() => Person::select(fn($p) => $p->friends->count()),
    'literal' => fn() => Person::select(fn($p) => $p->nickNames->count()),
    'nested' => fn() => Person::select(fn($p) => $p->friends->friends->count()),
    'named' => fn() => Person::select(fn($p) => ['numFriends' => $p->friends->count()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'numFriends' => $f->friends->count()])),
    'two' => fn() => Person::select(fn($p) => ['friends' => $p->friends->count(), 'nicks' => $p->nickNames->count()]),
];

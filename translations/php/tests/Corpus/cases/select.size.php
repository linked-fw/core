<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'relation' => fn() => Person::select(fn($p) => $p->friends->size()),
    'literal' => fn() => Person::select(fn($p) => $p->nickNames->size()),
    'nested' => fn() => Person::select(fn($p) => $p->friends->friends->size()),
    'named' => fn() => Person::select(fn($p) => ['numFriends' => $p->friends->size()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'numFriends' => $f->friends->size()])),
    'two' => fn() => Person::select(fn($p) => ['friends' => $p->friends->size(), 'nicks' => $p->nickNames->size()]),
];

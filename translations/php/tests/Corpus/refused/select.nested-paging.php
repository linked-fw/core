<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'order-path' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->name)->orderBy(fn($f) => $f->bestFriend->name)),
    'order-outer' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->name)->orderBy(fn() => $p->name)),
    'limit-negative' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->name)->limit(-1)),
    'order-filtered' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => $f->name)->orderBy(fn($f) => $f->friends->where(fn($g) => $g->name->equals('Moa'))),
    ),
];

<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'limit' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->limit(3)),
    'limit-offset' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->limit(3)->offset(6)),
    'order-label' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($p) => $p->name)),
    'order-direction' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($p) => $p->hobby, 'DESC')),
    'order-list' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($p) => [$p->hobby, $p->name], 'DESC')),
    'order-callback' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($f) => $f->birthDate, 'DESC')),
    'order-callback-list' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($f) => [$f->hobby, $f->name])),
    'everything' => fn() => Person::select(fn($p) => [
        'top' => $p->friends
            ->where(fn($f) => $f->hobby->equals('Chess'))
            ->select(fn($f) => ['name' => $f->name, 'friends' => $f->friends->size()])
            ->orderBy(fn($p) => $p->name, 'DESC')
            ->limit(5)
            ->offset(10),
    ]),
    'two-levels' => fn() => Person::select(
        fn($p) => $p->friends
            ->select(fn($f) => [$f->name, $f->friends->select(fn($p) => $p->name)->orderBy(fn($p) => $p->name)->limit(2)])
            ->limit(4),
    ),
    'zero' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => $p->name)->limit(0)),
];

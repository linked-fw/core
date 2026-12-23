<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'limit' => fn() => Person::select(fn($p) => $p->friends->select('name')->limit(3)),
    'limit-offset' => fn() => Person::select(fn($p) => $p->friends->select('name')->limit(3)->offset(6)),
    'order-label' => fn() => Person::select(fn($p) => $p->friends->select('name')->orderBy('name')),
    'order-direction' => fn() => Person::select(fn($p) => $p->friends->select('name')->orderBy('hobby', 'DESC')),
    'order-list' => fn() => Person::select(fn($p) => $p->friends->select('name')->orderBy(['hobby', 'name'], 'DESC')),
    'order-callback' => fn() => Person::select(fn($p) => $p->friends->select('name')->orderBy(fn($f) => $f->birthDate, 'DESC')),
    'order-callback-list' => fn() => Person::select(fn($p) => $p->friends->select('name')->orderBy(fn($f) => [$f->hobby, $f->name])),
    'everything' => fn() => Person::select(fn($p) => [
        'top' => $p->friends
            ->where(fn($f) => $f->hobby->equals('Chess'))
            ->select(fn($f) => ['name' => $f->name, 'friends' => $f->friends->count()])
            ->orderBy('name', 'DESC')
            ->limit(5)
            ->offset(10),
    ]),
    'two-levels' => fn() => Person::select(
        fn($p) => $p->friends
            ->select(fn($f) => [$f->name, $f->friends->select('name')->orderBy('name')->limit(2)])
            ->limit(4),
    ),
    'zero' => fn() => Person::select(fn($p) => $p->friends->select('name')->limit(0)),
];

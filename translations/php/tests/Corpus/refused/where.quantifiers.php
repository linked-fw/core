<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'not-a-condition' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name)),
    'outer-path' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->bestFriend->name)),
    ),
    'filtered-path' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->name->equals('Moa'),
    ),
    'filtered-earlier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->some(fn($f) => $f->name->equals('Moa')),
    ),
    'outer-alone' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn() => $p->name->equals('Moa')),
    ),
    'outer-prebuilt' => fn() => Person::select(fn($p) => $p->name)->where(function ($p) {
        $isMoa = $p->name->equals('Moa');

        return $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->hobby->equals('Chess')->and($isMoa)));
    }),
];

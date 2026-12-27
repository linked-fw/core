<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'some' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(),
    ),
    'none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->none(),
    ),
    'filtered-some' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->some(),
    ),
    'filtered-none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->none(),
    ),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->pets->none()),
    ),
    'earlier-none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->none(fn($f) => $f->name->equals('Moa')),
    ),
    'earlier-every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->every(fn($f) => $f->name->equals('Moa')),
    ),
    'earlier-equals' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->equals(entity('p2')),
    ),
    'earlier-far' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->bestFriend->friends->some(fn($f) => $f->name->equals('Moa')),
    ),
    'earlier-outer' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->notEquals($p->hobby))->friends->some(fn($g) => $g->name->notEquals($p->name)),
    ),
];

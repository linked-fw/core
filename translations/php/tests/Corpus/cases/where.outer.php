<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'node' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->bestFriend->equals($p)),
    ),
    'node-is-member' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->equals($p)),
    ),
    'node-on-the-left' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $p->equals($f)),
    ),
    'left' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $p->name->equals($f->name)),
    ),
    'one-of' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->oneOf([$p, $p->bestFriend])),
    ),
    'not-equals' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->notEquals($p->name)),
    ),
    'operators' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->birthDate->lt($p->birthDate)->and($f->name->notEquals($p->name))),
    ),
    'quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $p->friends->some(fn($g) => $g->name->equals($f->hobby))),
    ),
    'two-out' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->name->equals($p->name)->and($g->hobby->equals($f->hobby)))),
    ),
    'size' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->friends->size()->gt($p->friends->size())),
    ),
    'size-left' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn() => $p->friends->size()->gt(1)),
    ),
    'computed' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->strlen()->gt($p->name->strlen())),
    ),
    'cast' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->strlen()->gt($p->pets->as(Dog::class)->guardDogLevel)),
    ),
    'boolean' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $p->isRealPerson->and($f->name->equals('Moa'))),
    ),
    'every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn($f) => $f->hobby->equals($p->hobby)),
    ),
    'filtered' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals($p->hobby))->some(fn($f) => $f->name->notEquals($p->name)),
    ),
    'implicit-some' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->equals($p->bestFriend),
    ),

    'minus' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name))),
    'sort-filter' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals($p->hobby))->name),
    'count' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name)))->toCount(),
    'update' => fn() => Person::update(['hobby' => 'Go'])->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name))),
    'delete' => fn() => Person::deleteWhere(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name))),
];

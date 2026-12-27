<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'relation' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))),
    'then-path' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->name),
    'second-segment' => fn() => Person::select(fn($p) => $p->bestFriend->friends->where(fn($f) => $f->name->equals('Moa'))->hobby),
    'first-of-three' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->bestFriend->hobby),
    'subselect' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->select(fn($f) => [$f->name, $f->hobby]),
    ),
    'nested-subselects' => fn() => Person::select(
        fn($p) => $p->friends
            ->where(fn($f) => $f->name->equals('Moa'))
            ->select(fn($f) => [
                $f->name,
                $f->friends->where(fn($g) => $g->name->equals('Jinx'))->select(fn($g) => ['hobby' => $g->hobby]),
            ]),
    ),
    'named' => fn() => Person::select(fn($p) => ['moas' => $p->friends->where(fn($f) => $f->name->equals('Moa'))]),
    'and' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa')->and($f->hobby->equals('Jogging'))),
    ),
    'expression' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->strlen()->gt(3))->name),
    'quantifier' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa')))->name,
    ),
    'literal' => fn() => Person::select(fn($p) => $p->hobby->where(fn($hobby) => $hobby->equals('Jogging'))),
    'literal-nested' => fn() => Person::select(fn($p) => $p->bestFriend->hobby->where(fn($hobby) => $hobby->equals('Jogging'))),
    'member-itself' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->equals(entity('p2')))->name),
    'member-one-of' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->oneOf([entity('p2'), entity('p3')]))->name),
    'count' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->size()),
    'count-named' => fn() => Person::select(fn($p) => ['all' => $p->friends->size(), 'moas' => $p->friends->where(fn($f) => $f->name->equals('Moa'))->size()]),
    'count-second-segment' => fn() => Person::select(fn($p) => $p->bestFriend->friends->where(fn($f) => $f->name->equals('Moa'))->size()),
    'count-first-segment' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->friends->size()),
    'count-subselect' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'moas' => $f->friends->where(fn($g) => $g->name->equals('Moa'))->size()]),
    ),
    'boolean-property' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->isRealPerson->and($f->name->equals('Moa')))->name),
    'outer-path' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals($p->name))->name),
    'outer-subselect' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals($p->hobby))->select(fn($f) => [$f->name])),
    'outer-nested' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => [$f->friends->where(fn($g) => $g->name->equals($p->name)->or($g->name->equals($f->name)))->name]),
    ),
    'outer-count' => fn() => Person::select(fn($p) => ['n' => $p->friends->where(fn($f) => $f->hobby->equals($p->hobby))->size()]),
];

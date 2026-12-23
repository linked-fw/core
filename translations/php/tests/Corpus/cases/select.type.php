<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\People\Person;

return [
    'subject' => fn() => Person::select(fn($p) => [$p->name, $p->types()]),
    'named' => fn() => Person::select(fn($p) => ['kind' => $p->types()]),
    'nested' => fn() => Person::select(fn($p) => [$p->bestFriend->types(), $p->friends->types()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->types()])),
    'label' => fn() => Person::select('name', '$type'),
    'where' => fn() => Person::select('name')->where(fn($p) => $p->types()->equals(field('Topic'))),
    'where-both' => fn() => Person::select('name')->where(fn($p) => $p->types()->equals(field('A'))->and($p->types()->equals(field('B')))),
    'where-not' => fn() => Person::select('name')->where(fn($p) => $p->types()->equals(field('Topic'))->not()),
    'where-some' => fn() => Person::select('name')->where(fn($p) => $p->types()->some(fn($t) => $t->oneOf([field('A'), field('B')]))),
    'where-none' => fn() => Person::select('name')->where(fn($p) => $p->types()->none(fn($t) => $t->equals(field('Topic')))),
    'where-nested' => fn() => Person::select('name')->where(fn($p) => $p->friends->types()->equals(field('Topic'))),
    'where-in-quantifier' => fn() => Person::select('name')->where(
        fn($p) => $p->friends->some(fn($f) => $f->types()->equals(field('Topic'))->and($f->name->equals('Moa'))),
    ),
    'sort' => fn() => Person::select('name')->orderBy(fn($p) => $p->bestFriend->types()),
];

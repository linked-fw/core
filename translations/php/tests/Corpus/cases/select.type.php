<?php

declare(strict_types=1);

use Linked\Query\FieldSet;

use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\People\Person;

return [
    'subject' => fn() => Person::select(fn($p) => [$p->name, $p->type()]),
    'named' => fn() => Person::select(fn($p) => ['kind' => $p->type()]),
    'nested' => fn() => Person::select(fn($p) => [$p->bestFriend->type(), $p->friends->type()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->type()])),
    'label' => fn() => Person::select(FieldSet::for(Person::class, ['name', '$type'])),
    'where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type()->equals(field('Topic'))),
    'where-both' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type()->equals(field('A'))->and($p->type()->equals(field('B')))),
    'where-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type()->equals(field('Topic'))->not()),
    'where-some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type()->some(fn($t) => $t->oneOf([field('A'), field('B')]))),
    'where-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type()->none(fn($t) => $t->equals(field('Topic')))),
    'where-nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->type()->equals(field('Topic'))),
    'where-in-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->type()->equals(field('Topic'))->and($f->name->equals('Moa'))),
    ),
    'sort' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->bestFriend->type()),
];

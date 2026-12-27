<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa'))),
    'every' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->name->equals('Moa'))),
    'none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->hobby->equals('Chess'))),
    'some-and' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa')->and($f->hobby->equals('Go'))),
    ),
    'every-or' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn($f) => $f->name->equals('Moa')->or($f->name->equals('Jinx'))),
    ),
    'nested-path' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->friends->some(fn($f) => $f->name->equals('Moa'))),
    'set-of-set' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->friends->some(fn($f) => $f->name->equals('Moa'))),
    'member-path' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->bestFriend->name->equals('Moa'))),
    'member-itself' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->equals(entity('p2')))),
    'member-one-of' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->oneOf([entity('p2'), entity('p3')]))),
    'member-defined' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->hobby->isDefined())),
    'comparison' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->birthDate->lt(new DateTimeImmutable('2000-01-01 UTC'))),
    ),
    'two-of-the-member' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa')->and($f->name->equals($f->hobby))),
    ),
    'some-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->hobby->equals('Chess'))->not()),
    'none-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->hobby->equals('Chess'))->not()),
    'every-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->hobby->equals('Chess'))->not()),
    'some-of-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->hobby->equals('Chess')->not())),
    'none-of-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->hobby->equals('Chess')->not())),
    'every-of-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->every(fn($f) => $f->hobby->equals('Chess')->not())),
    'untyped-relation' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->sources->some(fn($s) => $s->label->equals('Archive'))),
    'untyped-relation-none' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->sources->none(fn($s) => $s->label->equals('Archive'))),
    'in-expression' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->strlen()->gt(3))),
    'boolean-property' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->isRealPerson->and($f->name->equals('Moa'))),
    ),
    'boolean-property-every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->none(fn($f) => $f->isRealPerson->not()),
    ),
    'filtered-some' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->some(fn($f) => $f->name->equals('Moa')),
    ),
    'filtered-none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->none(fn($f) => $f->name->equals('Moa')),
    ),
    'filtered-every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->every(fn($f) => $f->name->equals('Moa')),
    ),
    'filtered-every-not' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->every(fn($f) => $f->name->equals('Moa'))->not(),
    ),
    'filtered-equals' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->equals(entity('p2')),
    ),
    'filtered-nested' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->every(fn($f) => $f->friends->some(fn($g) => $g->name->equals('Moa'))),
    ),
    'filtered-cast' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->pets->as(Dog::class)->where(fn($d) => $d->guardDogLevel->gt(1))->some(fn($d) => $d->bestFriend->isDefined()),
    ),
    'outer-path' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->bestFriend->name)),
    ),
    'filtered-earlier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->some(fn($f) => $f->name->equals('Moa')),
    ),
    'outer-alone' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn() => $p->name->equals('Moa')),
    ),
    'boolean-property-alone' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->isRealPerson),
    ),
    'boolean-property-every-one' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->every(fn($f) => $f->isRealPerson),
    ),
    'outer-prebuilt' => fn() => Person::select(fn($p) => $p->name)->where(function ($p) {
        $isMoa = $p->name->equals('Moa');

        return $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->hobby->equals('Chess')->and($isMoa)));
    }),
];

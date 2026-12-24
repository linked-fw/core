<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'unnamed' => fn() => Person::select(fn($p) => $p->name->strlen()),
    'unnamed-list' => fn() => Person::select(fn($p) => [$p->name, $p->name->strlen(), $p->hobby->ucase()]),
    'named' => fn() => Person::select(fn($p) => ['name' => $p->name, 'len' => $p->name->strlen()]),
    'nested-path' => fn() => Person::select(fn($p) => ['x' => $p->bestFriend->name->ucase()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'len' => $f->name->strlen()])),
    'subselect-list' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->name->strlen()])),
    'subselect-deep' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => $f->bestFriend->select(fn($b) => ['x' => $b->name->concat('!')])),
    ),
    'cast' => fn() => Person::select(fn($p) => ['x' => $p->firstPet->as(Dog::class)->guardDogLevel->plus(1)]),
    'sort-cast' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->plus(1)),
    'update-cast' => fn() => Person::update(fn($p) => ['hobby' => $p->firstPet->as(Dog::class)->guardDogLevel->str()])->for(entity('p1')),
    'size-argument' => fn() => Article::select(fn($a) => ['total' => $a->wordCount->plus($a->sections->size())]),
];

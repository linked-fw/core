<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;

return [
    'ascending' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name),
    'descending' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'DESC'),
    'several' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => [$p->hobby, $p->name], 'DESC'),
    'nested' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->bestFriend->name),
    'relation' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->bestFriend),
    'subject' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p),
    'subject-last' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => [$p->name, $p]),
    'old-name' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'desc'),
    'expression' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->hobby->strlen(), 'DESC'),
    'expression-and-path' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => [$p->hobby->lcase(), $p->name]),
    'filtered' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Anna'))->hobby),
    'filtered-second' => fn() => Person::select(fn($p) => $p->name)
        ->orderBy(fn($p) => $p->bestFriend->friends->where(fn($f) => $f->name->equals('Anna'))->hobby, 'DESC'),
    'filtered-and' => fn() => Person::select(fn($p) => $p->name)
        ->orderBy(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Anna')->and($f->hobby->equals('Chess')))->birthDate),
    'filtered-cast' => fn() => Person::select(fn($p) => $p->name)
        ->orderBy(fn($p) => $p->pets->as(Dog::class)->where(fn($d) => $d->guardDogLevel->gt(1))->guardDogLevel),
    'filtered-class-relation' => fn() => Article::select(fn($p) => $p->title)
        ->orderBy(fn($a) => $a->topics->as(Topic::class)->where(fn($t) => $t->name->equals('Birds'))->name),
    'cast' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel),
    'replaced' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->hobby)->orderBy(fn($p) => $p->name),
];

<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Pet;

return [
    'path' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->pets->as(Dog::class)->guardDogLevel->equals(2)),
    'quantifier' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->pets->as(Dog::class)->some(fn($d) => $d->guardDogLevel->gt(2))),
    'quantifier-every' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->pets->as(Dog::class)->every(fn($d) => $d->guardDogLevel->equals(2))),
    'quantifier-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->pets->as(Dog::class)->none(fn($d) => $d->guardDogLevel->equals(2))),
    'same-shape' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->pets->as(Pet::class)->some(fn($x) => $x->isIri())),
    'nested-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->pets->as(Dog::class)->some(fn($d) => $d->guardDogLevel->gt(2))),
    ),
    'inside-quantifier' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(fn($f) => $f->firstPet->as(Dog::class)->guardDogLevel->gt(2)),
    ),
    'employee' => fn() => Person::select(fn($p) => $p->friends->as(Employee::class)->where(fn($e) => $e->department->equals('Sales'))->name),
    'merged' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->gt(2)->and($p->name->equals('Moa'))),
    'two-segments' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->bestFriend->as(Employee::class)->firstPet->as(Dog::class)->guardDogLevel->gt(2),
    ),
    'unshaped-relation' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->license->as(Topic::class)->name->equals('CC0')),
    'computed' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->plus(1)->gt(2)),
    'declaring-shape' => fn() => Notice::select(fn($p) => $p->digits)->where(fn($n) => $n->entries->as(PressReleaseShape::class)->status->equals('draft')),
    'quantifier-target' => fn() => Notice::select(fn($p) => $p->digits)->where(
        fn($n) => $n->entries->as(PressReleaseShape::class)->some(fn($e) => $e->status->equals('draft')),
    ),
];

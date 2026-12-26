<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'set' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->guardDogLevel),
    'single' => fn() => Person::select(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel),
    'inherited-property' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->bestFriend),
    'alone' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)),
    'nested' => fn() => Person::select(fn($p) => $p->bestFriend->firstPet->as(Dog::class)->guardDogLevel),
    'to-employee' => fn() => Person::select(fn($p) => $p->friends->as(Employee::class)->department),
    'deeper-shape' => fn() => Article::select(fn($a) => $a->related->as(PressReleaseShape::class)->contacts),
    'unrelated-base' => fn() => Article::select(fn($a) => $a->license->as(Topic::class)->name),
    'subselect' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->select(fn($d) => [$d->guardDogLevel, $d->bestFriend])),
    'subselect-named' => fn() => Person::select(fn($p) => ['dogs' => $p->pets->as(Dog::class)->select(fn($d) => ['level' => $d->guardDogLevel])]),
    'filter' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->where(fn($d) => $d->guardDogLevel->gt(2))->guardDogLevel),
    'filter-then-subselect' => fn() => Person::select(
        fn($p) => $p->pets->as(Dog::class)->where(fn($d) => $d->guardDogLevel->gt(2))->select(fn($d) => [$d->guardDogLevel]),
    ),
    'two-casts' => fn() => Person::select(fn($p) => $p->bestFriend->as(Employee::class)->firstPet->as(Dog::class)->guardDogLevel),
    'declaring-shape' => fn() => Notice::select(fn($n) => $n->entries->as(PressReleaseShape::class)->status),
    'subselect-empty' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->select(fn() => [])),
    'subselect-empty-limit' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->select(fn() => [])->limit(2)),
    'same-shape' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->as(Person::class)->name->equals('Moa')),
    'behind-set' => fn() => Article::select(fn($a) => $a->title)->where(
        fn($a) => $a->related->topics->as(Topic::class)->some(fn($t) => $t->name->equals('Birds')),
    ),
];

<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\PathNode;
use Linked\Tests\Fixtures\People\Person;

return [
    'string' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Semmy')),
    'integer' => fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->equals(42)),
    'decimal' => fn() => Metric::select(fn($p) => $p->score)->where(fn($m) => $m->score->equals(1.5)),
    'boolean' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson->equals(true)),
    'boolean-false' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson->equals(false)),
    'date-time' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->birthDate->equals(new DateTimeImmutable('1990-05-17T08:30:15.250Z'))),
    'date' => fn() => Metric::select(fn($p) => $p->count)->where(fn($m) => $m->joinedOn->equals(new DateTimeImmutable('2020-06-15 UTC'))),
    'node' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->equals(entity('p3'))),
    'subject' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->equals(entity('p1'))),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->name->equals('Moa')),
    'nested-node' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->bestFriend->equals(entity('p3'))),
    'empty-string' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('')),
    'path' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals($p->hobby)),
    'path-nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals($p->bestFriend->name)),
    'eq' => fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->equals(42)),
    'complex-path' => fn() => PathNode::select(fn($p) => $p->friendName)->where(fn($p) => $p->friendName->equals('Bea')),
    'cast' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->equals(3)),
    'literal-by-node-kind' => fn() => Notice::select(fn($p) => $p->digits)->where(fn($n) => $n->subtitle->equals('x')),
    'literal-by-node-kind-number' => fn() => Notice::select(fn($p) => $p->digits)->where(fn($n) => $n->subtitle->equals(3)),
    'literal-by-node-kind-set' => fn() => Notice::select(fn($p) => $p->digits)->where(fn($n) => $n->remarks->equals('x')),
    'date-with-time' => fn() => Metric::select(fn($p) => $p->count)->where(fn($m) => $m->joinedOn->equals(new DateTimeImmutable('2024-12-31T14:30:00Z'))),
];
